import './sandbox.css';

import { useEffect, useState } from 'preact/hooks';
import { uid } from 'uid/single';
import { useSnapshot } from 'valtio';

import testGIFURL from '../assets/sandbox/big-buck-bunny-muted.webm';
import testPreviewURL from '../assets/sandbox/big-buck-bunny-preview.png';
import testAudioURL from '../assets/sandbox/big-buck-bunny.mp3';
import testVideoURL from '../assets/sandbox/big-buck-bunny.webm';

import Status from '../components/status';
import { api, getPreferences } from '../utils/api';
import FilterContext from '../utils/filter-context';
import states, { statusKey } from '../utils/states';
import store from '../utils/store';
import useTitle from '../utils/useTitle';

function hashID(obj) {
  if (!obj) return '';
  if (typeof obj !== 'object') return String(obj);
  return Object.entries(obj)
    .map(([k, v]) =>
      typeof v === 'object' && !Array.isArray(v)
        ? `${k}:${hashID(v)}`
        : `${k}:${v}`,
    )
    .join('|');
}

const DEFAULT_INSTANCE = 'mastodon.social';

const MOCK_STATUS = ({ toggles = {} } = {}) => {
  console.log('toggles', toggles);
  const {
    loading,
    mediaFirst,
    contentType,
    contentFormat,
    spoiler,
    spoilerType,
    mediaCount,
    pollCount,
    pollMultiple,
    pollExpired,
    pollVoted,
    showCard,
    cardType,
    cardImage,
    cardAuthors,
    cardDescription,
    size,
    filters,
    quoteFilters,
    userPreferences,
    showTags,
    tagsCount,
    deleted,
    showCollectionCard,
    collectionCardsCount,
    collectionAccountsCount,
  } = toggles;

  const shortContent = 'This is a test status with short text content.';
  const longContent = `<p>This is a test status with long text content. It contains multiple paragraphs and spans several lines to demonstrate how longer content appears.</p>

  <p>Second paragraph goes here with more sample text. The Status component will render this appropriately based on the current size setting.</p>

  <p>Third paragraph adds even more content to ensure we have a properly long post that might get truncated depending on the view settings.</p>`;
  const shortVerticalLrContent = `<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p><a href="https://example.com">this website</a> - <a href="https://example.social/tags/coding" class="hashtag" rel="tag">#coding</a> - <a href="https://example.social/@test" class="u-url mention">@test</a></p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>`;
  const longVerticalLrContent = `<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>
<p>ᠬᠦᠮᠦᠨ ᠪᠦᠷ ᠲᠥᠷᠥᠵᠦ ᠮᠡᠨᠳᠡᠯᠡᠬᠦ ᠡᠷᠬᠡ ᠴᠢᠯᠥᠭᠡ ᠲᠡᠢ᠂ ᠠᠳᠠᠯᠢᠬᠠᠨ ᠨᠡᠷ᠎ᠡ ᠲᠥᠷᠥ ᠲᠡᠢ᠂ ᠢᠵᠢᠯ ᠡᠷᠬᠡ ᠲᠡᠢ ᠪᠠᠢᠠᠭ᠃</p>`;
  const linksContent = `<p>This is a test status with links. Check out <a href="https://example.com">this website</a> and <a href="https://google.com">Google</a>. Links should be clickable and properly styled.</p>`;
  const hashtagsContent = `<p>This is a test status with hashtags. <a href="https://example.social/tags/coding" class="hashtag" rel="tag">#coding</a> <a href="https://example.social/tags/webdev" class="hashtag" rel="tag">#webdev</a> <a href="https://example.social/tags/javascript" class="hashtag" rel="tag">#javascript</a> <a href="https://example.social/tags/reactjs" class="hashtag" rel="tag">#reactjs</a> <a href="https://example.social/tags/preact" class="hashtag" rel="tag">#preact</a></p><p>Hashtags should be formatted and clickable.</p>`;
  const mentionsContent = `<p>This is a test status with mentions. Hello <a href="https://example.social/@cheeaun" class="u-url mention">@cheeaun</a> and <a href="https://example.social/@test" class="u-url mention">@test</a>! What do you think about this <a href="https://example.social/@another_user" class="u-url mention">@another_user</a>?</p><p>Mentions should be highlighted and clickable.</p>`;
  const mathContent = `<p>This is a test status with mathematical expressions. Here's an inline formula \\( E = mc^2 \\) and a display formula:</p><p>\\[ \\frac{\\left(n!\\right)^2}{2}\\sum _{k=0}^m\\frac{1}{n-k}{n-k \\choose k}^2 \\]</p><p>The MathBlock component should detect and offer to render these LaTeX expressions.</p>`;
  const codeContent = `<p>This is a test status with inline <code>code</code> and a code block:</p><pre><code>const foo = 'bar';
console.log(foo);</code></pre>`;

  const base = {
    // Random ID to un-memoize Status
    id: hashID(toggles),
    account: {
      id: 'sandbox-account',
      username: 'TestUsername',
      name: 'Test Display Name',
      displayName: 'Test Display Name',
      // avatar: 'https://picsum.photos/seed/avatar/200',
      avatar: '/logo-192.png',
      acct: 'TestUsername@localhost',
      url: 'https://test.localhost',
    },
    content:
      contentFormat === 'text'
        ? contentType === 'long'
          ? longContent
          : contentType === 'shortVerticalLr'
            ? shortVerticalLrContent
            : contentType === 'longVerticalLr'
              ? longVerticalLrContent
              : contentType === 'links'
                ? linksContent
                : contentType === 'hashtags'
                  ? hashtagsContent
                  : contentType === 'mentions'
                    ? mentionsContent
                    : contentType === 'math'
                      ? mathContent
                      : contentType === 'code'
                        ? codeContent
                        : shortContent
        : '',
    visibility: toggles.visibility || 'public',
    createdAt: new Date().toISOString(),
    reblogsCount: 0,
    favouritesCount: 0,
    repliesCount: 5,
    emojis: [],
    mentions: [],
    tags: [],
    mediaAttachments: [],
  };

  // Add language key for vertical-lr content
  if (contentType === 'shortVerticalLr' || contentType === 'longVerticalLr') {
    base.language = 'mn-Mong';
  }

  // Add media if selected
  if (mediaCount > 0) {
    base.mediaAttachments = Array(parseInt(mediaCount, 10))
      .fill(0)
      .map((_, i) => {
        const mediaType = toggles.mediaTypes?.[i] || 'image';

        // Configure media based on type
        let mediaConfig = {
          id: `media-${i}`,
          type: mediaType,
          description:
            i % 2 === 0
              ? `Sample ${mediaType} description for media ${i + 1}`
              : '',
        };

        // Set URLs based on media type
        switch (mediaType) {
          case 'image':
            mediaConfig.url = `https://picsum.photos/seed/media-${i}/600/400`;
            mediaConfig.previewUrl = `https://picsum.photos/seed/media-${i}/300/200`;
            mediaConfig.meta = {
              original: {
                width: 600,
                height: 400,
              },
              small: {
                width: 300,
                height: 200,
              },
            };
            break;
          case 'gifv':
            mediaConfig.type = 'gifv';
            mediaConfig.url = testGIFURL;
            mediaConfig.previewUrl = testPreviewURL;
            mediaConfig.meta = {
              original: {
                width: 426,
                height: 240,
                duration: 14,
              },
            };
            break;
          case 'video':
            mediaConfig.type = 'video';
            mediaConfig.url = testVideoURL;
            mediaConfig.previewUrl = testPreviewURL;
            break;
          case 'audio':
            mediaConfig.type = 'audio';
            mediaConfig.url = testAudioURL;
            mediaConfig.previewUrl = i % 2 === 0 ? '' : testPreviewURL;
            break;
        }

        return mediaConfig;
      });
  }

  // Add poll if selected
  if (pollCount > 0) {
    const pollOptionsCount = parseInt(pollCount, 10);

    // Generate own votes based on poll type if voted
    let ownVotes = [];
    if (pollVoted) {
      if (pollMultiple) {
        // For multiple-choice, select between 1 and 5 random options (but not all)
        const maxVotes = Math.min(5, pollOptionsCount - 1); // Ensure at least 1 option is not voted
        const numVotes = Math.max(1, Math.floor(Math.random() * maxVotes) + 1); // Random between 1 and maxVotes
        const availableIndices = Array.from(
          { length: pollOptionsCount },
          (_, i) => i,
        );
        for (let i = 0; i < numVotes; i++) {
          const randomIndex = Math.floor(
            Math.random() * availableIndices.length,
          );
          ownVotes.push(availableIndices[randomIndex]);
          availableIndices.splice(randomIndex, 1);
        }
        ownVotes.sort((a, b) => a - b);
      } else {
        // For single-choice, select one random option
        ownVotes = [Math.floor(Math.random() * pollOptionsCount)];
      }
    }

    base.poll = {
      id: 'poll-1',
      options: Array(pollOptionsCount)
        .fill(0)
        .map((_, i) => ({
          title: `Option ${i + 1}`,
          votesCount: Math.floor(Math.random() * 100),
        })),
      // Set expiration date in the past if poll is expired, otherwise in the future
      expiresAt: pollExpired
        ? new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // 24 hours ago
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours from now
      expired: pollExpired,
      multiple: pollMultiple,
      // Use votersCount for multiple-choice polls, votesCount for single-choice polls
      votesCount: 150,
      votersCount: pollMultiple ? 100 : undefined,
      voted: pollVoted,
      ownVotes: ownVotes,
    };
  }

  // Add spoiler if selected
  if (spoiler) {
    base.sensitive = true;
    base.spoilerText = 'Content warning: test spoiler';

    if (spoilerType === 'mediaOnly') {
      // For media-only spoiler, remove spoilerText but keep sensitive true
      base.spoilerText = '';
    }
  }

  // Add mentions and tags if needed
  if (contentType === 'mentions') {
    base.mentions = [
      {
        id: '1',
        username: 'cheeaun',
        url: 'https://example.social/@cheeaun',
        acct: 'cheeaun',
      },
      {
        id: '2',
        username: 'test',
        url: 'https://example.social/@test',
        acct: 'test',
      },
      {
        id: '3',
        username: 'another_user',
        url: 'https://example.social/@another_user',
        acct: 'another_user',
      },
    ];
  }

  // Add tags if selected or if contentType is hashtags
  if (showTags || contentType === 'hashtags') {
    const allTags = [
      'coding',
      'webdev',
      'javascript',
      'reactjs',
      'preact',
      'programming',
      'development',
      'frontend',
      'backend',
      'veryveryveryveryveryveryloooooooooooooooooooonnnnnnghashtag',
    ];

    const count = tagsCount === 'many' ? 10 : 3;
    base.tags = allTags.slice(0, count).map((name) => ({
      name,
      url: `https://example.social/tags/${name}`,
    }));
  }

  // Add any relevant filtered flags based on filter settings
  if (filters && filters.some((f) => f)) {
    base.filtered = filters
      .map((enabled, i) => {
        if (!enabled) return null;
        const filterTypes = ['hide', 'blur', 'warn'];
        return {
          filter: {
            id: `filter-${i}`,
            title: `Sample ${filterTypes[i]} filter`,
            context: ['home', 'public', 'thread', 'account'],
            filterAction: filterTypes[i],
          },
          keywordMatches: [],
          statusMatches: [],
        };
      })
      .filter(Boolean);
  }

  // Add link preview card if enabled
  if (showCard) {
    const isVideoCard = cardType === 'video';
    const isPostCard = cardType === 'post';
    const cardPortrait = cardImage === 'portrait';
    const cardBlurhash = cardImage === 'blurhash';
    const cardNoImage = cardImage === 'none';
    const [cardWidth, cardHeight] = cardPortrait ? [400, 900] : [600, 400];
    // Blurhash-only cards render through the blurred-image branch
    const resolvedCardType = cardBlurhash
      ? 'photo'
      : isPostCard
        ? 'link'
        : cardType;
    base.card = {
      url: isVideoCard
        ? 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
        : isPostCard
          ? 'https://x.com/example/status/123456789'
          : 'https://example.com/article',
      title: 'Example Article Title',
      description:
        cardDescription === 'none'
          ? ''
          : cardDescription === 'same-as-title'
            ? 'Example Article Title'
            : 'This is a sample description for the link preview card that appears under content.',
      type: resolvedCardType,
      image:
        resolvedCardType !== 'link' || cardNoImage || cardBlurhash
          ? undefined
          : `https://picsum.photos/seed/card${cardPortrait ? '-portrait' : ''}/${cardWidth}/${cardHeight}`,
      embedUrl:
        resolvedCardType === 'photo'
          ? `https://picsum.photos/seed/card-photo/${cardWidth}/${cardHeight}`
          : undefined,
      blurhash: cardBlurhash ? 'LEHV6nWB2yk8pyo0adR*.7kCMdnj' : undefined,
      width: cardWidth,
      height: cardHeight,
      providerName: isVideoCard ? 'YouTube' : 'Example Website',
      providerUrl: 'https://example.com',
      authorName: 'John Doe',
      authorUrl: 'https://example.com/author',
      language: 'en',
      publishedAt: new Date().toISOString(),
      authors: cardAuthors
        ? [
            {
              account: {
                id: '1',
                username: 'test 2',
                name: 'Test 2',
                displayName: 'Test 2 Display Name',
                avatar: '/logo-192.png',
                acct: 'test2@localhost',
                url: 'https://test2.localhost',
              },
            },
          ]
        : undefined,
    };
  }

  // Add _deleted flag if enabled
  if (deleted) {
    base._deleted = true;
  }

  // Add tagged collections if enabled
  if (showCollectionCard) {
    const cardsCount = Math.min(
      6,
      Math.max(1, parseInt(collectionCardsCount, 10) || 1),
    );
    const accountsCount = Math.max(
      0,
      parseInt(collectionAccountsCount, 10) || 0,
    );
    base.taggedCollections = Array(cardsCount)
      .fill(0)
      .map((_, j) => ({
        id: `sandbox-collection-${j}`,
        name: `Sandbox Test Collection ${j + 1}`,
        description:
          'A sample collection for testing the CollectionCard component.',
        url: `https://example.com/collection/sandbox-test-${j}`,
        itemsCount: accountsCount,
        items: Array(accountsCount)
          .fill(0)
          .map((_, i) => ({
            accountId: `sandbox-collection-${j}-${i}`,
          })),
        accountId: base.account?.id || 'sandbox-creator',
        language: 'en',
        updatedAt: new Date().toISOString(),
        discoverable: true,
        sensitive: false,
      }));
  }

  console.log('Final base', base);
  return base;
};

