import './year-in-posts.css';

import { msg, ph, plural } from '@lingui/core/macro';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { MenuDivider, MenuItem } from '@szhsin/react-menu';
import FlexSearch from 'flexsearch';
import { forwardRef } from 'preact/compat';
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'preact/hooks';
import { useHotkeys } from 'react-hotkeys-hook';
import { useSearchParams } from 'react-router-dom';
import { useThrottledCallback } from 'use-debounce';

import yearInPostsUrl from '../assets/features/year-in-posts.png';

import CustomEmoji from '../components/custom-emoji';
import Icon from '../components/icon';
import Link from '../components/link';
import Loader from '../components/loader';
import MenuConfirm from '../components/menu-confirm';
import Menu2 from '../components/menu2';
import NavMenu from '../components/nav-menu';
import Status from '../components/status';
import { api } from '../utils/api';
import DateTimeFormat from '../utils/date-time-format';
import db from '../utils/db';
import getHTMLText from '../utils/getHTMLText';
import niceDateTime from '../utils/nice-date-time';
import prettyBytes from '../utils/pretty-bytes';
import { supportsNativeQuote } from '../utils/quote-utils';
import showToast from '../utils/show-toast';
import store from '../utils/store';
import { getCurrentAccountNS } from '../utils/store-utils';
import useTitle from '../utils/useTitle';
import {
  fetchYearPosts,
  loadAvailableYears,
  removeYear,
} from '../utils/year-in-posts';
import { extractEmojiCounts, pickTopEmoji } from '../utils/year-in-posts-emoji';

const MIN_YEAR = 2005; // https://en.wikipedia.org/wiki/Microblogging#Origin

function getDefaultYear() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentDay = now.getDate();

  // Buffer 30 days before default showing current year
  if (currentMonth === 0 && currentDay <= 30) {
    return currentYear - 1;
  }

  return currentYear;
}

function formatTimezoneOffset(offset) {
  // offset is in minutes, negative for east of UTC
  const sign = offset <= 0 ? '+' : '-';
  const absOffset = Math.abs(offset);
  const hours = Math.floor(absOffset / 60);
  const minutes = absOffset % 60;
  return `UTC${sign}${hours}${minutes > 0 ? `:${String(minutes).padStart(2, '0')}` : ''}`;
}

function getCurrentTimezoneOffset() {
  return new Date().getTimezoneOffset();
}

const FILTER_KEYS = {
  all: msg`All`,
  original: msg`Original`,
  replies: msg`Replies`,
  quotes: msg`Quotes`,
  boosts: msg`Boosts`,
  media: msg`Media`,
  emoji: msg`Emoji`,
};

const SORT_OPTIONS = [
  { key: 'relevance', condition: 'searchQuery' },
  { key: 'createdAt' },
  { key: 'repliesCount' },
  { key: 'favouritesCount' },
  { key: 'reblogsCount' },
];

function getMonthName(month, locale, format = 'short') {
  const date = new Date(2000, month, 1);
  return DateTimeFormat(locale, { month: format }).format(date);
}

function getYear(year) {
  year = parseInt(year, 10);
  return year >= MIN_YEAR && year <= new Date().getFullYear() ? year : null;
}

function getMonth(month) {
  month = parseInt(month, 10);
  return month >= 0 && month <= 11 ? month : null;
}

function getPostEmojiText(post) {
  return [
    post.spoilerText,
    getHTMLText(post.content),
    ...(post.poll?.options?.map((option) => option.title) || []),
  ]
    .filter(Boolean)
    .join('\n');
}

const SEARCH_RESULT_PAGE_SIZE = 30;

