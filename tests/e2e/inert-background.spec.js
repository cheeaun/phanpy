// @ts-check
import { createStatus, expect, openStatus, setupApp, test } from './fixtures';

test('makes the home page inert while other deck pages are open', async ({
  page,
}) => {
  await setupApp(page, { 'v1/notifications': [], 'v1/bookmarks': [] });
  const homePage = page.locator('#home-page');
  await expect(homePage).not.toHaveAttribute('inert', '');

  for (const [path, selector] of [
    ['/notifications', '#notifications-page'],
    ['/b', '#bookmarks-page'],
  ]) {
    await page.evaluate((path) => {
      location.hash = path;
    }, path);
    await page.waitForSelector(selector);
    await expect(homePage).toHaveAttribute('inert', '');
  }

  await page.evaluate(() => {
    location.hash = '/';
  });
  await expect(homePage).not.toHaveAttribute('inert', '');
});

test('keeps the home page inert when a status closes over notifications', async ({
  page,
}) => {
  await setupApp(page, {
    'v1/notifications': [],
    'v1/statuses/1': createStatus({ id: '1' }),
    'v1/statuses/1/context': { ancestors: [], descendants: [] },
  });
  const homePage = page.locator('#home-page');
  await page.evaluate(() => {
    location.hash = '/notifications';
  });
  await page.waitForSelector('#notifications-page');
  await expect(homePage).toHaveAttribute('inert', '');

  await page.evaluate(() => {
    /** @type {any} */ (window).__STATES__.prevLocation = {
      pathname: '/notifications',
      search: '',
    };
  });
  await openStatus(page, '1');
  await page.waitForSelector('.deck-backdrop');
  await expect(homePage).toHaveAttribute('inert', '');

  await page.evaluate(() => {
    location.hash = '/notifications';
  });
  await expect(page.locator('.deck-backdrop')).toHaveCount(0);
  await expect(homePage).toHaveAttribute('inert', '');
});
