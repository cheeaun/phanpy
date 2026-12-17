// @ts-check
import {
  createStatus,
  expect,
  openStatus,
  setupApp,
  test,
} from './fixtures.js';

const HERO_ID = '100';

test('inline code in a list item is styled like inline code in a paragraph, a code block is not', async ({
  page,
}) => {
  await setupApp(page, {
    [`v1/statuses/${HERO_ID}`]: createStatus({
      id: HERO_ID,
      content:
        '<p>Not <code>list</code></p>' +
        '<ol><li>Fixed in <code>&lt;popular_product&gt;</code></li></ol>' +
        '<ul><li>Also <code>bullets</code></li></ul>' +
        '<ul><li><pre><code>block</code></pre></li></ul>',
    }),
    [`v1/statuses/${HERO_ID}/context`]: { ancestors: [], descendants: [] },
  });
  await openStatus(page, HERO_ID);
  const content = page.locator('.status-deck .hero .content');
  await expect(content).toBeVisible({ timeout: 15000 });

  /** @param {string} selector */
  const color = (selector) =>
    content
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).color);
  const inParagraph = await color('p code');
  expect(await color('ol li code')).toBe(inParagraph);
  expect(await color('ul li code')).toBe(inParagraph);
  // Still the green decoration, not the plain text colour
  expect(inParagraph).not.toBe(await color('ol li'));
  // A code block in a list item is not inline code
  expect(await color('li pre code')).toBe(await color('li pre'));
});
