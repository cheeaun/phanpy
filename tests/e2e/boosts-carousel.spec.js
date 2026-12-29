// @ts-check
import {
  createStatus,
  expect,
  MOCK_ACCOUNT,
  setupApp,
  test,
} from './fixtures.js';

test('a hidden original post leaves no boost card', async ({ page }) => {
  const boosts = Array.from({ length: 12 }, (_, i) => ({
    ...createStatus({ id: String(200 - i) }),
    reblog: createStatus({
      id: String(100 - i),
      account: { ...MOCK_ACCOUNT, id: '2' },
    }),
  }));
  boosts[1].reblog.filtered = [
    { filter: { context: ['home'], filter_action: 'hide' } },
  ];
  await setupApp(page, { 'v1/timelines/home': boosts });

  const carousel = page.locator('.boosts-carousel');
  await expect(carousel.locator(':scope > ul > li')).toHaveCount(11);
  await expect(carousel).not.toContainText('Post 99');
  await expect(carousel.locator('h3')).toContainText('11 Boosts');
});

test('boost carousel arrows keep advancing across snap points', async ({
  page,
}) => {
  const boosts = Array.from({ length: 12 }, (_, i) => ({
    ...createStatus({ id: String(200 - i) }),
    reblog: createStatus({ id: String(100 - i) }),
  }));
  await setupApp(page, { 'v1/timelines/home': boosts });

  const carousel = page.locator('.boosts-carousel');
  const items = carousel.locator(':scope > ul > li');
  const arrows = carousel.locator('.status-carousel-actions button');
  // Check each step in both directions, including the third click at fractional zoom.
  let current = 0;
  for (const index of [1, 2, 3, 2, 1, 0]) {
    await (index > current ? arrows.last() : arrows.first()).click();
    current = index;
    await expect(items.nth(index)).toBeInViewport({ ratio: 0.95 });
  }
});
