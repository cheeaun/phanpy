// @ts-check
import {
  createStatus,
  expect,
  MOCK_ACCOUNT,
  setupApp,
  test,
} from './fixtures.js';

/** @typedef {import('@playwright/test').Page} Page */

/**
 * Serve a timeline of two pages, which fail while `failPage1`/`failPage2` is true.
 * @param {Page} page
 * @param {string} endpoint
 * @param {string} path
 * @param {(status: object) => object} [wrap]
 */
async function openTimeline(page, endpoint, path, wrap = (status) => status) {
  const server = {
    failPage1: false,
    failPage2: true,
    page2Requests: /** @type {string[]} */ ([]),
  };
  await setupApp(
    page,
    {
      'v1/accounts/1': MOCK_ACCOUNT,
      [endpoint]: async (
        /** @type {import('@playwright/test').Route} */ route,
      ) => {
        const url = new URL(route.request().url());
        const headers = {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'Link',
        };
        // Checks for new posts, and pinned posts
        if (
          url.searchParams.has('since_id') ||
          url.searchParams.has('pinned')
        ) {
          await route.fulfill({ headers, json: [] });
        } else if (url.searchParams.get('max_id') === '900') {
          server.page2Requests.push(url.search);
          if (server.failPage2) {
            await route.fulfill({ status: 404, headers, json: {} });
          } else {
            await route.fulfill({
              headers,
              json: [
                wrap(createStatus({ id: '101', content: '<p>Older post</p>' })),
              ],
            });
          }
        } else if (server.failPage1) {
          await route.fulfill({ status: 404, headers, json: {} });
        } else {
          // Not a post ID, some timelines have their own cursor
          url.searchParams.set('max_id', '900');
          await route.fulfill({
            headers: { ...headers, link: `<${url}>; rel="next"` },
            json: [
              wrap(createStatus({ id: '102', content: '<p>Newer post</p>' })),
            ],
          });
        }
      },
    },
    path,
  );
  return server;
}

for (const { name, endpoint, path, wrap } of [
  { name: 'home', endpoint: 'v1/timelines/home', path: '/' },
  { name: 'list', endpoint: 'v1/timelines/list/1', path: '/l/1' },
  { name: 'local', endpoint: 'v1/timelines/public', path: '/test.social/p/l' },
  {
    name: 'account',
    endpoint: 'v1/accounts/1/statuses',
    path: '/test.social/a/1',
  },
  { name: 'bookmarks', endpoint: 'v1/bookmarks', path: '/b' },
  { name: 'likes', endpoint: 'v1/favourites', path: '/f' },
  {
    name: 'trending',
    endpoint: 'v1/trends/statuses',
    path: '/test.social/trending',
  },
  {
    name: 'mentions',
    endpoint: 'v1/notifications',
    path: '/mentions',
    wrap: (/** @type {any} */ status) => ({
      id: status.id,
      type: 'mention',
      created_at: status.created_at,
      account: status.account,
      status,
    }),
  },
  {
    name: 'private mentions',
    endpoint: 'v1/conversations',
    path: '/mentions?type=private',
    wrap: (/** @type {any} */ status) => ({
      id: status.id,
      unread: false,
      accounts: [MOCK_ACCOUNT],
      last_status: status,
    }),
  },
]) {
  test(`"Try again" loads the page that failed in the ${name} timeline`, async ({
    page,
  }) => {
    const server = await openTimeline(page, endpoint, path, wrap);
    const tryAgain = page.getByRole('button', { name: 'Try again' });

    await expect(page.getByText('Newer post')).toBeVisible();
    await expect(tryAgain).toBeVisible();

    server.failPage2 = false;
    await tryAgain.click();
    await expect(page.getByText('Older post')).toBeVisible();
    await expect(page.getByText('Newer post')).toHaveCount(1);
    expect(new Set(server.page2Requests).size).toBe(1);
  });
}

test('"Try again" can be used again when the page fails twice', async ({
  page,
}) => {
  const server = await openTimeline(page, 'v1/timelines/list/1', '/l/1');
  const tryAgain = page.getByRole('button', { name: 'Try again' });

  await expect(tryAgain).toBeVisible();
  await tryAgain.click();
  await expect.poll(() => server.page2Requests.length).toBe(2);
  await expect(tryAgain).toBeVisible();

  server.failPage2 = false;
  await tryAgain.click();
  await expect(page.getByText('Older post')).toBeVisible();
  await expect(page.getByText('Newer post')).toHaveCount(1);
});

test('"Try again" does not repeat posts when a refresh failed', async ({
  page,
}) => {
  const server = await openTimeline(page, 'v1/timelines/list/1', '/l/1');
  const tryAgain = page.getByRole('button', { name: 'Try again' });

  await expect(tryAgain).toBeVisible();
  server.failPage2 = false;
  await tryAgain.click();
  await expect(page.getByText('The end.')).toBeVisible();

  server.failPage1 = true;
  await page.locator('#list-page header').first().dblclick();
  await expect(tryAgain).toBeVisible();
  await expect(page.getByText('Newer post')).toHaveCount(1);

  server.failPage1 = false;
  await tryAgain.click();
  await expect(page.getByText('The end.')).toBeVisible();
  await expect(page.getByText('Newer post')).toHaveCount(1);
  await expect(page.getByText('Older post')).toHaveCount(1);
});

test('"Try again" does not add private mentions to all mentions', async ({
  page,
}) => {
  let failing = true;
  await setupApp(
    page,
    {
      'v1/notifications': [
        {
          id: '1',
          type: 'mention',
          created_at: '2024-01-01T00:00:00.000Z',
          account: MOCK_ACCOUNT,
          status: createStatus({ id: '102', content: '<p>Public mention</p>' }),
        },
      ],
      'v1/conversations': (
        /** @type {import('@playwright/test').Route} */ route,
      ) =>
        failing
          ? route.fulfill({ status: 404, json: {} })
          : route.fulfill({
              json: [
                {
                  id: '1',
                  unread: false,
                  accounts: [MOCK_ACCOUNT],
                  last_status: createStatus({
                    id: '101',
                    content: '<p>Private mention</p>',
                  }),
                },
              ],
            }),
    },
    '/mentions',
  );
  await expect(page.getByText('Public mention')).toBeVisible();

  await page.getByRole('link', { name: 'Private', exact: true }).click();
  const tryAgain = page.getByRole('button', { name: 'Try again' });
  await expect(tryAgain).toBeVisible();

  failing = false;
  await tryAgain.click();
  await expect(
    page.getByText('Private mention', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Public mention')).toHaveCount(0);
});