function YearInPosts() {
  const { i18n, _, t } = useLingui();
  const [searchParams, setSearchParams] = useSearchParams();
  const yearParam = searchParams.get('year');
  const monthParam = searchParams.get('month');
  const [postType, setPostType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const year = getYear(yearParam);
  const month = getMonth(monthParam);
  const monthYear =
    year && month !== null
      ? DateTimeFormat(i18n.locale, {
          month: 'long',
          year: 'numeric',
        }).format(new Date(year, month, 1))
      : null;

  useTitle(
    searchQuery
      ? t`Year in Posts (${year}) — Search: ${ph({ query: searchQuery })}`
      : year
        ? month !== null
          ? t({
              message: `Year in Posts (${ph({ monthYear })})`,
              comment: 'Year in Posts ([March 2025])',
            })
          : t`Year in Posts (${year})`
        : t`Year in Posts`,
    '/yip',
  );

  const { instance } = api();
  const [uiState, setUIState] = useState('default');
  const [posts, setPosts] = useState([]);
  const [availableYears, setAvailableYears] = useState([]);
  const [searchEnabled, setSearchEnabled] = useState(true);
  const [showSearchField, setShowSearchField] = useState(!!searchQuery);
  const [searchLimit, setSearchLimit] = useState(SEARCH_RESULT_PAGE_SIZE);
  const [sortBy, setSortBy] = useState(searchQuery ? 'relevance' : 'createdAt');
  const [sortOrder, setSortOrder] = useState('asc');
  const searchFieldRef = useRef(null);
  const scrollableRef = useRef(null);
  const NS = useMemo(() => getCurrentAccountNS(), []);

  // Intercept slash key to focus search field on this page
  useHotkeys(
    ['Slash', '/'],
    (e) => {
      if (!showSearchField) {
        setShowSearchField(true);
        setTimeout(() => {
          searchFieldRef.current?.focus();
        }, 100);
      } else {
        // If search field is already shown, just focus it
        searchFieldRef.current?.focus();
      }
    },
    {
      useKey: true,
      ignoreModifiers: true,
      preventDefault: true,
      ignoreEventWhen: (e) => {
        const hasModal = !!document.querySelector('#modal-container > *');
        const isInput = ['INPUT', 'TEXTAREA'].includes(e.target.tagName);
        // Allow '/' even with Shift (e.g. German Shift+7, French Shift+:)
        // NOTE: ignoreModifiers:true required so lib doesn't reject Shift+/ first.
        if (e.key === '/') return false;
        return (
          hasModal ||
          isInput ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          e.shiftKey
        );
      },
    },
  );

  const totalPosts = posts.length;

  useEffect(() => {
    if (!searchQuery) {
      // Only hide search field if it's not focused
      const isSearchFieldFocused = searchFieldRef.current?.isFocused();
      if (!isSearchFieldFocused) {
        setShowSearchField(false);
      }
    }
  }, [searchQuery, monthParam, postType, sortBy, sortOrder]);

  function loadYears() {
    const years = loadAvailableYears();
    setAvailableYears(years);
  }

  useEffect(() => {
    if (year) return;
    loadYears();
  }, [year]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    const generateYear = getYear(e.target.elements.year.value);
    if (generateYear) {
      try {
        const dataId = `${NS}-${generateYear}`;
        const existingData = await db.yearInPosts.get(dataId);

        if (existingData && existingData.year === generateYear) {
          // Year already generated, go straight to year view
          setSearchParams({ year: generateYear });
        } else {
          // Year not generated, show generating UI and fetch data
          setUIState('generating');
          await fetchYearPosts(generateYear);
          setSearchParams({ year: generateYear });
        }
      } catch (error) {
        setUIState('error');
        console.error('Failed to generate year posts:', error);
        showToast(t`Unable to generate Year in Posts. Please try again.`);
      } finally {
        if (uiState === 'generating') {
          setUIState('default');
        }
      }
    } else {
      showToast(t`Invalid year`);
    }
  };

  async function handleRegenerate(year) {
    try {
      setUIState('generating');
      await fetchYearPosts(year);
      setSearchParams({ year });
    } catch (e) {
      setUIState('error');
      console.error('Failed to regenerate year posts:', error);
      showToast(t`Unable to regenerate Year in Posts. Please try again.`);
    } finally {
      if (uiState === 'generating') {
        setUIState('default');
      }
    }
  }

  async function handleRemoveYear(yearToRemove) {
    if (!confirm(t`Remove archived posts for ${ph({ year: yearToRemove })}?`))
      return;
    try {
      await removeYear(yearToRemove);
      setAvailableYears((years) =>
        years.filter((y) => y.year !== yearToRemove),
      );
    } catch (e) {
      console.error(e);
      alert(
        t`Unable to remove archived posts for ${ph({ year: yearToRemove })}`,
      );
    }
  }

  const postEmojis = useMemo(() => {
    const emojisByPostId = new Map();
    posts.forEach((post) => {
      if (post.reblog) return;
      const emojis = extractEmojiCounts(getPostEmojiText(post), post.emojis);
      if (emojis.custom.length > 0 || emojis.native.length > 0) {
        emojisByPostId.set(post.id, emojis);
      }
    });
    return emojisByPostId;
  }, [posts]);

  const monthHeatmaps = useMemo(() => {
    const heatmaps = {};
    posts.forEach((post) => {
      const date = new Date(post.createdAt);
      const month = date.getMonth();
      const day = date.getDate();
      if (!heatmaps[month]) {
        heatmaps[month] = {};
      }
      if (!heatmaps[month][day]) {
        heatmaps[month][day] = {
          total: 0,
          original: 0,
          reply: 0,
          quote: 0,
          boost: 0,
        };
      }

      // Categorize post type
      const dayData = heatmaps[month][day];
      dayData.total++;

      if (post.reblog) {
        dayData.boost++;
      } else if (
        supportsNativeQuote() &&
        (post.quote?.id || post.quote?.quotedStatus?.id)
      ) {
        dayData.quote++;
      } else if (post.inReplyToId) {
        dayData.reply++;
      } else {
        dayData.original++;
      }
    });

    const result = {};
    Object.keys(heatmaps).forEach((month) => {
      const days = heatmaps[month];
      const maxCount = Math.max(...Object.values(days).map((d) => d.total));

      const firstDayOfMonth = new Date(year, parseInt(month), 1);
      const firstDayOfWeek = firstDayOfMonth.getDay();

      const calendar = [];

      for (let i = 0; i < firstDayOfWeek; i++) {
        calendar.push({
          day: null,
          count: 0,
          ratio: 0,
          original: 0,
          reply: 0,
          quote: 0,
          boost: 0,
        });
      }

      for (let day = 1; day <= 31; day++) {
        const dayData = days[day];
        const count = dayData?.total || 0;
        const ratio = count && maxCount > 0 ? count / maxCount : 0;
        calendar.push({
          day,
          count,
          ratio,
          original: dayData?.original || 0,
          reply: dayData?.reply || 0,
          quote: dayData?.quote || 0,
          boost: dayData?.boost || 0,
        });
      }

      result[month] = calendar;
    });

    return result;
  }, [posts, year]);

  const monthMediaGrids = useMemo(() => {
    if (postType !== 'media') return {};
    const grids = {};
    posts.forEach((post) => {
      const date = new Date(post.createdAt);
      const m = date.getMonth();
      const d = date.getDate();
      if (!grids[m]) grids[m] = {};
      if (!grids[m][d]) grids[m][d] = [];
      grids[m][d].push(post);
    });

    Object.keys(grids).forEach((month) => {
      const days = grids[month];
      const firstDayOfMonth = new Date(year, parseInt(month), 1);
      const firstDayOfWeek = firstDayOfMonth.getDay();

      const calendar = [];

      for (let i = 0; i < firstDayOfWeek; i++) {
        calendar.push(null);
      }

      for (let day = 1; day <= 31; day++) {
        const dayPosts = days[day] || [];
        let bestPost = null;
        let hasMedia = false;
        if (dayPosts.length > 0) {
          const postsWithMedia = dayPosts.filter((post) => {
            const actualPost = post.reblog || post;
            return (
              !post.reblog &&
              actualPost.mediaAttachments?.some(
                (media) =>
                  media.previewUrl ||
                  media.url ||
                  media.previewRemoteUrl ||
                  media.remoteUrl,
              )
            );
          });

          if (postsWithMedia.length > 0) {
            bestPost = postsWithMedia.reduce((topPost, post) => {
              const actualPost = post;
              const totalCount =
                (actualPost.favouritesCount || 0) +
                (actualPost.reblogsCount || 0) +
                (actualPost.repliesCount || 0) +
                (actualPost.quotesCount || 0);

              const topTotalCount = topPost
                ? (topPost.favouritesCount || 0) +
                  (topPost.reblogsCount || 0) +
                  (topPost.repliesCount || 0) +
                  (topPost.quotesCount || 0)
                : -1;

              if (totalCount > topTotalCount) return post;
              if (totalCount === topTotalCount) return topPost || post;
              return topPost;
            }, null);
            hasMedia = true;
          }
        }
        calendar.push(bestPost ? { post: bestPost, hasMedia } : { hasMedia });
      }

      grids[month] = calendar;
    });

    return grids;
  }, [posts, year, postType]);

  const monthEmojiGrids = useMemo(() => {
    if (postType !== 'emoji') return {};
    const grids = {};
    posts.forEach((post) => {
      const date = new Date(post.createdAt);
      const m = date.getMonth();
      const d = date.getDate();
      if (!grids[m]) grids[m] = {};
      if (!grids[m][d]) grids[m][d] = [];
      const emojis = postEmojis.get(post.id);
      if (emojis) grids[m][d].push(emojis);
    });

    Object.keys(grids).forEach((month) => {
      const days = grids[month];
      const firstDayOfMonth = new Date(year, parseInt(month), 1);
      const firstDayOfWeek = firstDayOfMonth.getDay();

      const calendar = [];

      for (let i = 0; i < firstDayOfWeek; i++) {
        calendar.push(null);
      }

      for (let day = 1; day <= 31; day++) {
        calendar.push({ emoji: pickTopEmoji(days[day] || []) });
      }

      grids[month] = calendar;
    });

    return grids;
  }, [posts, year, postType, postEmojis]);

  const monthsWithPosts = useMemo(() => {
    const monthCounts = {};
    const monthTypes = {};
    posts.forEach((post) => {
      const month = new Date(post.createdAt).getMonth();
      monthCounts[month] = (monthCounts[month] || 0) + 1;

      if (!monthTypes[month]) {
        monthTypes[month] = {
          original: 0,
          reply: 0,
          quote: 0,
          boost: 0,
        };
      }

      if (post.reblog) {
        monthTypes[month].boost++;
      } else if (
        supportsNativeQuote() &&
        (post.quote?.id || post.quote?.quotedStatus?.id)
      ) {
        monthTypes[month].quote++;
      } else if (post.inReplyToId) {
        monthTypes[month].reply++;
      } else {
        monthTypes[month].original++;
      }
    });
    return Object.entries(monthCounts)
      .map(([month, count]) => {
        const types = monthTypes[month];
        return {
          month: parseInt(month),
          count,
          heatmap: monthHeatmaps[month] || [],
          mediaGrid: monthMediaGrids[month] || [],
          emojiGrid: monthEmojiGrids[month] || [],
          original: types.original,
          reply: types.reply,
          quote: types.quote,
          boost: types.boost,
        };
      })
      .sort((a, b) => a.month - b.month);
  }, [posts, monthHeatmaps, monthMediaGrids, monthEmojiGrids]);

  const searchIndexRef = useRef(null);
  useEffect(() => {
    if (totalPosts > 0) {
      const index = new FlexSearch.Document({
        preset: 'match',
        document: {
          id: 'id',
          index: ['content', 'spoilerText', 'poll', 'media', 'card'],
        },
      });
      posts.forEach((p) => {
        const status = p.reblog || p;
        const pollText = status.poll?.options?.map((o) => o.title).join(' ');
        const mediaText = status.mediaAttachments
          ?.map((m) => m.description)
          .join(' ');
        const cardText = status.card
          ? `${status.card.title} ${status.card.description} ${status.card.url}`
          : '';
        index.add({
          id: p.id,
          content: getHTMLText(status.content),
          spoilerText: status.spoilerText,
          poll: pollText,
          media: mediaText,
          card: cardText,
        });
      });
      searchIndexRef.current = index;
    }
  }, [posts]);

  const searchedPosts = useMemo(() => {
    if (!searchQuery) return posts;
    if (!searchIndexRef.current) return [];
    console.time(`search: '${searchQuery}'`);
    const allResults = searchIndexRef.current.search(searchQuery, {
      limit: totalPosts,
    });
    console.timeEnd(`search: '${searchQuery}'`);
    const orderedIds = allResults.flatMap((r) => r.result);
    const uniqueOrderedIds = [...new Set(orderedIds)];

    const postsMap = new Map(posts.map((p) => [p.id, p]));
    const postResults = uniqueOrderedIds
      .map((id) => postsMap.get(id))
      .filter(Boolean);
    return postResults;
  }, [posts, searchQuery]);

  useEffect(() => {
    setSearchLimit(SEARCH_RESULT_PAGE_SIZE);
    if (searchQuery) {
      if (!['relevance', 'createdAt'].includes(sortBy)) {
        setSortBy('relevance');
      }
    } else {
      if (sortBy === 'relevance') {
        setSortBy('createdAt');
      }
    }
  }, [searchQuery, sortBy]);

  const [filterCounts, monthPosts] = useMemo(() => {
    const monthPosts = searchedPosts.filter((post) => {
      if (searchQuery) return true;
      const postMonth = new Date(post.createdAt).getMonth();
      return month !== null && postMonth === month;
    });

    const counts = {
      all: monthPosts.length,
      original: 0,
      replies: 0,
      quotes: 0,
      boosts: 0,
      media: 0,
      emoji: 0,
    };

    monthPosts.forEach((post) => {
      if (post.reblog) {
        counts.boosts++;
      } else if (
        supportsNativeQuote() &&
        (post.quote?.id || post.quote?.quotedStatus?.id)
      ) {
        counts.quotes++;
      } else if (post.inReplyToId) {
        counts.replies++;
      } else {
        counts.original++;
      }

      const status = post.reblog || post;
      if (!post.reblog) {
        if (status.mediaAttachments?.length > 0) {
          counts.media++;
        }
        if (postEmojis.has(post.id)) {
          counts.emoji++;
        }
      }
    });

    return [counts, monthPosts];
  }, [searchedPosts, month, searchQuery, postEmojis]);

  const [filteredPosts, hasMore] = useMemo(() => {
    const filtered = monthPosts.filter((post) => {
      if (postType === 'boosts') {
        return !!post.reblog;
      } else if (postType === 'media') {
        const status = post.reblog || post;
        return !post.reblog && status.mediaAttachments?.length > 0;
      } else if (postType === 'emoji') {
        return !post.reblog && postEmojis.has(post.id);
      } else if (postType === 'quotes') {
        return (
          supportsNativeQuote() &&
          (post.quote?.id || post.quote?.quotedStatus?.id)
        );
      } else if (postType === 'replies') {
        return !!post.inReplyToId;
      } else if (postType === 'original') {
        return (
          !post.reblog &&
          !(
            supportsNativeQuote() &&
            (post.quote?.id || post.quote?.quotedStatus?.id)
          ) &&
          !post.inReplyToId
        );
      }

      return true;
    });

    // Sort the filtered posts
    let sorted = filtered;
    if (sortBy !== 'relevance') {
      sorted = [...filtered].sort((a, b) => {
        const postA = a.reblog || a;
        const postB = b.reblog || b;
        let valueA, valueB;

        if (sortBy === 'createdAt') {
          valueA = new Date(a.createdAt);
          valueB = new Date(b.createdAt);
        } else {
          valueA = postA[sortBy] || 0;
          valueB = postB[sortBy] || 0;
        }

        if (sortOrder === 'asc') {
          return valueA > valueB ? 1 : -1;
        } else {
          return valueB > valueA ? 1 : -1;
        }
      });
    }

    if (searchQuery) {
      return [sorted.slice(0, searchLimit), sorted.length > searchLimit];
    }
    return [sorted, false];
  }, [
    monthPosts,
    postType,
    searchQuery,
    searchLimit,
    sortBy,
    sortOrder,
    postEmojis,
  ]);

  // Auto-switch to 'all' when filtered results are empty but there are results in other categories
  useEffect(() => {
    if (
      searchQuery &&
      postType !== 'all' &&
      filteredPosts.length === 0 &&
      filterCounts.all > 0
    ) {
      setPostType('all');
    }
  }, [searchQuery, postType, filteredPosts.length, filterCounts.all]);

  const currentMonthIndex = monthsWithPosts.findIndex((m) => m.month === month);
  const prevMonth =
    currentMonthIndex > 0 ? monthsWithPosts[currentMonthIndex - 1] : null;
  const nextMonth =
    currentMonthIndex < monthsWithPosts.length - 1
      ? monthsWithPosts[currentMonthIndex + 1]
      : null;

  useEffect(() => {
    if (!year) {
      setUIState('default');
      setPosts([]);
      return;
    }

    (async () => {
      setUIState('loading');
      try {
        const dataId = `${NS}-${year}`;
        console.time(`fetchYearPosts-${year}`);
        const data = await db.yearInPosts.get(dataId);
        console.timeEnd(`fetchYearPosts-${year}`);
        if (data && data.year === year) {
          data.posts.sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
          );
          setPosts(data.posts);
          setUIState('results');
        } else {
          setUIState('no-data');
        }
      } catch (e) {
        console.error(e);
        setUIState('error');
      }
    })();
  }, [year]);

  useEffect(() => {
    if (month !== null && uiState === 'results') {
      const monthFilter = document.querySelector(
        `.calendar-bar .month-filter[data-month="${month}"]`,
      );
      monthFilter?.focus();
      monthFilter?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [month, uiState === 'results']);

  return (
    <div
      ref={scrollableRef}
      id="year-in-posts-page"
      class="deck-container"
      tabIndex="-1"
      style={{
        '--month': month || 0,
      }}
    >
      <div class="timeline-deck deck">
        <header
          class={uiState === 'loading' ? 'loading' : ''}
          onClick={(e) => {
            if (!e.target.closest('a, button')) {
              scrollableRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        >
          <div class="header-grid">
            <div class="header-side">
              <NavMenu />
              {year && month !== null ? (
                <Link
                  to={`/yip?year=${year}`}
                  class="button plain4"
                  onClick={() => {
                    setSearchQuery('');
                  }}
                >
                  <Icon icon="grid" size="l" alt={t`Year in Posts`} />
                </Link>
              ) : year ? (
                <Link
                  to="/yip"
                  class="button plain4"
                  onClick={() => {
                    setSearchQuery('');
                  }}
                >
                  <Icon icon="month" size="l" alt={t`Year in Posts`} />
                </Link>
              ) : (
                <Link to="/" class="button plain4">
                  <Icon icon="home" size="l" alt={t`Home`} />
                </Link>
              )}
            </div>
            {year && (
              <>
                {showSearchField ? (
                  <SearchField
                    ref={searchFieldRef}
                    placeholder={t`Search posts in ${year}…`}
                    searchQuery={searchQuery}
                    onSearch={(val) => {
                      setSearchQuery(val);
                      setSearchLimit(SEARCH_RESULT_PAGE_SIZE);
                    }}
                    onEscape={() => {
                      if (!searchQuery.trim()) {
                        setShowSearchField(false);
                        setSearchQuery('');
                      }
                    }}
                  />
                ) : (
                  <h1 class="header-double-lines">
                    <b>{year}</b>
                    {uiState === 'results' && (
                      <div>
                        {month !== null ? (
                          plural(ph({ count: monthsWithPosts[month].count }), {
                            one: `${ph({ month: getMonthName(month) })} – # post`,
                            other: `${ph({ month: getMonthName(month) })} – # posts`,
                          })
                        ) : (
                          <Plural
                            value={ph({ count: posts.length })}
                            one="# post"
                            other="# posts"
                          />
                        )}
                      </div>
                    )}
                  </h1>
                )}
              </>
            )}
            <div class="header-side">
              {year && (
                <>
                  <button
                    type="button"
                    class={`plain ${showSearchField ? 'is-active' : ''}`}
                    onClick={() => {
                      if (showSearchField) {
                        setShowSearchField(false);
                        setSearchQuery('');
                      } else {
                        setShowSearchField(true);
                        setTimeout(() => {
                          searchFieldRef.current?.focus();
                        }, 100);
                      }
                    }}
                  >
                    <Icon icon="search" size="l" alt={t`Search`} />
                  </button>
                  <Menu2
                    align="end"
                    menuButton={
                      <button type="button" class="plain4">
                        <Icon icon="more" size="l" alt={t`More`} />
                      </button>
                    }
                  >
                    <MenuItem
                      type="checkbox"
                      checked={postType === 'media'}
                      onClick={() => {
                        setPostType(postType === 'media' ? 'all' : 'media');
                      }}
                    >
                      <Icon icon="check-circle" alt="☑️" />{' '}
                      <span class="menu-grow">
                        <Trans>Media only</Trans>
                      </span>
                    </MenuItem>
                    <MenuItem
                      type="checkbox"
                      checked={postType === 'emoji'}
                      onClick={() => {
                        setPostType(postType === 'emoji' ? 'all' : 'emoji');
                      }}
                    >
                      <Icon icon="check-circle" alt="☑️" />{' '}
                      <span class="menu-grow">
                        <Trans>Emoji only</Trans>
                      </span>
                    </MenuItem>
                  </Menu2>
                </>
              )}
            </div>
          </div>
        </header>

        <main>
          {!year && (
            <div class="year-in-posts-start">
              {uiState !== 'generating' ? (
                <>
                  <h1>
                    <Trans>
                      Year in Posts <sup>beta</sup>
                    </Trans>
                  </h1>
                  <p>
                    <Trans>A year-at-a-glance view of your posts.</Trans>
                  </p>
                  <details>
                    <summary>
                      <Trans>What is this?</Trans>
                    </summary>
                    <p>
                      <Trans>
                        Year in Posts is a simple, searchable archive of your
                        posts, offering a year-at-a-glance view with calendar
                        visualizations and straightforward interface to sort and
                        filter through posts.
                      </Trans>
                    </p>
                    <img
                      src={yearInPostsUrl}
                      width="1200"
                      height="900"
                      alt={t`Preview of Year in Posts UI`}
                    />
                    <p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.target.closest('details').open = false;
                        }}
                      >
                        <Trans>Let's explore my posts</Trans>
                      </button>
                    </p>
                  </details>

                  <form class="year-generate" onSubmit={handleGenerate}>
                    <label>
                      <input
                        type="number"
                        min={MIN_YEAR}
                        max={new Date().getFullYear()}
                        name="year"
                        defaultValue={getDefaultYear()}
                        disabled={uiState === 'generating'}
                      />
                    </label>
                    <button type="submit" disabled={uiState === 'generating'}>
                      <Icon icon="arrow-right" alt={t`Generate`} size="l" />
                    </button>
                  </form>
                  <div class="insignificant">
                    <small>
                      <p>
                        <Trans>
                          This downloads your posts (excluding media) from the
                          server and saves them locally. It may take a while and
                          use more disk space.
                        </Trans>
                      </p>
                      <p>
                        <Trans>
                          The archive is a snapshot. Updated or deleted posts
                          will not be reflected until you regenerate it.
                        </Trans>
                      </p>
                    </small>
                  </div>
                  {!searchEnabled && (
                    <p class="insignificant">
                      <small>
                        <Trans>
                          ⚠️ Your server doesn't support advanced search. This
                          may take longer and make more requests to the server.
                        </Trans>
                      </small>
                    </p>
                  )}
                </>
              ) : (
                <div class="ui-state year-in-posts-start">
                  <Loader abrupt />
                  <p class="insignificant">
                    <Trans>Generating Year in Posts…</Trans>
                  </p>
                  <p class="insignificant">
                    <Trans>This might take a while.</Trans>
                  </p>
                </div>
              )}

              {availableYears.length > 0 && uiState !== 'generating' && (
                <div class="year-selection">
                  <p>
                    <Trans>Archived Year in Posts:</Trans>
                  </p>
                  <ul>
                    {availableYears.map(
                      ({ year, count, fetchedAt, size, timezoneOffset }) => {
                        const currentOffset = getCurrentTimezoneOffset();
                        const tzMismatch =
                          timezoneOffset !== undefined &&
                          timezoneOffset !== currentOffset;

                        return (
                          <li key={year}>
                            <Link
                              to={`/yip?year=${year}`}
                              class="year-card available"
                            >
                              <Icon icon="month" /> {year}
                            </Link>{' '}
                            <small class="ib insignificant">
                              <Plural
                                value={count}
                                one="# post"
                                other="# posts"
                              />
                            </small>{' '}
                            {size && (
                              <small
                                class="tag insignificant collapsed"
                                title={prettyBytes(size, { unit: 'byte' })}
                              >
                                ~{prettyBytes(size)}
                              </small>
                            )}{' '}
                            <MenuConfirm
                              align="end"
                              confirmLabel={
                                <span>
                                  <Trans>
                                    Regenerate Year in Posts for {year}?
                                  </Trans>
                                </span>
                              }
                              onClick={() => {
                                handleRegenerate(year);
                              }}
                            >
                              <button
                                type="button"
                                class="light small"
                                disabled={uiState === 'loading'}
                                title={fetchedAt}
                              >
                                <Icon
                                  icon="refresh"
                                  size="s"
                                  class="insignificant"
                                />{' '}
                                <span class="insignificant">
                                  {new Date(fetchedAt).toLocaleDateString(
                                    i18n.locale,
                                    {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    },
                                  )}
                                </span>{' '}
                                {timezoneOffset !== undefined && (
                                  <small
                                    class={`tag insignificant collapsed ${tzMismatch ? 'warn' : ''}`}
                                    title={
                                      tzMismatch
                                        ? t({
                                            message: `Generated in ${ph({ timezone: formatTimezoneOffset(timezoneOffset) })} (current timezone: ${ph({ currentTimezone: formatTimezoneOffset(currentOffset) })})`,
                                            comment: 'UTC offsets, e.g. UTC+8',
                                          })
                                        : formatTimezoneOffset(timezoneOffset)
                                    }
                                  >
                                    {tzMismatch && <Icon icon="time" />}
                                    {formatTimezoneOffset(timezoneOffset)}
                                  </small>
                                )}
                              </button>
                            </MenuConfirm>
                            <button
                              type="button"
                              class="light danger small"
                              onClick={(e) => {
                                e.preventDefault();
                                handleRemoveYear(year);
                              }}
                            >
                              <Icon icon="x" alt={t`Remove`} />
                            </button>
                          </li>
                        );
                      },
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {year && uiState === 'loading' && (
            <div class="ui-state year-in-posts-start">
              <Loader abrupt />
            </div>
          )}

          {year && uiState === 'results' && (
            <>
              {!searchQuery && monthsWithPosts.length > 0 && (
                <>
                  <CalendarBar
                    year={year}
                    month={month}
                    monthsWithPosts={monthsWithPosts}
                    postType={postType}
                  />
                  {month === null && !['media', 'emoji'].includes(postType) && (
                    <CalendarLegend />
                  )}
                </>
              )}

              {(month !== null || searchQuery) && (
                <div class="post-type-filters">
                  {Object.entries(FILTER_KEYS).map(
                    ([key, label]) =>
                      filterCounts[key] > 0 && (
                        <button
                          key={key}
                          type="button"
                          class={`filter-cat plain ${postType === key ? 'is-active' : ''}`}
                          onClick={() => setPostType(key)}
                        >
                          {_(label)}{' '}
                          <span class="count">{filterCounts[key]}</span>
                        </button>
                      ),
                  )}
                </div>
              )}

              {(month !== null || searchQuery) && filteredPosts.length > 1 && (
                <div class="sort-controls">
                  <span class="filter-label">
                    <Trans>Sort</Trans>
                  </span>{' '}
                  <fieldset class="radio-field-group">
                    {SORT_OPTIONS.filter((o) => {
                      if (o.key === 'relevance') return !!searchQuery;
                      if (o.key === 'createdAt') return true;
                      return !searchQuery;
                    }).map(({ key }) => (
                      <label
                        class="filter-sort"
                        key={key}
                        onClick={(e) => {
                          if (sortBy === key && key !== 'relevance') {
                            e.preventDefault();
                            e.stopPropagation();
                            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                          }
                        }}
                      >
                        <input
                          type="radio"
                          name="filter-sort-cat"
                          checked={sortBy === key}
                          onChange={() => {
                            setSortBy(key);
                            const order = /(replies|favourites|reblogs)/.test(
                              key,
                            )
                              ? 'desc'
                              : 'asc';
                            setSortOrder(order);
                          }}
                        />
                        {
                          {
                            relevance: t`Relevance`,
                            createdAt: t`Date`,
                            repliesCount: t`Replies`,
                            favouritesCount: t`Likes`,
                            reblogsCount: t`Boosts`,
                          }[key]
                        }
                        {sortBy === key &&
                          key !== 'relevance' &&
                          (sortOrder === 'asc' ? ' ↑' : ' ↓')}
                      </label>
                    ))}
                  </fieldset>
                </div>
              )}

              {(month !== null || searchQuery) && (
                <>
                  <ul class="timeline">
                    {filteredPosts.length === 0 ? (
                      <p class="ui-state insignificant">…</p>
                    ) : (
                      filteredPosts.map((post, index) => {
                        const currentDate = new Date(post.createdAt);
                        const previousPost = filteredPosts[index - 1];
                        const previousDate = previousPost
                          ? new Date(previousPost.createdAt)
                          : null;
                        const showDateHeader =
                          sortBy === 'createdAt' &&
                          (!previousDate ||
                            currentDate.toDateString() !==
                              previousDate.toDateString());

                        return (
                          <>
                            {showDateHeader && (
                              <li class="date-header" key={post.createdAt}>
                                <h2>
                                  <span>
                                    {niceDateTime(post.createdAt, {
                                      hideTime: true,
                                      formatOpts: {
                                        year: undefined,
                                      },
                                    })}
                                  </span>{' '}
                                  <small class="insignificant bidi-isolate">
                                    {niceDateTime(post.createdAt, {
                                      forceOpts: {
                                        weekday: 'long',
                                      },
                                    })}
                                  </small>
                                </h2>
                              </li>
                            )}
                            <li key={post.id}>
                              {totalPosts > 20 ? (
                                <IntersectionPostItem
                                  key={post.id}
                                  root={scrollableRef.current}
                                  post={post}
                                  instance={instance}
                                  defaultShow={index < 3}
                                />
                              ) : (
                                <Link
                                  as="div"
                                  class="status-link timeline-item"
                                  to={
                                    post.reblog
                                      ? `/${instance}/s/${post.reblog.id}`
                                      : `/${instance}/s/${post.id}`
                                  }
                                >
                                  <Status
                                    status={post}
                                    instance={instance}
                                    size="m"
                                    showCommentCount
                                    showQuoteCount
                                  />
                                </Link>
                              )}
                            </li>
                          </>
                        );
                      })
                    )}
                  </ul>

                  {searchQuery && hasMore && (
                    <div class="ui-state">
                      <button
                        type="button"
                        class="plain6 block"
                        onClick={() =>
                          setSearchLimit((l) => l + SEARCH_RESULT_PAGE_SIZE)
                        }
                      >
                        <Trans>More…</Trans>
                      </button>
                    </div>
                  )}

                  {!searchQuery && (
                    <div class="year-in-posts-nav">
                      {prevMonth ? (
                        <Link
                          to={`/yip?year=${year}&month=${prevMonth.month}`}
                          class="button light"
                          onClick={() => {
                            scrollableRef.current?.scrollTo({
                              top: 0,
                              behavior: 'instant',
                            });
                          }}
                        >
                          <Icon icon="arrow-left" />{' '}
                          {getMonthName(prevMonth.month, i18n.locale, 'long')}
                        </Link>
                      ) : (
                        <span />
                      )}
                      {nextMonth && (
                        <Link
                          to={`/yip?year=${year}&month=${nextMonth.month}`}
                          class="button light"
                          onClick={() => {
                            scrollableRef.current?.scrollTo({
                              top: 0,
                              behavior: 'instant',
                            });
                          }}
                        >
                          {getMonthName(nextMonth.month, i18n.locale, 'long')}{' '}
                          <Icon icon="arrow-right" />
                        </Link>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
      <div
        class={`tron-grid ${month === null ? 'animated' : ''} ${uiState === 'generating' ? 'generating' : ''}`}
      />
    </div>
  );
}

const IntersectionPostItem = ({ root, post, instance, defaultShow }) => {
  const ref = useRef();
  const [show, setShow] = useState(defaultShow);

  useEffect(() => {
    if (defaultShow) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          queueMicrotask(() => setShow(true));
          observer.unobserve(ref.current);
        }
      },
      {
        root,
        rootMargin: `${Math.max(320, screen.height * 0.75)}px`,
      },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      if (ref.current) observer.unobserve(ref.current);
    };
  }, [defaultShow]);

  const statusId = post.reblog?.id || post.id;

  return (
    <li
      ref={ref}
      style={{
        height: show ? undefined : '10em',
      }}
    >
      {show ? (
        <Link
          as="div"
          class="status-link timeline-item"
          to={`/${instance}/s/${statusId}`}
        >
          <Status
            status={post}
            instance={instance}
            size="m"
            showCommentCount
            showQuoteCount
          />
        </Link>
      ) : (
        <>&nbsp;</>
      )}
    </li>
  );
};

function CalendarBar({ year, month, monthsWithPosts, postType }) {
  const { i18n } = useLingui();
  return (
    <div
      class={`calendar-bar ${month === null ? 'grid' : 'horizontal'} ${postType === 'media' ? 'media-grid' : ''} ${postType === 'emoji' ? 'emoji-grid' : ''}`}
    >
      {monthsWithPosts.map(
        ({
          month: m,
          count,
          heatmap,
          mediaGrid,
          emojiGrid,
          original,
          reply,
          quote,
          boost,
        }) => {
          const originalRatio = count > 0 ? original / count : 0;
          const replyRatio = count > 0 ? reply / count : 0;
          const quoteRatio = count > 0 ? quote / count : 0;
          const boostRatio = count > 0 ? boost / count : 0;

          return (
            <Link
              to={`/yip?year=${year}&month=${m}${postType !== 'all' ? `&postType=${postType}` : ''}`}
              key={m}
              class={`button plain ${
                month === m ? 'is-active month-filter' : 'month-filter'
              }`}
              style={{
                '--month-original-ratio': originalRatio,
                '--month-reply-ratio': replyRatio,
                '--month-quote-ratio': quoteRatio,
                '--month-boost-ratio': boostRatio,
              }}
              data-month={m}
            >
              <div class="month-name">{getMonthName(m, i18n.locale)}</div>
              {postType === 'media'
                ? mediaGrid.length > 0 && (
                    <div class="month-media-grid">
                      {mediaGrid.map((item, i) => {
                        if (!item)
                          return <span key={i} class="media-day empty" />;
                        if (!item.hasMedia)
                          return <span key={i} class="media-day no-media" />;
                        const status = item.post;
                        const media = status.mediaAttachments?.[0];
                        return (
                          <span key={i} class="media-day">
                            <img
                              src={media.previewUrl || media.url}
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                const { src } = e.target;
                                if (
                                  src === media.previewUrl ||
                                  src === media.url
                                ) {
                                  e.target.src =
                                    media.previewRemoteUrl || media.remoteUrl;
                                } else {
                                  e.target.remove();
                                }
                              }}
                              alt=""
                            />
                          </span>
                        );
                      })}
                    </div>
                  )
                : postType === 'emoji'
                  ? emojiGrid.length > 0 && (
                      <div class="month-emoji-grid">
                        {emojiGrid.map((item, i) => {
                          if (!item)
                            return <span key={i} class="emoji-day empty" />;

                          const { emoji } = item;
                          if (!emoji)
                            return <span key={i} class="emoji-day no-emoji" />;

                          return (
                            <span key={i} class="emoji-day" aria-hidden="true">
                              {emoji.type === 'custom' ? (
                                <CustomEmoji
                                  url={emoji.url}
                                  staticUrl={emoji.staticUrl}
                                  alt=""
                                />
                              ) : (
                                emoji.emoji
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )
                  : heatmap.length > 0 && (
                      <div class="month-heatmap">
                        {heatmap.map((dayData, i) => {
                          const total = dayData.count || 0;
                          const originalRatio =
                            total > 0 ? dayData.original / total : 0;
                          const replyRatio =
                            total > 0 ? dayData.reply / total : 0;
                          const quoteRatio =
                            total > 0 ? dayData.quote / total : 0;
                          const boostRatio =
                            total > 0 ? dayData.boost / total : 0;

                          return (
                            <span
                              key={i}
                              class={`heatmap-day ${dayData.day === null ? 'empty' : ''} ${i % 7 === 0 || i % 7 === 6 ? 'weekend' : ''}`}
                              data-ratio={dayData.ratio}
                              style={{
                                '--ratio': dayData.ratio,
                                '--original-ratio': originalRatio,
                                '--reply-ratio': replyRatio,
                                '--quote-ratio': quoteRatio,
                                '--boost-ratio': boostRatio,
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
              <div class="month-metadata">
                <Plural value={count} one="# post" other="# posts" />
              </div>
            </Link>
          );
        },
      )}
    </div>
  );
}

function CalendarLegend() {
  return (
    <div class="calendar-bar-legends">
      <span class="ib">
        <span class="calendar-bar-legend-item calendar-bar-original" />{' '}
        <Trans>Original</Trans>
      </span>{' '}
      <span class="ib">
        <span class="calendar-bar-legend-item calendar-bar-reply" />{' '}
        <Trans>Replies</Trans>
      </span>{' '}
      {supportsNativeQuote() && (
        <>
          <span class="ib">
            <span class="calendar-bar-legend-item calendar-bar-quote" />{' '}
            <Trans>Quotes</Trans>
          </span>{' '}
        </>
      )}
      <span class="ib">
        <span class="calendar-bar-legend-item calendar-bar-boost" />{' '}
        <Trans>Boosts</Trans>
      </span>
    </div>
  );
}

const SearchField = forwardRef(
  ({ searchQuery, onSearch, placeholder, onEscape }, ref) => {
    const { t } = useLingui();
    const searchInputRef = useRef(null);

    useImperativeHandle(ref, () => ({
      focus: () => {
        searchInputRef.current?.focus();
      },
      setValue: (val) => {
        searchInputRef.current.value = val;
      },
      isFocused: () => {
        return document.activeElement === searchInputRef.current;
      },
    }));

    const throttledSearch = useThrottledCallback(onSearch, 150);

    return (
      <form
        class="search-field"
        onSubmit={(e) => {
          e.preventDefault();
          const q = searchInputRef.current.value.trim();
          throttledSearch?.cancel();
          throttledSearch(q);
        }}
      >
        <input
          ref={searchInputRef}
          type="search"
          name="q"
          class="block"
          placeholder={placeholder || t`Search posts…`}
          defaultValue={searchQuery}
          dir="auto"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellCheck="false"
          enterKeyHint="search"
          onInput={(e) => {
            const val = e.target.value;
            throttledSearch(val);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !e.target.value.trim()) {
              onEscape?.();
            }
          }}
        />
      </form>
    );
  },
);

export default YearInPosts;
