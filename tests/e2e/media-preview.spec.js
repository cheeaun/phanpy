// @ts-check
import {
  createStatus,
  expect,
  MOCK_ACCOUNT,
  openStatus,
  setupApp,
  test,
} from './fixtures.js';

/** @typedef {import('@playwright/test').Page} Page */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const IMAGE_URL = 'https://test.social/image.png';
const VIDEO_URL = 'https://test.social/video.mp4';
const PREVIEW_URL = 'https://test.social/preview.png';

/**
 * Serve the media files and collect requests made for a missing URL.
 * @param {Page} page
 */
async function mockMedia(page) {
  /** @type {string[]} */
  const badRequests = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/(undefined|null)$/.test(pathname)) badRequests.push(pathname);
  });
  await page.route('https://test.social/*.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: PNG }),
  );
  await page.route('https://test.social/*.mp4', (route) => route.abort());
  return badRequests;
}

/**
 * Open a post with one attachment, then its media viewer.
 * @param {Page} page
 * @param {object} attachment
 */
async function openPostMedia(page, attachment) {
  const status = {
    ...createStatus({ id: '200' }),
    media_attachments: [
      {
        id: '9',
        description: 'Example',
        meta: { original: { width: 600, height: 400, duration: 5 } },
        blurhash: null,
        ...attachment,
      },
    ],
  };
  await setupApp(page, {
    'v1/statuses/200': status,
    'v1/statuses/200/context': { ancestors: [], descendants: [] },
  });
  await openStatus(page, '200');
  await expect(page.locator('.status .media')).toBeVisible();
  await page.evaluate(() => {
    location.hash = '#/test.social/s/200?media=1';
  });
}

/**
 * The full image becomes the background once it has loaded.
 * @param {Page} page
 * @param {string} url
 */
async function expectImageLoaded(page, url) {
  await expect(page.locator('.carousel .media-image')).toHaveCSS(
    'background-image',
    `url("${url}")`,
  );
}

test('opens a profile image without requesting a missing preview', async ({
  page,
}) => {
  const badRequests = await mockMedia(page);
  await setupApp(page, {
    'v1/accounts/1': MOCK_ACCOUNT,
    'v1/accounts/lookup': MOCK_ACCOUNT,
    'v1/accounts/1/statuses': [],
  });
  await page.evaluate(() => {
    location.hash = '#/test.social/a/1';
  });
  await page.locator('.account-block').first().click();
  await page.getByRole('menuitem', { name: 'View profile image' }).click();

  await expectImageLoaded(page, MOCK_ACCOUNT.avatar);
  expect(badRequests).toEqual([]);
});

test('opens a post image without requesting a missing preview', async ({
  page,
}) => {
  const badRequests = await mockMedia(page);
  await openPostMedia(page, {
    type: 'image',
    url: IMAGE_URL,
    preview_url: null,
  });

  await expectImageLoaded(page, IMAGE_URL);
  expect(badRequests).toEqual([]);
});

test('shows the image preview until the full image loads', async ({ page }) => {
  await mockMedia(page);
  /** @type {() => void} */
  let loadImage = () => {};
  const imageReady = new Promise((resolve) => {
    loadImage = () => resolve(undefined);
  });
  await page.route(IMAGE_URL, async (route) => {
    await imageReady;
    await route.fulfill({ contentType: 'image/png', body: PNG });
  });
  await openPostMedia(page, {
    type: 'image',
    url: IMAGE_URL,
    preview_url: PREVIEW_URL,
  });

  await expectImageLoaded(page, PREVIEW_URL);
  loadImage();
  await expectImageLoaded(page, IMAGE_URL);
});

for (const type of ['video', 'gifv']) {
  test(`opens a ${type} without requesting a missing poster`, async ({
    page,
  }) => {
    const badRequests = await mockMedia(page);
    await openPostMedia(page, { type, url: VIDEO_URL, preview_url: null });

    const video = page.locator('.carousel video');
    await expect(video).toHaveAttribute('src', VIDEO_URL);
    await expect(video).not.toHaveAttribute('poster');
    expect(badRequests).toEqual([]);
  });

  test(`keeps the poster of a ${type} with a preview`, async ({ page }) => {
    await mockMedia(page);
    await openPostMedia(page, {
      type,
      url: VIDEO_URL,
      preview_url: PREVIEW_URL,
    });

    await expect(page.locator('.carousel video')).toHaveAttribute(
      'poster',
      PREVIEW_URL,
    );
  });
}
