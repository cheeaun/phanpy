// @ts-check
import { createStatus, expect, setupApp, test } from './fixtures.js';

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