// Initial state
const INITIAL_STATE = {
  loading: false,
  mediaFirst: false,
  hasContent: true,
  contentType: 'short',
  visibility: 'public', // Default visibility
  hasSpoiler: false,
  spoilerType: 'all',
  mediaCount: '0',
  mediaTypes: [],
  pollCount: '0',
  pollMultiple: false,
  pollExpired: false,
  pollVoted: false,
  showCard: false,
  cardType: 'link', // Card type: link, post, photo, video
  cardImage: 'landscape', // Image variant: landscape, portrait, blurhash, none
  cardDescription: 'default', // Description variant: default, none, same-as-title
  cardAuthors: true, // Show the "More from [author]" byline
  showQuotes: false,
  quotesCount: '1',
  quoteNestingLevel: '0',
  quoteState: 'accepted', // State for all quote posts
  size: 'medium',
  filters: [false, false, false], // hide, blur, warn
  quoteFilters: [false, false, false], // hide, blur, warn for quotes
  mediaPreference: 'default',
  expandWarnings: false,
  contextType: 'none', // Default context type
  displayStyle: 'adaptive', // Display style for preview
  showTags: false, // New toggle for showing status tags
  tagsCount: 'few', // New option for tags count: 'few' (3) or 'many' (10)
  deleted: false, // Toggle to mark status as deleted
  showCollectionCard: false, // Toggle to show collection card
  collectionCardsCount: '1', // Number of collection cards (max 6)
  collectionAccountsCount: '3', // Number of accounts in each collection
  hidePostMetrics: false, // Hide post metrics (replies/boosts/favourites counts)
  hideProfileMetrics: false, // Hide profile metrics (followers/following/posts counts)
  lowercasePostText: false, // Lowercase post text
  postUsernameOnly: false, // Show username instead of display name on posts
  boosted: false, // Fake boosted state for the main post (no API calls)
  liked: false, // Fake liked state for the main post (no API calls)
  bookmarked: false, // Fake bookmarked state for the main post (no API calls)
};

