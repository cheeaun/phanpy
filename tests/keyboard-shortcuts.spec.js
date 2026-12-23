// @ts-check
import { expect, test } from '@playwright/test';

// Late API calls (compose, mention search) happen after the PWA service worker
// is active, and page.route does not intercept those requests.
test.use({ serviceWorkers: 'block' });

/** @typedef {import('@playwright/test').Page} Page */

/**
 * Globals the app and this spec read/write on `window`. Declared here instead
 * of a global .d.ts so the project stays TypeScript-free.
 * @typedef {Window & {
 *   __STATES__?: { showCompose?: boolean, showSettings?: boolean },
 *   __alertCalled?: boolean,
 *   __alertCount?: number,
 *   __openCalls?: Array<Array<unknown>>,
 *   CloseWatcher?: unknown,
 * }} TestWindow
 */

const MOCK_INSTANCE_RESPONSE = {
  uri: 'test.social',
  title: 'Test Social',
  domain: 'test.social',
  version: '4.0.0',
  configuration: {
    statuses: { maxCharacters: 500, maxMediaAttachments: 4 },
    polls: {
      maxOptions: 4,
      maxCharactersPerOption: 50,
      minExpiration: 300,
      maxExpiration: 86400,
    },
    urls: { streaming: 'wss://test.social' },
  },
};

const MOCK_ACCOUNT_INFO = {
  id: '1',
  username: 'testuser',
  acct: 'testuser',
  display_name: 'Test User',
  locked: false,
  bot: false,
  discoverable: true,
  created_at: '2024-01-01T00:00:00.000Z',
  note: '<p>Test user</p>',
  url: 'https://test.social/@testuser',
  uri: 'https://test.social/users/testuser',
  avatar: 'https://test.social/avatars/test.png',
  avatar_static: 'https://test.social/avatars/test.png',
  header: 'https://test.social/headers/test.png',
  header_static: 'https://test.social/headers/test.png',
  followers_count: 100,
  following_count: 50,
  statuses_count: 500,
  last_status_at: '2024-06-01',
  emojis: [],
  roles: [],
  fields: [],
};

/** @param {number} id @param {number} [index] */
function createMockPost(id, index) {
  const i = index ?? 0;
  return {
    id: String(id),
    created_at: new Date(Date.now() - i * 900000).toISOString(),
    account: {
      id: '1',
      username: 'testuser',
      acct: 'testuser',
      display_name: 'Test User',
      url: 'https://test.social/@testuser',
      uri: 'https://test.social/users/testuser',
      avatar: 'https://test.social/avatar.png',
      avatar_static: 'https://test.social/avatar.png',
      header: 'https://test.social/header.png',
      header_static: 'https://test.social/header.png',
      followers_count: 100,
      following_count: 50,
      statuses_count: 200,
      last_status_at: '2024-06-01',
      emojis: [],
      fields: [],
    },
    content: `<p>Test post ${i}</p>`,
    uri: `https://test.social/users/testuser/statuses/${id}`,
    url: `https://test.social/@testuser/${id}`,
    media_attachments: [],
    mentions: [],
    tags: [],
    emojis: [],
    reblogs_count: 0,
    favourites_count: 0,
    replies_count: 0,
    sensitive: false,
    spoiler_text: '',
    visibility: 'public',
    language: 'en',
    favourited: false,
    reblogged: false,
    bookmarked: false,
    muted: false,
    pinned: false,
  };
}

/** @param {Page} page */
async function setupMockHomeEnv(page) {
  await page.route('**/api/v2/instance', async (route) => {
    await route.fulfill({ json: MOCK_INSTANCE_RESPONSE });
  });
  await page.route('**/api/v1/instance', async (route) => {
    await route.fulfill({ json: MOCK_INSTANCE_RESPONSE });
  });
  await page.goto('/#/_mock/home');
  await page.waitForSelector('.timeline-item', { timeout: 15000 });
  await expect(page.locator('#shortcuts .tab-bar')).toBeVisible({
    timeout: 15000,
  });
}

/** @param {Page} page */
async function setupLoggedInEnv(page) {
  await page.addInitScript(() => {
    const account = {
      info: {
        id: '1',
        username: 'testuser',
        acct: 'testuser',
        display_name: 'Test User',
        avatar: 'https://test.social/avatar.png',
        avatar_static: 'https://test.social/avatar.png',
        header: 'https://test.social/header.png',
        header_static: 'https://test.social/header.png',
      },
      instanceURL: 'test.social',
      accessToken: 'mock-access-token',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastAccessedAt: Date.now(),
    };
    localStorage.setItem('accounts', JSON.stringify([account]));
    sessionStorage.setItem('currentAccount', '1');
    localStorage.setItem(
      'preferences',
      JSON.stringify({
        '1@test.social': { 'posting:default:visibility': 'public' },
      }),
    );
    localStorage.setItem(
      'instances',
      JSON.stringify({
        'test.social': {
          uri: 'test.social',
          title: 'Test Social',
          version: '4.0.0',
          configuration: {
            statuses: { maxCharacters: 500, maxMediaAttachments: 4 },
            polls: {
              maxOptions: 4,
              maxCharactersPerOption: 50,
              minExpiration: 300,
              maxExpiration: 86400,
            },
            urls: { streaming: 'wss://test.social' },
          },
        },
      }),
    );
    localStorage.setItem(
      'credentialApplications',
      JSON.stringify({
        'test.social': {
          client_id: 'mock-client-id',
          client_secret: 'mock-client-secret',
          vapid_key: 'mock-vapid-key',
        },
      }),
    );
  });

  await page.route('**/api/v2/instance', async (route) => {
    await route.fulfill({ json: MOCK_INSTANCE_RESPONSE });
  });
  await page.route('**/api/v1/instance', async (route) => {
    await route.fulfill({ json: MOCK_INSTANCE_RESPONSE });
  });
  await page.route('**/api/v1/preferences', async (route) => {
    await route.fulfill({ json: {} });
  });
  await page.route('**/api/v1/accounts/verify_credentials', async (route) => {
    await route.fulfill({ json: MOCK_ACCOUNT_INFO });
  });
  await page.route('**/api/v1/apps/verify_credentials', async (route) => {
    await route.fulfill({ json: { name: 'Test App', website: null } });
  });
}

/** @param {Page} page */
async function focusFirstStatus(page) {
  const status = page.locator('.status').first();
  await status.focus();
  await expect(status).toBeFocused();
}

// Returns the index of the focused `.timeline-item`, or -1 if none.
/** @param {Page} page */
async function getFocusedItemIndex(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.timeline-item'));
    const activeItem = document.activeElement?.closest?.('.timeline-item');
    return activeItem ? items.indexOf(activeItem) : -1;
  });
}

// Returns the index of the focused `.status-focus`, or -1 if none.
/** @param {Page} page */
async function getFocusedContextIndex(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.status-focus'));
    const active = document.activeElement?.closest?.('.status-focus');
    return active ? items.indexOf(active) : -1;
  });
}

/** @param {Page} page */
function getFocusedTimelineItem(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.timeline-item'));
    const active = document.activeElement?.closest?.(
      '.timeline-item, .timeline-item-alt',
    );
    if (!active) return null;
    return {
      index: items.indexOf(active),
      isCarouselItem: active.classList.contains('timeline-item-alt'),
    };
  });
}

const MOCK_MEDIA_ATTACHMENT = {
  id: 'media-1',
  type: 'image',
  url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
  preview_url:
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
  description: 'Test image',
  blurhash: null,
  meta: {},
};

// @param {number} id @param {number} [index]
function createMediaPost(id, index) {
  return {
    ...createMockPost(id, index),
    media_attachments: [MOCK_MEDIA_ATTACHMENT],
  };
}

// @param {number} id @param {number} [index]
function createCwPost(id, index) {
  return {
    ...createMockPost(id, index),
    spoiler_text: 'Content warning',
    sensitive: true,
  };
}

// @param {number} id @param {string} accountID
function createPostByAccount(id, accountID) {
  const post = createMockPost(id, id);
  return {
    ...post,
    account: {
      ...post.account,
      id: accountID,
      username: `user${accountID}`,
      acct: `user${accountID}`,
      display_name: `User ${accountID}`,
      url: `https://test.social/@user${accountID}`,
      uri: `https://test.social/users/user${accountID}`,
    },
  };
}

/** @param {Page} page */
async function focusInput(page) {
  await page.evaluate(() => {
    const existing = document.getElementById('__test-input__');
    if (existing) existing.remove();
    const input = document.createElement('input');
    input.id = '__test-input__';
    input.style.position = 'fixed';
    input.style.top = '0';
    input.style.left = '0';
    input.style.opacity = '0.01';
    input.style.zIndex = '99999';
    document.body.prepend(input);
    input.focus();
  });
  await expect(page.locator('#__test-input__')).toBeFocused();
}

/** @param {Page} page */
async function cleanupInput(page) {
  await page.evaluate(() => {
    document.getElementById('__test-input__')?.remove();
  });
}

/** @param {Page} page */
async function stubWindowOpen(page) {
  await page.addInitScript(() => {
    const w = /** @type {TestWindow} */ (window);
    w.__openCalls = [];
    window.open = (...args) => {
      w.__openCalls.push(args);
      return { __COMPOSE__: null };
    };
  });
}

/** @param {Page} page */
function overrideAlert(page) {
  return page.evaluate(() => {
    const w = /** @type {TestWindow} */ (window);
    w.__alertCalled = false;
    w.__alertCount = 0;
    w.alert = () => {
      w.__alertCalled = true;
      w.__alertCount = (w.__alertCount ?? 0) + 1;
    };
  });
}

/** @param {Page} page */
function wasAlertCalled(page) {
  return page.evaluate(() => /** @type {TestWindow} */ (window).__alertCalled);
}

/** @param {Page} page */
function getAlertCount(page) {
  return page.evaluate(() => /** @type {TestWindow} */ (window).__alertCount);
}

/** @param {Page} page */
function resetAlertCounter(page) {
  return page.evaluate(() => {
    const w = /** @type {TestWindow} */ (window);
    w.__alertCalled = false;
    w.__alertCount = 0;
  });
}