export default function Sandbox() {
  useTitle('Sandbox', '/_sandbox');

  // Get the current user's instance to ensure sandbox works correctly
  // This makes sameInstance=true and authenticated=true if logged in
  const { instance: currentInstance } = api();

  // Snapshot the settings so toggling them re-renders the preview
  const snapStates = useSnapshot(states.settings);

  // Consolidated state for all toggles
  // Seed the settings-backed toggles from the current global settings
  const [initialState] = useState(() => ({
    ...INITIAL_STATE,
    hidePostMetrics: !!states.settings.hidePostMetrics,
    hideProfileMetrics: !!states.settings.hideProfileMetrics,
    lowercasePostText: !!states.settings.lowercasePostText,
    postUsernameOnly: !!states.settings.postUsernameOnly,
  }));
  const [toggleState, setToggleState] = useState(initialState);

  // Update function with view transitions
  const updateToggles = (updates) => {
    if (typeof updates === 'function') {
      updates = updates(toggleState);
    }

    // Check for browser support
    if (!document.startViewTransition) {
      setToggleState((prev) => ({ ...prev, ...updates }));
      return;
    }

    // Use view transition API
    document.startViewTransition(() => {
      setToggleState((prev) => ({ ...prev, ...updates }));
    });
  };

  // Set up preference stubbing
  useEffect(() => {
    console.log('User preference updated:', {
      mediaPreference: toggleState.mediaPreference,
      expandWarnings: toggleState.expandWarnings,
    });

    // Create a backup of the original method
    const originalGet = store.account.get;

    // Stub the store.account.get method to return our custom preferences
    store.account.get = (key) => {
      if (key === 'preferences') {
        console.log('Preferences requested, returning:', {
          'reading:expand:media': toggleState.mediaPreference,
          'reading:expand:spoilers': toggleState.expandWarnings,
        });
        return {
          'reading:expand:media': toggleState.mediaPreference,
          'reading:expand:spoilers': toggleState.expandWarnings,
        };
      }
      return originalGet.call(store.account, key);
    };

    // Clear the getPreferences cache to ensure our new preferences are used
    getPreferences.cache.clear();

    // Restore the original method when the component unmounts
    return () => {
      store.account.get = originalGet;
      getPreferences.cache.clear();
    };
  }, [toggleState.mediaPreference, toggleState.expandWarnings]);

  // These toggles drive global settings that Status reads directly, so we do
  // have to change states.settings while the sandbox is open. Keep it strictly
  // sandboxed: block persistence for these keys and restore the originals on exit.
  useEffect(() => {
    const originalSet = store.account.set;
    store.account.set = (key, value) => {
      if (
        key === 'settings-hidePostMetrics' ||
        key === 'settings-hideProfileMetrics' ||
        key === 'settings-lowercasePostText' ||
        key === 'settings-postUsernameOnly'
      ) {
        return;
      }
      return originalSet.call(store.account, key, value);
    };
    return () => {
      states.settings.hidePostMetrics = initialState.hidePostMetrics;
      states.settings.hideProfileMetrics = initialState.hideProfileMetrics;
      states.settings.lowercasePostText = initialState.lowercasePostText;
      states.settings.postUsernameOnly = initialState.postUsernameOnly;
      store.account.set = originalSet;
    };
  }, []);

  useEffect(() => {
    states.settings.hidePostMetrics = toggleState.hidePostMetrics;
    states.settings.hideProfileMetrics = toggleState.hideProfileMetrics;
    states.settings.lowercasePostText = toggleState.lowercasePostText;
    states.settings.postUsernameOnly = toggleState.postUsernameOnly;
  }, [
    toggleState.hidePostMetrics,
    toggleState.hideProfileMetrics,
    toggleState.lowercasePostText,
    toggleState.postUsernameOnly,
  ]);

  // Mock the api to simulate authentication for the sandbox's instance
  // This makes sameInstance=true and authenticated=true for poll voting
  useEffect(() => {
    // Save original entry
    const originalEntry = window.__API__?.apis?.[currentInstance];

    // Create mock masto client
    const mockMasto = {
      v1: {
        polls: {
          $select: () => ({
            fetch: () => Promise.resolve({}),
            vote: () => Promise.resolve({}),
          }),
        },
      },
    };

    // Set mock api entry with accessToken to simulate authentication
    window.__API__.apis[currentInstance] = {
      masto: mockMasto,
      streaming: null,
      instance: currentInstance,
      accessToken: 'sandbox-mock-token',
    };

    return () => {
      if (originalEntry) {
        window.__API__.apis[currentInstance] = originalEntry;
      } else {
        delete window.__API__.apis[currentInstance];
      }
    };
  }, [currentInstance]);

  // Generate status with current toggle values and context
  let mockStatus = MOCK_STATUS({
    toggles: {
      loading: toggleState.loading,
      mediaFirst: toggleState.mediaFirst,
      contentFormat: toggleState.hasContent ? 'text' : null,
      contentType: toggleState.contentType,
      visibility: toggleState.visibility, // Add visibility for the status
      spoiler: toggleState.hasSpoiler,
      spoilerType: toggleState.spoilerType,
      mediaCount: toggleState.mediaCount,
      mediaTypes: toggleState.mediaTypes,
      pollCount: toggleState.pollCount,
      pollMultiple: toggleState.pollMultiple,
      pollExpired: toggleState.pollExpired,
      pollVoted: toggleState.pollVoted,
      showCard: toggleState.showCard,
      cardType: toggleState.cardType,
      cardImage: toggleState.cardImage,
      cardDescription: toggleState.cardDescription,
      cardAuthors: toggleState.cardAuthors,
      showQuotes: toggleState.showQuotes,
      quotesCount: toggleState.quotesCount,
      quoteNestingLevel: toggleState.quoteNestingLevel,
      quoteState: toggleState.quoteState,
      size: toggleState.size,
      filters: toggleState.filters,
      quoteFilters: toggleState.quoteFilters,
      showTags: toggleState.showTags, // Add showTags toggle
      tagsCount: toggleState.tagsCount, // Add tagsCount option
      deleted: toggleState.deleted, // Add deleted toggle
      showCollectionCard: toggleState.showCollectionCard,
      collectionCardsCount: toggleState.collectionCardsCount,
      collectionAccountsCount: toggleState.collectionAccountsCount,
    },
  });

  // Fake boost/like/bookmark state for the main post only.
  // Intentionally not passed into MOCK_STATUS toggles so the status ID stays
  // stable — an ID change would tear down and recreate quote posts.
  // Quote posts are separate status objects in states.statuses, so they're
  // unaffected by these flags.
  mockStatus.reblogged = toggleState.boosted;
  mockStatus.favourited = toggleState.liked;
  mockStatus.bookmarked = toggleState.bookmarked;

  if (toggleState.contextType === 'reblog') {
    const rebloggedStatus = { ...mockStatus };
    mockStatus = {
      id: 'reblog-' + mockStatus.id,
      account: mockStatus.account, // Same account for simplicity
      reblog: rebloggedStatus,
      visibility: mockStatus.visibility,
      createdAt: new Date().toISOString(),
    };
  } else if (toggleState.contextType === 'group') {
    const groupStatus = { ...mockStatus };
    mockStatus.account = { ...mockStatus.account, group: true };
    mockStatus.reblog = groupStatus;
  } else if (toggleState.contextType === 'followed-tags') {
    const concreteId = 'followed-tags-status-123';
    mockStatus.id = concreteId;

    const sKey = statusKey(concreteId, currentInstance);
    console.log('Setting followed tags for key:', sKey);

    // Clear any existing tags for this status
    Object.keys(states.statusFollowedTags).forEach((key) => {
      delete states.statusFollowedTags[key];
    });

    states.statusFollowedTags[sKey] = ['hashtag', 'test'];
  } else if (toggleState.contextType === 'reply-to') {
    // Generate a unique ID
    const parentID = uid();
    const parentAcct = 'parent_user@example.social';

    mockStatus.inReplyToId = parentID;
    mockStatus.inReplyToAccountId = parentID;

    const parentAccount = {
      id: parentID,
      username: 'parent_user',
      displayName: 'Parent User',
      name: 'Parent User',
      url: 'https://example.social/@parent_user',
      acct: parentAcct,
    };

    mockStatus.mentions = [parentAccount];

    mockStatus.id = 'reply-' + uid();
  }

  // Directly observe the statusQuotes object for debugging
  useEffect(() => {
    console.log('Current statusQuotes:', states.statusQuotes);
  }, [
    toggleState.showQuotes,
    toggleState.quotesCount,
    toggleState.quoteNestingLevel,
  ]);

  // Create and update quote posts - using a fixed timestamp to keep IDs stable
  useEffect(() => {
    if (!mockStatus?.id) return;

    // Create a properly formatted sKey for the Status component to find quotes
    // Import statusKey from utils/states to create a proper key
    const sKey = statusKey(mockStatus.id, currentInstance);

    // Log the key we're using
    console.log('Quote posts key:', sKey);

    // Clear existing quotes for this status
    delete states.statusQuotes[sKey];

    if (toggleState.showQuotes && parseInt(toggleState.quotesCount, 10) > 0) {
      console.log('Setting up quotes for status:', sKey);

      // First, clean up all existing quote posts and their nested quotes
      // This ensures that when we decrement nesting level, the nested quotes are removed
      const cleanupExistingQuotes = () => {
        // Find all existing quote keys for this status
        Object.keys(states.statusQuotes).forEach((key) => {
          if (
            key.startsWith(currentInstance + '/quote-') ||
            key.startsWith(currentInstance + '/nested-quote-') ||
            key.startsWith(currentInstance + '/deep-nested-')
          ) {
            // Clean up nested quote references
            delete states.statusQuotes[key];
          }
        });

        // Also clean up the status objects
        // Match both raw keys and instance-prefixed keys (statusKey format)
        // so no stale quote statuses are left behind
        Object.keys(states.statuses).forEach((key) => {
          const rawKey = key.startsWith(currentInstance + '/')
            ? key.slice(currentInstance.length + 1)
            : key;
          if (
            rawKey.startsWith('quote-') ||
            rawKey.startsWith('nested-quote-') ||
            rawKey.startsWith('deep-nested-')
          ) {
            // Remove all quote-related status objects
            delete states.statuses[key];
          }
        });
      };

      // Clean up all existing quotes and their status objects
      cleanupExistingQuotes();

      // Create a set of simpler quote references - this is what QuoteStatuses component expects
      // Create only the exact number of quotes specified
      const quotesCount = parseInt(toggleState.quotesCount, 10);
      // Create exactly quotesCount number of quotes - no more, no less
      const quotes = Array(quotesCount)
        .fill(0)
        .map((_, i) => {
          // Use a stable ID format that doesn't change on re-render
          const quoteId = `quote-${i}-12345`;
          const nestingLevel = Math.min(
            parseInt(toggleState.quoteNestingLevel, 10) || 0,
            2,
          );

          // Create a simple reference object for QuoteStatuses
          const quoteRef = {
            id: quoteId,
            instance: currentInstance,
            url: `https://example.social/s/${quoteId}`, // Include URL to ensure uniqueness check works
            state:
              toggleState.quoteState === 'accepted'
                ? undefined
                : toggleState.quoteState, // Only set state if not accepted
          };

          // First, delete any existing status with this ID to avoid duplicates
          const quoteStatusKey = statusKey(quoteId, currentInstance);
          delete states.statuses[quoteStatusKey];

          // Create the actual status object for all quote states
          // This allows filtering logic to run even for non-accepted states
          {
            // Create the actual status object that will be retrieved by QuoteStatuses
            const quoteStatus = {
              id: quoteId,
              content: `<p>This is quote post ${i + 1}${i % 2 === 0 ? '' : ' with some extra text'}</p>`,
              account: {
                id: `quote-account-${i}`,
                username: `quote${i}`,
                name: `Quote User ${i}`,
                avatar: '/logo-192.png',
                acct: `quote${i}@example.social`,
                url: `https://example.social/@quote${i}`,
              },
              visibility: 'public',
              createdAt: new Date(Date.now() - i * 3600000).toISOString(), // Each post 1 hour older
              emojis: [],
              // First quote post should be plain (no media, no poll)
              mediaAttachments:
                i > 0 && i % 2 === 0
                  ? [
                      {
                        // Only non-first posts can have media (every 3rd post after the 1st)
                        id: `quote-media-${i}`,
                        type: 'image',
                        url: `https://picsum.photos/seed/quote-${i}/600/400`,
                        previewUrl: `https://picsum.photos/seed/quote-${i}/300/200`,
                        meta: {
                          original: { width: 600, height: 400 },
                          small: { width: 300, height: 200 },
                        },
                      },
                    ]
                  : [],
              poll:
                i > 0 && i % 3 === 0
                  ? {
                      // Only non-first posts can have polls (every 4th post after the 1st)
                      id: `quote-poll-${i}`,
                      options: [
                        {
                          title: 'Option A',
                          votesCount: Math.floor(Math.random() * 50),
                        },
                        {
                          title: 'Option B',
                          votesCount: Math.floor(Math.random() * 50),
                        },
                      ],
                      expiresAt: new Date(
                        Date.now() + 24 * 60 * 60 * 1000,
                      ).toISOString(),
                      multiple: false,
                      votesCount: Math.floor(Math.random() * 100),
                    }
                  : null,
            };

            // Add filtering to quote posts if enabled
            if (
              toggleState.quoteFilters &&
              toggleState.quoteFilters.some((f) => f)
            ) {
              quoteStatus.filtered = toggleState.quoteFilters
                .map((enabled, filterIndex) => {
                  if (!enabled) return null;
                  const filterTypes = ['hide', 'blur', 'warn'];
                  return {
                    filter: {
                      id: `quote-filter-${i}-${filterIndex}`,
                      title: `Quote ${filterTypes[filterIndex]} filter`,
                      context: ['home', 'public', 'thread', 'account'],
                      filterAction: filterTypes[filterIndex],
                    },
                    keywordMatches: [],
                    statusMatches: [],
                  };
                })
                .filter(Boolean);
            }

            // Assign the quote status to the states using the correct key format
            states.statuses[quoteStatusKey] = quoteStatus;

            // If nesting level > 0, add nested quotes to each quote post
            if (nestingLevel > 0 && i % 2 === 0) {
              // Add nested quotes to every other quote - use stable ID
              const nestedQuoteId = `nested-quote-${i}-12345`;

              // Use the proper instance-prefixed key (statusKey) so it matches
              // the `data-state-post-id` rendered in the DOM. The states GC
              // prunes keys that aren't mounted, so a raw key here would get
              // deleted and the nested quote would silently blank out.
              const nestedStatusKey = statusKey(nestedQuoteId, currentInstance);
              delete states.statuses[nestedStatusKey];

              // Add the nested quote post to states.statuses
              states.statuses[nestedStatusKey] = {
                id: nestedQuoteId,
                content: `<p>This is a nested quote inside quote ${i + 1}</p>`,
                account: {
                  id: `nested-account-${i}`,
                  username: `nested${i}`,
                  name: `Nested User ${i}`,
                  avatar: '/logo-192.png',
                  acct: `nested${i}@example.social`,
                  url: `https://example.social/@nested${i}`,
                },
                visibility: 'public',
                createdAt: new Date(
                  Date.now() - (i + 1) * 3600000,
                ).toISOString(),
                emojis: [],
                mediaAttachments: [], // No media in nested quotes for simplicity
              };

              // Create reference object for nested quote - critical for proper rendering
              const nestedQuoteRef = {
                id: nestedQuoteId,
                instance: currentInstance,
                url: `https://example.social/s/${nestedQuoteId}`,
              };

              // Add another level of nesting if specified
              if (nestingLevel > 1 && i === 0) {
                // Only add deepest nesting to first quote
                const deepNestedId = `deep-nested-${i}-12345`;

                // Same as nested quotes: prefix with instance so the key
                // matches the DOM's data-state-post-id and survives GC
                const deepNestedStatusKey = statusKey(
                  deepNestedId,
                  currentInstance,
                );
                delete states.statuses[deepNestedStatusKey];

                states.statuses[deepNestedStatusKey] = {
                  id: deepNestedId,
                  content: `<p>This is a deeply nested quote (level 2)</p>`,
                  account: {
                    id: `deep-account-${i}`,
                    username: `deep${i}`,
                    name: `Deep User ${i}`,
                    avatar: '/logo-192.png',
                    acct: `deep${i}@example.social`,
                    url: `https://example.social/@deep${i}`,
                  },
                  visibility: 'public',
                  createdAt: new Date(
                    Date.now() - (i + 2) * 3600000,
                  ).toISOString(),
                  emojis: [],
                };

                // Create deep nested reference
                const deepNestedRef = {
                  id: deepNestedId,
                  instance: currentInstance,
                  url: `https://example.social/s/${deepNestedId}`,
                };

                // Important: Use the proper key format for the nested quote
                const nestedKey = statusKey(nestedQuoteId, currentInstance);
                states.statusQuotes[nestedKey] = [deepNestedRef];
              }

              // Add nested quote to the quote's quotes using the proper key format
              const quoteKey = statusKey(quoteId, currentInstance);
              states.statusQuotes[quoteKey] = [nestedQuoteRef];
            }
          } // Close the quote status creation block

          return quoteRef;
        });

      // Set the quotes for the main status
      states.statusQuotes[sKey] = quotes;
    } else {
      // Remove quotes when toggle is turned off
      delete states.statusQuotes[sKey];
    }
  }, [
    mockStatus?.id,
    toggleState.showQuotes,
    toggleState.quotesCount,
    toggleState.quoteNestingLevel,
    toggleState.quoteState,
    toggleState.quoteFilters,
    toggleState.pollCount,
    toggleState.pollMultiple,
    toggleState.pollExpired,
    toggleState.pollVoted,
  ]);

  // Handler for filter checkboxes
  const handleFilterChange = (index) => {
    const newFilters = [...toggleState.filters];
    newFilters[index] = !newFilters[index];
    updateToggles({ filters: newFilters });
  };

  // Fake boost/like/bookmark triggers for the main post, for playing the
  // post's action button animations without real API calls.
  // Deliberately bypass updateToggles' view transitions so the animations
  // play in full instead of being masked by the transition.
  const toggleBoosted = () => {
    setToggleState((prev) => ({ ...prev, boosted: !prev.boosted }));
  };
  const toggleLiked = () => {
    setToggleState((prev) => ({ ...prev, liked: !prev.liked }));
  };
  const toggleBookmarked = () => {
    setToggleState((prev) => ({ ...prev, bookmarked: !prev.bookmarked }));
  };

  // Handler for quote filter checkboxes
  const handleQuoteFilterChange = (index) => {
    const newQuoteFilters = [...toggleState.quoteFilters];
    newQuoteFilters[index] = !newQuoteFilters[index];
    updateToggles({ quoteFilters: newQuoteFilters });
  };

  // Function to check if the current state is different from the initial state
  const hasChanges = () => {
    return Object.keys(initialState).some((key) => {
      if (Array.isArray(initialState[key])) {
        if (initialState[key].length !== toggleState[key].length) return true;
        return initialState[key].some((val, i) => val !== toggleState[key][i]);
      }
      return initialState[key] !== toggleState[key];
    });
  };

  // Function to reset state to initial values
  const resetToInitialState = () => {
    if (document.startViewTransition) {
      document.startViewTransition(() => {
        setToggleState({ ...initialState });
      });
    } else {
      setToggleState({ ...initialState });
    }
  };

  // Pre-populate states.accounts with collection account data
  // This must happen synchronously during render so CollectionCard can read them
  if (toggleState.showCollectionCard) {
    const cardsCount = Math.min(
      6,
      Math.max(1, parseInt(toggleState.collectionCardsCount, 10) || 1),
    );
    const accountsCount = Math.max(
      0,
      parseInt(toggleState.collectionAccountsCount, 10) || 0,
    );

    // Add creator account
    states.accounts['sandbox-creator'] = {
      id: 'sandbox-creator',
      username: 'sandbox-creator',
      acct: `sandbox-creator@${currentInstance}`,
      displayName: 'Sandbox Creator',
      avatarStatic: `https://picsum.photos/seed/sandbox-creator/200`,
      avatar: `https://picsum.photos/seed/sandbox-creator/200`,
      bot: false,
      url: `https://${currentInstance}/@sandbox-creator`,
    };
    if (!states.accounts['sandbox-account']) {
      states.accounts['sandbox-account'] = {
        id: 'sandbox-account',
        username: 'TestUsername',
        acct: `TestUsername@${currentInstance}`,
        displayName: 'Test Display Name',
        avatarStatic: '/logo-192.png',
        avatar: '/logo-192.png',
        bot: false,
        url: `https://${currentInstance}/@test`,
      };
    }

    // Add collection member accounts for all collections
    for (let j = 0; j < cardsCount; j++) {
      for (let i = 0; i < accountsCount; i++) {
        const id = `sandbox-collection-${j}-${i}`;
        states.accounts[id] = {
          id,
          username: `collection${j}-${i}`,
          acct: `collection${j}-${i}@${currentInstance}`,
          displayName: `Collection ${j + 1} User ${i}`,
          avatarStatic: `https://picsum.photos/seed/sandbox-coll-${j}-${i}/200`,
          avatar: `https://picsum.photos/seed/sandbox-coll-${j}-${i}/200`,
          bot: i === 0,
          url: `https://${currentInstance}/@collection${j}-${i}`,
        };
      }
    }
  }

  return (
    <main id="sandbox">
      <header>
        <a href="#/" class="button plain4">
          ×
        </a>
        <h1>Sandbox</h1>
      </header>
      <div
        class={`sandbox-preview ${toggleState.displayStyle}`}
        onClickCapture={(e) => {
          const isAllowed = e.target.closest(
            '.media, .media-caption, .spoiler-button, .spoiler-media-button, .math-block button, .status-card-unfulfilled button, .poll .poll-results-button, .poll .poll-hide-results-button, .poll-options .poll-option',
          );
          if (isAllowed) return;
          e.preventDefault();
          e.stopPropagation();
          return false;
        }}
      >
        <FilterContext.Provider value={'home'}>
          {toggleState.loading ? (
            <Status
              skeleton
              mediaFirst={toggleState.mediaFirst}
              key={`skeleton-${toggleState.mediaFirst}`}
            />
          ) : (
            <Status
              status={mockStatus}
              mediaFirst={toggleState.mediaFirst}
              size={
                toggleState.size === 'small'
                  ? 's'
                  : toggleState.size === 'medium'
                    ? 'm'
                    : 'l'
              }
              instance={currentInstance}
              allowFilters={true}
              showFollowedTags
              key={`status-${toggleState.mediaPreference}-${toggleState.expandWarnings}-${snapStates.hidePostMetrics}-${snapStates.postUsernameOnly}-${Date.now()}`}
              // Prevent opening as URL
              onMediaClick={(e, i, media, status) => {
                e.preventDefault();
                states.showMediaModal = {
                  mediaAttachments: status.mediaAttachments,
                  mediaIndex: i,
                };
              }}
            />
          )}
        </FilterContext.Provider>
      </div>
      <form class="sandbox-toggles" onSubmit={(e) => e.preventDefault()}>
        <header>
          <h2>Post Controls</h2>
          <button
            type="button"
            onClick={resetToInitialState}
            class="reset-button small plain6"
            hidden={!hasChanges()}
          >
            Reset
          </button>
        </header>
        <ul>
          <li>
            <b>Miscellaneous</b>
            <ul>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.loading}
                    onChange={() =>
                      updateToggles({ loading: !toggleState.loading })
                    }
                  />
                  <span>Loading</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.mediaFirst}
                    onChange={() =>
                      updateToggles({ mediaFirst: !toggleState.mediaFirst })
                    }
                  />
                  <span>Media first</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.deleted}
                    onChange={() =>
                      updateToggles({ deleted: !toggleState.deleted })
                    }
                  />
                  <span>Deleted</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.postUsernameOnly}
                    onChange={() =>
                      updateToggles({
                        postUsernameOnly: !toggleState.postUsernameOnly,
                      })
                    }
                  />
                  <span>Show username instead of display name</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <b>Wellbeing</b>
            <ul>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.hidePostMetrics}
                    onChange={() =>
                      updateToggles({
                        hidePostMetrics: !toggleState.hidePostMetrics,
                      })
                    }
                  />
                  <span>Hide post metrics</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.hideProfileMetrics}
                    onChange={() =>
                      updateToggles({
                        hideProfileMetrics: !toggleState.hideProfileMetrics,
                      })
                    }
                  />
                  <span>Hide profile metrics</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.lowercasePostText}
                    onChange={() =>
                      updateToggles({
                        lowercasePostText: !toggleState.lowercasePostText,
                      })
                    }
                  />
                  <span>Lowercase timeline post text</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <b>Actions</b>
            <ul>
              <li>
                <button
                  type="button"
                  class="small plain6 action-button boost"
                  onClick={toggleBoosted}
                >
                  {toggleState.boosted ? 'Unboost' : 'Boost'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  class="small plain6 action-button like"
                  onClick={toggleLiked}
                >
                  {toggleState.liked ? 'Unlike' : 'Like'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  class="small plain6 action-button bookmark"
                  onClick={toggleBookmarked}
                >
                  {toggleState.bookmarked ? 'Unbookmark' : 'Bookmark'}
                </button>
              </li>
            </ul>
          </li>
          <li>
            <b>Visibility</b>
            <ul>
              <li>
                <label>
                  <input
                    type="radio"
                    name="visibility"
                    checked={toggleState.visibility === 'public'}
                    onChange={() => updateToggles({ visibility: 'public' })}
                  />
                  <span>Public</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="visibility"
                    checked={toggleState.visibility === 'unlisted'}
                    onChange={() => updateToggles({ visibility: 'unlisted' })}
                  />
                  <span>Quiet public</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="visibility"
                    checked={toggleState.visibility === 'private'}
                    onChange={() => updateToggles({ visibility: 'private' })}
                  />
                  <span>Private</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="visibility"
                    checked={toggleState.visibility === 'direct'}
                    onChange={() => updateToggles({ visibility: 'direct' })}
                  />
                  <span>Direct</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <b>Content</b>
            <ul>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.hasContent}
                    onChange={() => {
                      // Create the update object
                      const updates = { hasContent: !toggleState.hasContent };

                      // If turning off text and no media, then add media
                      if (
                        toggleState.hasContent &&
                        parseInt(toggleState.mediaCount) === 0
                      ) {
                        updates.mediaCount = '1';
                      }

                      // Apply all updates in one transition
                      updateToggles(updates);
                    }}
                    disabled={parseInt(toggleState.mediaCount) === 0}
                  />
                  <span>Text</span>
                </label>
                <ul>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'short'}
                        onChange={() => updateToggles({ contentType: 'short' })}
                        disabled={!toggleState.hasContent}
                      />
                      <span>Short</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'long'}
                        onChange={() => updateToggles({ contentType: 'long' })}
                        disabled={!toggleState.hasContent}
                      />
                      <span>Long</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'shortVerticalLr'}
                        onChange={() =>
                          updateToggles({ contentType: 'shortVerticalLr' })
                        }
                        disabled={!toggleState.hasContent}
                      />
                      <span>Short vertical-lr</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'longVerticalLr'}
                        onChange={() =>
                          updateToggles({ contentType: 'longVerticalLr' })
                        }
                        disabled={!toggleState.hasContent}
                      />
                      <span>Long vertical-lr</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'links'}
                        onChange={() => updateToggles({ contentType: 'links' })}
                        disabled={!toggleState.hasContent}
                      />
                      <span>With links</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'hashtags'}
                        onChange={() =>
                          updateToggles({ contentType: 'hashtags' })
                        }
                        disabled={!toggleState.hasContent}
                      />
                      <span>With hashtags</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'mentions'}
                        onChange={() =>
                          updateToggles({ contentType: 'mentions' })
                        }
                        disabled={!toggleState.hasContent}
                      />
                      <span>With mentions</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'math'}
                        onChange={() => updateToggles({ contentType: 'math' })}
                        disabled={!toggleState.hasContent}
                      />
                      <span>With math</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="contentType"
                        checked={toggleState.contentType === 'code'}
                        onChange={() => updateToggles({ contentType: 'code' })}
                        disabled={!toggleState.hasContent}
                      />
                      <span>With code</span>
                    </label>
                  </li>
                </ul>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.hasSpoiler}
                    onChange={() =>
                      updateToggles({ hasSpoiler: !toggleState.hasSpoiler })
                    }
                  />
                  <span>Content warning</span>
                </label>
                {toggleState.hasSpoiler && (
                  <ul>
                    <li>
                      <label>
                        <input
                          type="radio"
                          name="spoilerType"
                          checked={toggleState.spoilerType === 'all'}
                          onChange={() => updateToggles({ spoilerType: 'all' })}
                        />
                        <span>Whole content</span>
                      </label>
                    </li>
                    <li>
                      <label>
                        <input
                          type="radio"
                          name="spoilerType"
                          checked={toggleState.spoilerType === 'mediaOnly'}
                          onChange={() =>
                            updateToggles({ spoilerType: 'mediaOnly' })
                          }
                        />
                        <span>Media only</span>
                      </label>
                    </li>
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={parseInt(toggleState.mediaCount) > 0}
                    onChange={(e) => {
                      const newHasMedia = e.target.checked;
                      const updates = {
                        mediaCount: newHasMedia ? '1' : '0',
                        mediaTypes: newHasMedia ? ['image'] : [],
                      };

                      // If removing media and no text content, enable text content
                      if (!newHasMedia && !toggleState.hasContent) {
                        updates.hasContent = true;
                      }

                      updateToggles(updates);
                    }}
                  />
                  <span>Media</span>
                  <input
                    type="number"
                    min="1"
                    // max="4"
                    value={
                      toggleState.mediaCount === '0'
                        ? '1'
                        : toggleState.mediaCount
                    }
                    step="1"
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || 1;
                      updateToggles(({ mediaTypes = [] }) => {
                        mediaTypes[value - 1] = 'image';
                        return {
                          mediaCount: String(value),
                          mediaTypes,
                        };
                      });
                    }}
                    disabled={parseInt(toggleState.mediaCount) === 0}
                  />
                </label>

                {parseInt(toggleState.mediaCount) > 0 && (
                  <ul class="media-types">
                    {Array.from(
                      { length: parseInt(toggleState.mediaCount) },
                      (_, index) => (
                        <li key={`media-type-${index}`}>
                          <label>
                            <input
                              type="radio"
                              name={`mediaType${index}`}
                              checked={
                                toggleState.mediaTypes[index] === 'image'
                              }
                              onChange={() => {
                                const newMediaTypes = [
                                  ...toggleState.mediaTypes,
                                ];
                                newMediaTypes[index] = 'image';
                                updateToggles({ mediaTypes: newMediaTypes });
                              }}
                            />
                            <span>Image</span>
                          </label>
                          <label>
                            <input
                              type="radio"
                              name={`mediaType${index}`}
                              checked={toggleState.mediaTypes[index] === 'gifv'}
                              onChange={() => {
                                const newMediaTypes = [
                                  ...toggleState.mediaTypes,
                                ];
                                newMediaTypes[index] = 'gifv';
                                updateToggles({ mediaTypes: newMediaTypes });
                              }}
                            />
                            <span>GIFV</span>
                          </label>
                          <label>
                            <input
                              type="radio"
                              name={`mediaType${index}`}
                              checked={
                                toggleState.mediaTypes[index] === 'video'
                              }
                              onChange={() => {
                                const newMediaTypes = [
                                  ...toggleState.mediaTypes,
                                ];
                                newMediaTypes[index] = 'video';
                                updateToggles({ mediaTypes: newMediaTypes });
                              }}
                            />
                            <span>Video</span>
                          </label>
                          <label>
                            <input
                              type="radio"
                              name={`mediaType${index}`}
                              checked={
                                toggleState.mediaTypes[index] === 'audio'
                              }
                              onChange={() => {
                                const newMediaTypes = [
                                  ...toggleState.mediaTypes,
                                ];
                                newMediaTypes[index] = 'audio';
                                updateToggles({ mediaTypes: newMediaTypes });
                              }}
                            />
                            <span>Audio</span>
                          </label>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={parseInt(toggleState.pollCount) > 0}
                    onChange={(e) => {
                      const updates = {
                        pollCount: e.target.checked ? '2' : '0',
                      };

                      // Reset multiple and voted to false when disabling poll
                      if (!e.target.checked) {
                        updates.pollMultiple = false;
                        updates.pollVoted = false;
                      }

                      updateToggles(updates);
                    }}
                  />
                  <span>Poll</span>
                  <input
                    type="number"
                    min="2"
                    autocomplete="off"
                    value={toggleState.pollCount}
                    step="2"
                    onChange={(e) =>
                      updateToggles({ pollCount: e.target.value })
                    }
                    disabled={parseInt(toggleState.pollCount) === 0}
                  />
                </label>
                {parseInt(toggleState.pollCount) > 0 && (
                  <ul>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.pollMultiple}
                          onChange={() =>
                            updateToggles({
                              pollMultiple: !toggleState.pollMultiple,
                            })
                          }
                        />
                        <span>Multiple</span>
                      </label>
                    </li>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.pollExpired}
                          onChange={() =>
                            updateToggles({
                              pollExpired: !toggleState.pollExpired,
                            })
                          }
                        />
                        <span>Expired</span>
                      </label>
                    </li>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.pollVoted}
                          onChange={() =>
                            updateToggles({ pollVoted: !toggleState.pollVoted })
                          }
                        />
                        <span>Voted</span>
                      </label>
                    </li>
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.showCard}
                    onChange={() =>
                      updateToggles({ showCard: !toggleState.showCard })
                    }
                  />
                  <span>Link preview card</span>
                  <sup>1</sup>
                </label>
                {toggleState.showCard && (
                  <ul>
                    <li>
                      <b>Type</b>
                      <ul>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="cardType"
                              checked={toggleState.cardType === 'link'}
                              onChange={() =>
                                updateToggles({ cardType: 'link' })
                              }
                            />
                            <span>Link</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="cardType"
                              checked={toggleState.cardType === 'post'}
                              onChange={() =>
                                updateToggles({ cardType: 'post' })
                              }
                            />
                            <span>Post</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="cardType"
                              checked={toggleState.cardType === 'photo'}
                              onChange={() =>
                                updateToggles({ cardType: 'photo' })
                              }
                            />
                            <span>Photo</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="cardType"
                              checked={toggleState.cardType === 'video'}
                              onChange={() =>
                                updateToggles({ cardType: 'video' })
                              }
                            />
                            <span>Video (YouTube)</span>
                          </label>
                        </li>
                      </ul>
                    </li>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.cardImage !== 'none'}
                          onChange={(e) =>
                            updateToggles({
                              cardImage: e.target.checked
                                ? 'landscape'
                                : 'none',
                            })
                          }
                          disabled={
                            toggleState.cardType !== 'link' &&
                            toggleState.cardType !== 'post'
                          }
                        />
                        <span>Image</span>
                      </label>
                      {toggleState.cardImage !== 'none' && (
                        <ul>
                          <li>
                            <label>
                              <input
                                type="radio"
                                name="cardImage"
                                checked={toggleState.cardImage === 'landscape'}
                                onChange={() =>
                                  updateToggles({ cardImage: 'landscape' })
                                }
                                disabled={
                                  toggleState.cardType !== 'link' &&
                                  toggleState.cardType !== 'post'
                                }
                              />
                              <span>Landscape</span>
                            </label>
                          </li>
                          <li>
                            <label>
                              <input
                                type="radio"
                                name="cardImage"
                                checked={toggleState.cardImage === 'portrait'}
                                onChange={() =>
                                  updateToggles({ cardImage: 'portrait' })
                                }
                                disabled={
                                  toggleState.cardType !== 'link' &&
                                  toggleState.cardType !== 'post'
                                }
                              />
                              <span>Portrait</span>
                            </label>
                          </li>
                          <li>
                            <label>
                              <input
                                type="radio"
                                name="cardImage"
                                checked={toggleState.cardImage === 'blurhash'}
                                onChange={() =>
                                  updateToggles({ cardImage: 'blurhash' })
                                }
                                disabled={
                                  toggleState.cardType !== 'link' &&
                                  toggleState.cardType !== 'post'
                                }
                              />
                              <span>Blurhash only</span>
                            </label>
                          </li>
                        </ul>
                      )}
                    </li>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.cardDescription !== 'none'}
                          onChange={(e) =>
                            updateToggles({
                              cardDescription: e.target.checked
                                ? 'default'
                                : 'none',
                            })
                          }
                        />
                        <span>Description</span>
                      </label>
                      {toggleState.cardDescription !== 'none' && (
                        <ul>
                          <li>
                            <label>
                              <input
                                type="checkbox"
                                checked={
                                  toggleState.cardDescription ===
                                  'same-as-title'
                                }
                                onChange={(e) =>
                                  updateToggles({
                                    cardDescription: e.target.checked
                                      ? 'same-as-title'
                                      : 'default',
                                  })
                                }
                              />
                              <span>Same as title</span>
                            </label>
                          </li>
                        </ul>
                      )}
                    </li>
                    <li>
                      <label>
                        <input
                          type="checkbox"
                          checked={toggleState.cardAuthors}
                          onChange={() =>
                            updateToggles({
                              cardAuthors: !toggleState.cardAuthors,
                            })
                          }
                        />
                        <span>Byline author</span>
                      </label>
                    </li>
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.showTags}
                    onChange={() =>
                      updateToggles({ showTags: !toggleState.showTags })
                    }
                  />
                  <span>Out-of-bound tags</span>
                </label>
                {toggleState.showTags && (
                  <ul>
                    <li>
                      <label>
                        <input
                          type="radio"
                          name="tagsCount"
                          checked={toggleState.tagsCount === 'few'}
                          onChange={() => updateToggles({ tagsCount: 'few' })}
                        />
                        <span>Few</span>
                      </label>
                    </li>
                    <li>
                      <label>
                        <input
                          type="radio"
                          name="tagsCount"
                          checked={toggleState.tagsCount === 'many'}
                          onChange={() => updateToggles({ tagsCount: 'many' })}
                        />
                        <span>Many</span>
                      </label>
                    </li>
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.showQuotes}
                    onChange={() =>
                      updateToggles({ showQuotes: !toggleState.showQuotes })
                    }
                  />
                  <span>Quote post</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={toggleState.quotesCount}
                    step="1"
                    onChange={(e) => {
                      // Make sure to convert to a number first to avoid string concatenation
                      const count = parseInt(e.target.value, 10) || 1;
                      updateToggles({ quotesCount: String(count) });
                    }}
                    disabled={!toggleState.showQuotes}
                  />
                  <sup>2</sup>
                </label>
                {toggleState.showQuotes && (
                  <ul>
                    <li>
                      <label>
                        <span>Nested quote post</span>
                        <input
                          type="number"
                          min="0"
                          max="2"
                          value={toggleState.quoteNestingLevel}
                          step="1"
                          onChange={(e) => {
                            // Make sure to convert to a number first to avoid string concatenation
                            const level = parseInt(e.target.value, 10) || 0;
                            updateToggles({ quoteNestingLevel: String(level) });
                          }}
                        />
                      </label>
                    </li>

                    <li>
                      <span>Quote state</span>
                      <ul>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="accepted"
                              checked={toggleState.quoteState === 'accepted'}
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Accepted</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="deleted"
                              checked={toggleState.quoteState === 'deleted'}
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Deleted</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="unauthorized"
                              checked={
                                toggleState.quoteState === 'unauthorized'
                              }
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Unauthorized</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="pending"
                              checked={toggleState.quoteState === 'pending'}
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Pending</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="rejected"
                              checked={toggleState.quoteState === 'rejected'}
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Rejected</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="revoked"
                              checked={toggleState.quoteState === 'revoked'}
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Revoked</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="blocked_account"
                              checked={
                                toggleState.quoteState === 'blocked_account'
                              }
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Blocked account</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="blocked_domain"
                              checked={
                                toggleState.quoteState === 'blocked_domain'
                              }
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Blocked domain</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="radio"
                              name="quoteState"
                              value="muted_account"
                              checked={
                                toggleState.quoteState === 'muted_account'
                              }
                              onChange={(e) => {
                                updateToggles({ quoteState: e.target.value });
                              }}
                            />
                            <span>Muted account</span>
                          </label>
                        </li>
                      </ul>
                    </li>
                    <li>
                      <b>Quote Filters</b>
                      <ul>
                        <li>
                          <label>
                            <input
                              type="checkbox"
                              checked={toggleState.quoteFilters[0]}
                              onChange={() => handleQuoteFilterChange(0)}
                            />
                            <span>Hide</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="checkbox"
                              checked={toggleState.quoteFilters[1]}
                              onChange={() => handleQuoteFilterChange(1)}
                            />
                            <span>Blur</span>
                          </label>
                        </li>
                        <li>
                          <label>
                            <input
                              type="checkbox"
                              checked={toggleState.quoteFilters[2]}
                              onChange={() => handleQuoteFilterChange(2)}
                            />
                            <span>Warn</span>
                          </label>
                        </li>
                      </ul>
                    </li>
                  </ul>
                )}
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.showCollectionCard}
                    onChange={() =>
                      updateToggles({
                        showCollectionCard: !toggleState.showCollectionCard,
                      })
                    }
                  />
                  <span>Collection card</span>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={toggleState.collectionCardsCount}
                    step="1"
                    onChange={(e) => {
                      const count = Math.min(
                        6,
                        Math.max(1, parseInt(e.target.value, 10) || 1),
                      );
                      updateToggles({
                        collectionCardsCount: String(count),
                      });
                    }}
                    disabled={!toggleState.showCollectionCard}
                  />
                </label>
                {toggleState.showCollectionCard && (
                  <ul>
                    <li>
                      <label>
                        <span>Accounts count</span>
                        <input
                          type="number"
                          min="0"
                          max="25"
                          value={toggleState.collectionAccountsCount}
                          step="1"
                          onChange={(e) => {
                            const count = Math.max(
                              0,
                              parseInt(e.target.value, 10) || 0,
                            );
                            updateToggles({
                              collectionAccountsCount: String(count),
                            });
                          }}
                        />
                      </label>
                    </li>
                  </ul>
                )}
              </li>
            </ul>
          </li>
          <li>
            <b>Size</b>
            <ul>
              <li>
                <label>
                  <input
                    type="radio"
                    name="size"
                    checked={toggleState.size === 'small'}
                    onChange={() => updateToggles({ size: 'small' })}
                  />
                  <span>Small</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="size"
                    checked={toggleState.size === 'medium'}
                    onChange={() => updateToggles({ size: 'medium' })}
                  />
                  <span>Medium</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="size"
                    checked={toggleState.size === 'large'}
                    onChange={() => updateToggles({ size: 'large' })}
                  />
                  <span>Large</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <b>Context</b>
            <ul>
              <li>
                <label>
                  <input
                    type="radio"
                    name="contextType"
                    checked={toggleState.contextType === 'none'}
                    onChange={() => updateToggles({ contextType: 'none' })}
                  />
                  <span>None</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="contextType"
                    checked={toggleState.contextType === 'reblog'}
                    onChange={() => updateToggles({ contextType: 'reblog' })}
                  />
                  <span>Boost</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="contextType"
                    checked={toggleState.contextType === 'group'}
                    onChange={() => updateToggles({ contextType: 'group' })}
                  />
                  <span>Group</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="contextType"
                    checked={toggleState.contextType === 'followed-tags'}
                    onChange={() =>
                      updateToggles({ contextType: 'followed-tags' })
                    }
                  />
                  <span>Followed tags</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="contextType"
                    checked={toggleState.contextType === 'reply-to'}
                    onChange={() => updateToggles({ contextType: 'reply-to' })}
                  />
                  <span>Reply-to</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <b>Filters</b>
            <ul>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.filters[0]}
                    onChange={() => handleFilterChange(0)}
                  />
                  <span>Hide</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.filters[1]}
                    onChange={() => handleFilterChange(1)}
                  />
                  <span>Blur</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.filters[2]}
                    onChange={() => handleFilterChange(2)}
                  />
                  <span>Warn</span>
                </label>
              </li>
            </ul>
          </li>
          <li class="toggle-display">
            <b>Display</b>
            <ul>
              <li>
                <label>
                  <input
                    type="radio"
                    name="displayStyle"
                    checked={toggleState.displayStyle === 'adaptive'}
                    onChange={() => updateToggles({ displayStyle: 'adaptive' })}
                  />
                  <span>Adaptive</span>
                </label>
              </li>
              <li>
                <label>
                  <input
                    type="radio"
                    name="displayStyle"
                    checked={toggleState.displayStyle === 'narrow'}
                    onChange={() => updateToggles({ displayStyle: 'narrow' })}
                  />
                  <span>Narrow</span>
                </label>
              </li>
            </ul>
          </li>
          <li>
            <h3>User preferences for sensitive content</h3>
            <ul>
              <li>
                <b>Media display</b>
                <ul>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="mediaPreference"
                        checked={toggleState.mediaPreference === 'default'}
                        onChange={() =>
                          updateToggles({ mediaPreference: 'default' })
                        }
                      />
                      <span>Hide media marked as sensitive</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="mediaPreference"
                        checked={toggleState.mediaPreference === 'show_all'}
                        onChange={() =>
                          updateToggles({ mediaPreference: 'show_all' })
                        }
                      />
                      <span>Always show media</span>
                    </label>
                  </li>
                  <li>
                    <label>
                      <input
                        type="radio"
                        name="mediaPreference"
                        checked={toggleState.mediaPreference === 'hide_all'}
                        onChange={() =>
                          updateToggles({ mediaPreference: 'hide_all' })
                        }
                      />
                      <span>Always hide media</span>
                      {/* <sup>2</sup> */}
                    </label>
                  </li>
                </ul>
              </li>
              <li>
                <label>
                  <input
                    type="checkbox"
                    checked={toggleState.expandWarnings}
                    onChange={() =>
                      updateToggles({
                        expandWarnings: !toggleState.expandWarnings,
                      })
                    }
                  />{' '}
                  <span>Always expand posts marked with content warnings</span>
                </label>
              </li>
            </ul>
          </li>
        </ul>
        <footer>
          <ul>
            <li>
              Link preview card conditionally renders based on presence of other
              elements like media, etc.
            </li>
            <li>
              Only the first quote post is rendered at small/medium size. Set
              size to Large to show all of them.
            </li>
            {/* <li>"Always hide media" is not supported yet.</li> */}
          </ul>
          <p>
            Images are from{' '}
            <a href="https://picsum.photos/" target="_blank" rel="noopener">
              Lorem Picsum
            </a>
            . Videos and audio are extracted from{' '}
            <a
              href="https://en.wikipedia.org/wiki/Big_Buck_Bunny"
              target="_blank"
              rel="noopener"
            >
              Big Buck Bunny
            </a>
            .
          </p>
        </footer>
      </form>
    </main>
  );
}