test.describe('Keyboard Shortcuts', () => {
  test.describe('Section 1: Status Interaction Shortcuts (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
      await focusFirstStatus(page);
      await overrideAlert(page);
    });

    test('1.1 Reply (r) fires on focused status', async ({ page }) => {
      await page.keyboard.press('r');
      await expect.poll(() => wasAlertCalled(page)).toBe(true);
    });

    test('1.2 Favourite (f) fires on focused status', async ({ page }) => {
      await page.keyboard.press('f');
      await expect.poll(() => wasAlertCalled(page)).toBe(true);
    });

    test('1.3 Favourite (l) fires on focused status', async ({ page }) => {
      await page.keyboard.press('l');
      await expect.poll(() => wasAlertCalled(page)).toBe(true);
    });

    test('1.4 Bookmark (d) fires on focused status', async ({ page }) => {
      await page.keyboard.press('d');
      await expect.poll(() => wasAlertCalled(page)).toBe(true);
    });

    test('1.5 Quote (q) fires on focused status', async ({ page }) => {
      await page.keyboard.press('q');
      await expect.poll(() => wasAlertCalled(page)).toBe(true);
    });

    test('1.6 Scoping: input focus blocks status shortcuts', async ({
      page,
    }) => {
      await focusInput(page);
      await page.keyboard.press('r');
      expect(await wasAlertCalled(page)).toBe(false);
      await cleanupInput(page);
    });

    test('1.7 Scoping: modifier key blocks status shortcuts', async ({
      page,
    }) => {
      await page.keyboard.press('Meta+r');
      expect(await wasAlertCalled(page)).toBe(false);
    });

    test('1.8 Focus scoping: reply fires only for focused status, not multiple', async ({
      page,
    }) => {
      expect(await getAlertCount(page)).toBe(0);
      await page.keyboard.press('r');
      await expect.poll(() => getAlertCount(page)).toBe(1);
    });

    test('1.9 Focus scoping: favourite fires only for newly focused status', async ({
      page,
    }) => {
      await page.keyboard.press('f');
      await expect.poll(() => getAlertCount(page)).toBe(1);
      await resetAlertCounter(page);
      const items = page.locator('.status');
      const count = await items.count();
      if (count < 2) return;
      await items.nth(1).focus();
      await expect(items.nth(1)).toBeFocused();
      await page.keyboard.press('f');
      await expect.poll(() => getAlertCount(page)).toBe(1);
    });
  });

  test.describe('Section 2: Compose Shortcuts (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    /** @param {Page} page */
    const showCompose = (page) =>
      page.evaluate(
        () => /** @type {TestWindow} */ (window).__STATES__?.showCompose,
      );

    test('2.1 Open compose (c) sets showCompose', async ({ page }) => {
      await page.keyboard.press('c');
      await expect.poll(() => showCompose(page)).toBeTruthy();
    });

    test('2.2 Scoping: input focus blocks compose', async ({ page }) => {
      await focusInput(page);
      await page.keyboard.press('c');
      expect(await showCompose(page)).toBeFalsy();
      await cleanupInput(page);
    });

    test('2.3 Scoping: modifier key blocks compose', async ({ page }) => {
      await page.keyboard.press('Meta+c');
      expect(await showCompose(page)).toBeFalsy();
    });
  });

  test.describe('Section 3: Number Shortcuts (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    test('3.1 Number 1 navigates to home', async ({ page }) => {
      await page.keyboard.press('1');
      await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/');
    });

    test('3.2 Scoping: modifier key blocks number shortcut', async ({
      page,
    }) => {
      const hashBefore = await page.evaluate(() => location.hash);
      await page.keyboard.press('Meta+1');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toBe(hashBefore);
    });
  });

  test.describe('Section 4: Help Shortcut (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    test('4.1 Open help with ?', async ({ page }) => {
      await page.keyboard.press('?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toBeVisible();
      await expect(page.locator('#search-command-container')).toHaveAttribute(
        'hidden',
        '',
      );
    });

    test('4.2 Close help with Escape', async ({ page }) => {
      await page.keyboard.press('?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).not.toBeVisible();
    });

    test('4.3 Scoping: modifier key blocks help', async ({ page }) => {
      await page.keyboard.press('Meta+?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toHaveCount(0);
    });
  });

  test.describe('Section 5: Search Overlay (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    test('5.1 Open search with / removes hidden attribute', async ({
      page,
    }) => {
      await page.keyboard.press('/');
      await expect(
        page.locator('#search-command-container'),
      ).not.toHaveAttribute('hidden', '');
    });

    test('5.2 Close search with Escape adds hidden attribute', async ({
      page,
    }) => {
      await page.keyboard.press('/');
      await expect(
        page.locator('#search-command-container'),
      ).not.toHaveAttribute('hidden', '');
      await page.keyboard.press('Escape');
      await expect(page.locator('#search-command-container')).toHaveAttribute(
        'hidden',
        '',
      );
    });
  });

  test.describe('Section 6: Cloak Mode (via _mock/home)', () => {
    const hasCloak = (page) =>
      page.evaluate(() => document.body.classList.contains('cloak'));

    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    test('6.1 Toggle cloak mode on', async ({ page }) => {
      await page.keyboard.press('Shift+Alt+k');
      await expect.poll(() => hasCloak(page)).toBe(true);
    });

    test('6.2 Toggle cloak mode off', async ({ page }) => {
      await page.keyboard.press('Shift+Alt+k');
      await expect.poll(() => hasCloak(page)).toBe(true);
      await page.keyboard.press('Shift+Alt+k');
      await expect.poll(() => hasCloak(page)).toBe(false);
    });

    test('6.3 Scoping: modifier key blocks cloak toggle', async ({ page }) => {
      await page.keyboard.press('Meta+Shift+Alt+k');
      await expect.poll(() => hasCloak(page)).toBe(false);
    });
  });

  test.describe('Section 7: Navigation Commands (g> sequences) — needs auth', () => {
    test.beforeEach(async ({ page }) => {
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.route('**/api/v1/notifications**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.route('**/api/v1/bookmarks**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.goto('/#/test.social');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
    });

    test('7.1 g then h navigates to home', async ({ page }) => {
      await page.keyboard.press('g');
      await page.keyboard.press('h');
      await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/');
    });

    test('7.2 g then n navigates to notifications', async ({ page }) => {
      await page.keyboard.press('g');
      await page.keyboard.press('n');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/notifications/);
    });

    test('7.3 g then s opens settings', async ({ page }) => {
      await page.keyboard.press('g');
      await page.keyboard.press('s');
      await expect
        .poll(() =>
          page.evaluate(
            () => /** @type {TestWindow} */ (window).__STATES__?.showSettings,
          ),
        )
        .toBe(true);
    });

    test('7.4 g then b navigates to bookmarks', async ({ page }) => {
      await page.keyboard.press('g');
      await page.keyboard.press('b');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/\/b$/);
    });

    test('7.5 g then p navigates to profile', async ({ page }) => {
      await page.keyboard.press('g');
      await page.keyboard.press('p');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/\/a\/1(\?|$)/);
    });
  });

  test.describe('Section 8: Timeline Navigation (j/k) — needs auth', () => {
    test.beforeEach(async ({ page }) => {
      await setupLoggedInEnv(page);
      const mockPosts = Array.from({ length: 5 }, (_, i) =>
        createMockPost(100 + i, i),
      );
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: mockPosts });
      });
      await page.goto('/#/test.social');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
      await expect(page.locator('.timeline-item')).toHaveCount(5);
    });

    test('8.1 j focuses next timeline item', async ({ page }) => {
      await focusFirstStatus(page);
      expect(await getFocusedItemIndex(page)).toBe(0);
      await page.keyboard.press('j');
      await expect.poll(() => getFocusedItemIndex(page)).toBe(1);
    });

    test('8.2 j then k navigates back to previous item', async ({ page }) => {
      const count = await page.locator('.timeline-item').count();
      expect(count).toBeGreaterThanOrEqual(2);
      await focusFirstStatus(page);
      await page.keyboard.press('j');
      await expect.poll(() => getFocusedItemIndex(page)).toBe(1);
      await page.keyboard.press('k');
      await expect.poll(() => getFocusedItemIndex(page)).toBe(0);
    });

    test('8.3 Scoping: input focus blocks j (default library behavior)', async ({
      page,
    }) => {
      await focusFirstStatus(page);
      await focusInput(page);
      await page.keyboard.press('j');
      const stillInInput = await page.evaluate(
        () => document.activeElement?.id === '__test-input__',
      );
      await cleanupInput(page);
      expect(stillInInput).toBe(true);
    });

    test('8.4 Scoping: modifier key blocks j navigation', async ({ page }) => {
      await focusFirstStatus(page);
      await page.keyboard.press('Meta+j');
      await expect.poll(() => getFocusedItemIndex(page)).toBe(0);
    });
  });

  test.describe('Section 9: Modal Escape (via _mock/home)', () => {
    test.beforeEach(async ({ page }) => {
      await setupMockHomeEnv(page);
    });

    test('9.1 Escape closes help modal', async ({ page }) => {
      await page.keyboard.press('?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).not.toBeVisible();
    });

    test('9.2 Scoping: modifier key does not close modal', async ({ page }) => {
      // CloseWatcher closes on Escape regardless of modifier keys, so this
      // hotkey-scoping test only applies without it.
      // Remove once CloseWatcher is widely supported.
      const hasCloseWatcher = await page.evaluate(
        () => !!(/** @type {TestWindow} */ (window).CloseWatcher),
      );
      test.skip(hasCloseWatcher, 'CloseWatcher handles modal close');

      await page.keyboard.press('?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toBeVisible();
      await page.keyboard.press('Meta+Escape');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toBeVisible();
    });
  });

  // WebKit supports CloseWatcher, which takes over Escape from the escRef hotkey.
  test.describe('Section 9b: Modal Escape without CloseWatcher (escRef hotkey path)', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        delete (/** @type {TestWindow} */ (window).CloseWatcher);
      });
      await setupMockHomeEnv(page);
    });

    test('9.3 Escape closes help modal via scoped hotkey', async ({ page }) => {
      expect(
        await page.evaluate(
          () => !!(/** @type {TestWindow} */ (window).CloseWatcher),
        ),
      ).toBe(false);
      await page.keyboard.press('?');
      const sheet = page.locator('#keyboard-shortcuts-help-container');
      await expect(sheet).toBeVisible();
      await expect(sheet).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(sheet).not.toBeVisible();
    });

    test('9.4 Escape does not close modal when focus is outside it', async ({
      page,
    }) => {
      await page.keyboard.press('?');
      const sheet = page.locator('#keyboard-shortcuts-help-container');
      await expect(sheet).toBeVisible();
      await expect(sheet).toBeFocused();
      // Blur so focus leaves the node bound to escRef.
      // activeElement is typed Element, which has no blur().
      await page.evaluate(() =>
        /** @type {HTMLElement?} */ (document.activeElement)?.blur(),
      );
      await page.keyboard.press('Escape');
      await expect(sheet).toBeVisible();
    });
  });

  test.describe('Section 10: Status Detail Page — needs auth', () => {
    test.beforeEach(async ({ page }) => {
      await setupLoggedInEnv(page);

      const contextDescendants = Array.from({ length: 3 }, (_, i) => ({
        ...createMockPost(124 + i, i + 1),
        descendant: true,
        in_reply_to_id: '123',
        in_reply_to_account_id: '1',
      }));

      await page.route('**/api/v1/statuses/123', async (route) => {
        await route.fulfill({
          json: {
            ...createMockPost(123, 0),
            content: '<p>Status detail test post</p>',
          },
        });
      });
      await page.route('**/api/v1/statuses/123/context', async (route) => {
        await route.fulfill({
          json: { ancestors: [], descendants: contextDescendants },
        });
      });

      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [] });
      });

      await page.goto('/#/test.social/s/123');
      await page.waitForSelector('article.status', { timeout: 15000 });
      await expect(page.locator('.status-focus')).toHaveCount(4);
    });

    test('10.1 Escape closes status detail', async ({ page }) => {
      await page.keyboard.press('Escape');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .not.toMatch(/\/s\/123/);
    });

    test('10.2 j focuses next context status', async ({ page }) => {
      expect(await getFocusedContextIndex(page)).toBe(-1);
      await page.keyboard.press('j');
      await expect.poll(() => getFocusedContextIndex(page)).toBe(0);
    });

    test('10.3 k returns to the previous context status', async ({ page }) => {
      await page.locator('.status-focus').first().press('j');
      await expect.poll(() => getFocusedContextIndex(page)).toBe(1);
      await page.keyboard.press('k');
      await expect.poll(() => getFocusedContextIndex(page)).toBe(0);
    });

    test('10.4 Backspace closes status detail', async ({ page }) => {
      await page.keyboard.press('Backspace');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .not.toMatch(/\/s\/123/);
    });
  });

  test.describe('Section 10b: Status detail extras — needs auth', () => {
    const nestedReplies = Array.from({ length: 9 }, (_, i) => ({
      ...createPostByAccount(125 + i, '2'),
      in_reply_to_id: '124',
      in_reply_to_account_id: '1',
      content: `<p>${'Long nested reply. '.repeat(12)} ${i}</p>`,
      created_at: new Date(Date.now() - (9 - i) * 60000).toISOString(),
    }));
    const descendants = [
      {
        ...createMockPost(124, 1),
        descendant: true,
        in_reply_to_id: '123',
        in_reply_to_account_id: '1',
        created_at: new Date(Date.now() - 600000).toISOString(),
      },
      ...nestedReplies,
    ];
    const hero = {
      ...createMediaPost(123, 0),
      content: '<p>Status detail extras</p>',
    };

    test.beforeEach(async ({ page }) => {
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/statuses/123', async (route) => {
        await route.fulfill({ json: hero });
      });
      await page.route('**/api/v1/statuses/123/context', async (route) => {
        await route.fulfill({ json: { ancestors: [], descendants } });
      });
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.goto('/#/test.social/s/123');
      await page.waitForSelector('article.status', { timeout: 15000 });
      await expect(page.locator('.status-focus')).toHaveCount(11);
    });

    test('10b.1 x toggles the collapsed thread', async ({ page }) => {
      const isOpen = () =>
        page.evaluate(() => {
          const status = document.querySelectorAll('.status-focus')[1];
          const details = status?.nextElementSibling;
          if (details?.tagName.toLowerCase() !== 'details') return null;
          return details.open;
        });
      expect(await isOpen()).toBe(false);
      const status = page.locator('.status-focus').nth(1);
      await status.press('x');
      await expect.poll(isOpen).toBe(true);
      await page.keyboard.press('x');
      await expect.poll(isOpen).toBe(false);
    });

    test('10b.2 o opens media, Escape closes it', async ({ page }) => {
      await page.locator('.status-focus').first().press('o');
      await expect(page.locator('.media-modal-container')).toBeVisible({
        timeout: 15000,
      });
      await page.keyboard.press('Escape');
      await expect(page.locator('.media-modal-container')).toHaveCount(0, {
        timeout: 15000,
      });
    });
  });

  test.describe('Section 11: Timeline extras — needs auth', () => {
    /**
     * @param {Page} page
     * @param {Array<object>} posts
     */
    async function setupHomeWithPosts(page, posts) {
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: posts });
      });
      await page.goto('/#/test.social');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
      await page.waitForSelector('.timeline-item', { timeout: 20000 });
    }

    function createBoostPosts() {
      const createdAt = (i) => new Date(Date.now() - i * 60000).toISOString();
      return Array.from({ length: 12 }, (_, i) => {
        if (i >= 4 && i <= 7) {
          return {
            ...createMockPost(200 + i, i),
            created_at: createdAt(i),
            reblog: {
              ...createMockPost(300 + i, i),
              created_at: createdAt(i),
            },
          };
        }
        return {
          ...createMockPost(200 + i, i),
          created_at: createdAt(i),
        };
      });
    }

    test('11.1 Shift+j skips carousel items', async ({ page }) => {
      await setupHomeWithPosts(page, createBoostPosts());
      await expect(page.locator('.timeline-item-alt')).toHaveCount(4);
      await page.locator('.timeline-item').nth(3).press('Shift+j');
      await expect
        .poll(() => getFocusedTimelineItem(page))
        .toEqual({ index: 4, isCarouselItem: false });
    });

    test('11.2 Shift+k skips carousel items', async ({ page }) => {
      await setupHomeWithPosts(page, createBoostPosts());
      await expect(page.locator('.timeline-item-alt')).toHaveCount(4);
      await page.locator('.timeline-item').nth(4).press('Shift+k');
      await expect
        .poll(() => getFocusedTimelineItem(page))
        .toEqual({ index: 3, isCarouselItem: false });
    });

    test('11.3 x expands a content warning', async ({ page }) => {
      await setupHomeWithPosts(page, [createCwPost(100), createCwPost(101, 1)]);
      await expect(page.locator('.timeline-item')).toHaveCount(2);
      await page.locator('.timeline-item').first().press('x');
      await expect(page.locator('.timeline-item .show-spoiler')).toBeVisible({
        timeout: 5000,
      });
    });

    test('11.4 . scrolls the timeline to the top', async ({ page }) => {
      const posts = Array.from({ length: 12 }, (_, i) =>
        createMockPost(100 + i, i),
      );
      await setupHomeWithPosts(page, posts);
      await expect(page.locator('.timeline-item')).toHaveCount(12);
      await page.evaluate(() => {
        document.getElementById('home-page').scrollTop = 10000;
      });
      const scrollTop = () =>
        page.evaluate(() => document.getElementById('home-page')?.scrollTop);
      await expect.poll(scrollTop).toBeGreaterThan(0);
      await page.keyboard.press('.');
      await expect.poll(scrollTop).toBe(0);
    });

    test('11.5 Enter opens the focused post detail', async ({ page }) => {
      await setupHomeWithPosts(page, [
        createMockPost(100),
        createMockPost(101, 1),
      ]);
      await page.route('**/api/v1/statuses/100', async (route) => {
        await route.fulfill({ json: createMockPost(100) });
      });
      await page.route('**/api/v1/statuses/100/context', async (route) => {
        await route.fulfill({ json: { ancestors: [], descendants: [] } });
      });
      await page.locator('.timeline-item').first().press('Enter');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/\/s\/100/);
    });

    test('11.6 o opens media of the focused post', async ({ page }) => {
      await setupHomeWithPosts(page, [
        createMediaPost(100),
        createMockPost(101, 1),
      ]);
      await page.route('**/api/v1/statuses/100', async (route) => {
        await route.fulfill({ json: createMediaPost(100) });
      });
      await page.route('**/api/v1/statuses/100/context', async (route) => {
        await route.fulfill({ json: { ancestors: [], descendants: [] } });
      });
      await page.locator('.timeline-item').first().press('o');
      await expect(page.locator('.media-modal-container')).toBeVisible({
        timeout: 15000,
      });
    });
  });

  test.describe('Section 12: Status shortcut extras — needs auth', () => {
    async function setupPost(page) {
      await stubWindowOpen(page);
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [createMockPost(100)] });
      });
      await page.goto('/#/test.social');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
      await expect(page.locator('.timeline-item')).toHaveCount(1);
    }

    test('12.1 Shift+r opens reply in a new window', async ({ page }) => {
      await setupPost(page);
      await page.locator('.timeline-item').first().press('Shift+r');
      await expect
        .poll(() =>
          page.evaluate(
            () => /** @type {TestWindow} */ (window).__openCalls?.length,
          ),
        )
        .toBe(1);
      const url = await page.evaluate(
        () => /** @type {TestWindow} */ (window).__openCalls?.[0]?.[0],
      );
      expect(String(url)).toMatch(/\/compose\//);
    });

    test('12.2 Shift+b boosts the focused post', async ({ page }) => {
      let boosted = false;
      await setupPost(page);
      await page.route('**/api/v1/statuses/100/reblog**', async (route) => {
        boosted = route.request().method() === 'POST';
        await route.fulfill({
          json: { ...createMockPost(100), reblogged: true },
        });
      });
      await page.locator('.timeline-item').first().press('Shift+b');
      await expect.poll(() => boosted).toBe(true);
    });
  });

  test.describe('Section 13: Compose shortcut extras — needs auth', () => {
    /** @param {Page} page */
    async function openCompose(page) {
      await page.keyboard.press('c');
      await page.waitForSelector('#compose-container', { timeout: 15000 });
    }

    test.beforeEach(async ({ page }) => {
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.route('**/api/v1/custom_emojis', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.goto('/#/test.social');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
    });

    test('13.1 Shift+c opens compose in a new window', async ({ page }) => {
      await stubWindowOpen(page);
      // Init scripts run before navigation, so reload to apply this one.
      await page.reload();
      await page.waitForSelector('#compose-button', { timeout: 20000 });
      await page.keyboard.press('Shift+c');
      await expect
        .poll(() =>
          page.evaluate(
            () => /** @type {TestWindow} */ (window).__openCalls?.length,
          ),
        )
        .toBe(1);
      await expect(page.locator('#compose-container')).toHaveCount(0);
    });

    test('13.2 Control+Enter sends the post', async ({ page }) => {
      let postedStatus;
      await page.route('**/api/v1/statuses**', async (route) => {
        if (route.request().method() === 'POST') {
          postedStatus = JSON.parse(route.request().postData() || '{}');
          await route.fulfill({ json: createMockPost(999) });
        } else {
          await route.fulfill({ json: {} });
        }
      });
      await openCompose(page);
      await page.locator('#compose-container textarea').fill('Shortcut post');
      await page.keyboard.press('Control+Enter');
      await expect.poll(() => postedStatus?.status).toBe('Shortcut post');
      await expect(page.locator('#compose-container')).toHaveCount(0, {
        timeout: 15000,
      });
    });

    test('13.3 Escape closes the composer', async ({ page }) => {
      await openCompose(page);
      await page.keyboard.press('Escape');
      await expect(page.locator('#compose-container')).toHaveCount(0, {
        timeout: 15000,
      });
    });

    test('13.4 mention picker supports Down, Up and Enter', async ({
      page,
    }) => {
      await page.route('**/api/v1/accounts/search**', async (route) => {
        await route.fulfill({
          json: [
            { ...MOCK_ACCOUNT_INFO, id: '1', username: 'alice', acct: 'alice' },
            { ...MOCK_ACCOUNT_INFO, id: '2', username: 'bob', acct: 'bob' },
          ],
        });
      });
      await page.route('**/api/v1/accounts/relationships**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await openCompose(page);
      const textarea = page.locator('#compose-container textarea');
      await textarea.focus();
      await expect(textarea).toBeFocused();
      await page.keyboard.type('@ali', { delay: 50 });
      const moreOption = page.locator('.text-expander-menu li[data-more]');
      await expect(moreOption).toBeVisible({ timeout: 15000 });
      await moreOption.click();
      await expect(page.locator('#mention-sheet')).toBeVisible({
        timeout: 15000,
      });
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(page.locator('#mention-sheet')).toHaveCount(0, {
        timeout: 15000,
      });
      await expect(textarea).toHaveValue(/@alice/);
    });
  });

  test.describe('Section 14: Notifications shortcuts — needs auth', () => {
    function createNotification(id, statusID) {
      return {
        id: String(id),
        type: 'mention',
        created_at: new Date().toISOString(),
        account: createMockPost(statusID).account,
        status: createMockPost(statusID),
      };
    }

    /** @param {Page} page */
    async function setupNotifications(page) {
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/notifications**', async (route) => {
        await route.fulfill({
          json: [
            createNotification(1, 100),
            createNotification(2, 101),
            createNotification(3, 102),
          ],
        });
      });
      await page.goto('/#/notifications');
      await page.waitForSelector('.notification', { timeout: 20000 });
    }

    test('14.1 j and k move between notifications', async ({ page }) => {
      await setupNotifications(page);
      await page.locator('.notification').first().press('j');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.notification'),
            );
            return items.indexOf(
              document.activeElement?.closest?.('.notification'),
            );
          }),
        )
        .toBe(1);
      await page.keyboard.press('k');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.notification'),
            );
            return items.indexOf(
              document.activeElement?.closest?.('.notification'),
            );
          }),
        )
        .toBe(0);
    });

    test('14.2 Enter opens the notification post', async ({ page }) => {
      await setupNotifications(page);
      await page.route('**/api/v1/statuses/100', async (route) => {
        await route.fulfill({ json: createMockPost(100) });
      });
      await page.route('**/api/v1/statuses/100/context', async (route) => {
        await route.fulfill({ json: { ancestors: [], descendants: [] } });
      });
      await page.locator('.notification').first().press('Enter');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/\/s\/100/);
    });

    test('14.3 o opens the notification post', async ({ page }) => {
      await setupNotifications(page);
      await page.route('**/api/v1/statuses/100', async (route) => {
        await route.fulfill({ json: createMockPost(100) });
      });
      await page.route('**/api/v1/statuses/100/context', async (route) => {
        await route.fulfill({ json: { ancestors: [], descendants: [] } });
      });
      await page.locator('.notification').first().press('o');
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toMatch(/\/s\/100/);
    });

    test('14.4 . reloads notifications', async ({ page }) => {
      let requests = 0;
      await page.route('**/api/v1/notifications**', async (route) => {
        requests++;
        await route.fulfill({
          json: [
            createNotification(1, 100),
            createNotification(2, 101),
            createNotification(3, 102),
          ],
        });
      });
      await setupLoggedInEnv(page);
      await page.goto('/#/notifications');
      await page.waitForSelector('.notification', { timeout: 20000 });
      const before = requests;
      await page.keyboard.press('.');
      await expect.poll(() => requests).toBeGreaterThan(before);
    });
  });

  test.describe('Section 15: Search page shortcuts — needs auth', () => {
    /** @param {Page} page */
    async function setupSearch(page) {
      await setupLoggedInEnv(page);
      await page.route('**/api/v2/search**', async (route) => {
        await route.fulfill({
          json: {
            statuses: [createMockPost(100), createMockPost(101, 1)],
            accounts: [],
            hashtags: [],
            collections: [],
          },
        });
      });
      await page.goto('/#/test.social/search?q=test&type=statuses');
      await page.waitForSelector('.timeline > li > .status-link', {
        timeout: 20000,
      });
      await expect(page.locator('.timeline > li > .status-link')).toHaveCount(
        2,
      );
    }

    test('15.1 / focuses the search field', async ({ page }) => {
      await setupSearch(page);
      await page.keyboard.press('/');
      await expect
        .poll(() =>
          page.evaluate(() => document.activeElement?.getAttribute('name')),
        )
        .toBe('q');
    });

    test('15.2 j and k move between search results', async ({ page }) => {
      await setupSearch(page);
      await page.locator('.timeline > li > .status-link').first().press('j');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.timeline > li > .status-link'),
            );
            return items.indexOf(document.activeElement);
          }),
        )
        .toBe(1);
      await page.keyboard.press('k');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.timeline > li > .status-link'),
            );
            return items.indexOf(document.activeElement);
          }),
        )
        .toBe(0);
    });
  });

  test.describe('Section 16: Year in Posts shortcut — needs auth', () => {
    test('16.1 / focuses the search field', async ({ page }) => {
      await setupLoggedInEnv(page);
      await page.goto('/#/yip?year=2024');
      await page.waitForSelector('#compose-button', { timeout: 20000 });
      const pageEl = page.locator('#year-in-posts-page');
      await expect(pageEl).toBeVisible({ timeout: 20000 });
      await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
      await pageEl.focus();
      await expect(pageEl).toBeFocused();
      await page.keyboard.press('/');
      const input = page.locator('.search-field input');
      await expect(input).toBeVisible({ timeout: 5000 });
      await expect(input).toBeFocused();
      await expect(page.locator('#search-command-container')).toHaveAttribute(
        'hidden',
        '',
      );
    });
  });

  test.describe('Section 17: Catch-up shortcuts — needs auth', () => {
    function createCatchupPosts() {
      return Array.from({ length: 12 }, (_, i) => {
        const accountID = i % 2 === 0 ? '1' : '2';
        return {
          ...createPostByAccount(100 + i, accountID),
          content: `<p>${'Catch-up post content. '.repeat(8)} ${i}</p>`,
          created_at: new Date(Date.now() - i * 60000).toISOString(),
        };
      });
    }

    /** @param {Page} page */
    async function setupCatchup(page) {
      await page.setViewportSize({ width: 390, height: 500 });
      await setupLoggedInEnv(page);
      const posts = createCatchupPosts();
      await page.route('**/api/v1/timelines/home**', async (route) => {
        const hasMaxID = /[?&]max_id=/.test(route.request().url());
        await route.fulfill({ json: hasMaxID ? [] : posts });
      });
      await page.goto('/#/catchup');
      await page.waitForSelector('#catchup-page', { timeout: 20000 });
    }

    /** @param {Page} page */
    async function generateCatchup(page) {
      await page.getByRole('button', { name: 'Catch up', exact: true }).click();
      await expect(page.locator('.catchup-list > li > a').first()).toBeVisible({
        timeout: 30000,
      });
    }

    test('17.1 j and k move between catch-up posts', async ({ page }) => {
      await setupCatchup(page);
      await generateCatchup(page);
      await page.locator('.catchup-list > li > a').first().press('j');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.catchup-list > li > a'),
            );
            return items.indexOf(document.activeElement);
          }),
        )
        .toBe(1);
      await page.keyboard.press('k');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const items = Array.from(
              document.querySelectorAll('.catchup-list > li > a'),
            );
            return items.indexOf(document.activeElement);
          }),
        )
        .toBe(0);
    });

    test('17.2 l and h select authors, Escape clears', async ({ page }) => {
      await setupCatchup(page);
      await generateCatchup(page);
      const authors = page.locator(
        '.authors-filters input[name="filter-author"]',
      );
      await expect(authors).toHaveCount(2);
      await page.keyboard.press('l');
      await expect(authors.nth(0)).toBeChecked();
      await page.keyboard.press('l');
      await expect(authors.nth(1)).toBeChecked();
      await page.keyboard.press('h');
      await expect(authors.nth(0)).toBeChecked();
      await page.keyboard.press('Escape');
      await expect(
        page.locator('.authors-filters input[name="filter-author"]:checked'),
      ).toHaveCount(0);
    });

    test('17.3 . scrolls catch-up to the top', async ({ page }) => {
      await setupCatchup(page);
      await generateCatchup(page);
      await page.evaluate(() => {
        const el = document.getElementById('catchup-page');
        el.scrollTop = el.scrollHeight;
      });
      await page.keyboard.press('.');
      await expect
        .poll(() =>
          page.evaluate(
            () => document.getElementById('catchup-page')?.scrollTop,
          ),
        )
        .toBe(0);
    });

    test('17.4 ? does not open help on catch-up', async ({ page }) => {
      await setupCatchup(page);
      const pageEl = page.locator('#catchup-page');
      await pageEl.focus();
      await expect(pageEl).toBeFocused();
      await page.keyboard.press('?');
      await expect(
        page.locator('#keyboard-shortcuts-help-container'),
      ).toHaveCount(0);
    });
  });

  test.describe('Section 18: Column shortcuts — needs auth', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        const ns = '1@test.social';
        localStorage.setItem(
          'shortcuts',
          JSON.stringify({
            [ns]: [{ type: 'following' }, { type: 'bookmarks' }],
          }),
        );
        localStorage.setItem(
          'settings-shortcutsViewMode',
          JSON.stringify({ [ns]: 'multi-column' }),
        );
      });
      await setupLoggedInEnv(page);
      await page.route('**/api/v1/timelines/home**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.route('**/api/v1/bookmarks**', async (route) => {
        await route.fulfill({ json: [] });
      });
      await page.goto('/#/test.social');
      await expect(page.locator('#columns')).toBeVisible({ timeout: 20000 });
      await expect(page.locator('#columns > *')).toHaveCount(2);
    });

    function focusedColumnIndex(page) {
      return page.evaluate(() => {
        const columns = Array.from(document.querySelectorAll('#columns > *'));
        const active = document.activeElement?.closest?.('#columns > *');
        return active ? columns.indexOf(active) : -1;
      });
    }

    test('18.1 1 and 2 focus columns', async ({ page }) => {
      await page.keyboard.press('2');
      await expect.poll(() => focusedColumnIndex(page)).toBe(1);
      await page.keyboard.press('1');
      await expect.poll(() => focusedColumnIndex(page)).toBe(0);
    });

    test('18.2 ] and [ move between columns', async ({ page }) => {
      await page.keyboard.press(']');
      await expect.poll(() => focusedColumnIndex(page)).toBe(1);
      await page.keyboard.press('[');
      await expect.poll(() => focusedColumnIndex(page)).toBe(0);
    });
  });
});
