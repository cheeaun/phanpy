// @ts-check
import { expect, test } from './fixtures.js';

/** @param {import('@playwright/test').Page} page */
async function mountTooltips(page) {
  // Blank page on the dev-server origin so absolute module imports resolve
  await page.route('**/tooltip-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          </head>
          <body></body>
        </html>`,
    }),
  );
  await page.goto('/tooltip-test');
  await page.evaluate(async () => {
    document.body.innerHTML = `
      <a id="anchor-a" href="#a" interestfor="tooltip-a">Anchor A</a>
      <a id="anchor-b" href="#b">Anchor B</a>
      <div id="tooltips"></div>
    `;

    // page.evaluate is not transformed by Vite; /@id/ resolves the bare specifier
    const { h, render } = await import('/@id/preact');
    const { default: Tooltip } = await import('/src/components/tooltip.jsx');
    const anchorB = document.getElementById('anchor-b');
    render(
      h(
        'div',
        null,
        h(
          Tooltip,
          {
            id: 'tooltip-a',
            onInterest: () => {
              const count = Number(document.body.dataset.interestCount || 0);
              document.body.dataset.interestCount = String(count + 1);
            },
          },
          'Tooltip A',
        ),
        h(Tooltip, { id: 'tooltip-b', anchor: anchorB }, 'Tooltip B'),
      ),
      document.getElementById('tooltips'),
    );
  });

  await page.waitForFunction(
    () =>
      'interestForPolyfillInstalled' in window ||
      'interestForElement' in HTMLAnchorElement.prototype,
  );

  const anchorA = page.locator('#anchor-a');
  const anchorB = page.locator('#anchor-b');
  const tooltipA = page.locator('#tooltip-a');
  const tooltipB = page.locator('#tooltip-b');
  await expect(anchorA).toHaveAttribute('interestfor', 'tooltip-a');
  await expect(anchorB).toHaveAttribute('interestfor', 'tooltip-b');
  await expect(anchorB).toHaveAttribute('aria-describedby', 'tooltip-b');
  await expect(tooltipA).toHaveCount(1);
  await expect(tooltipB).toHaveCount(1);

  return {
    anchorA,
    anchorB,
    tooltipA,
    tooltipB,
  };
}

test('shows the tooltip on hover', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);

  await expect(tooltipA).toBeHidden();
  await expect(tooltipA).toBeEmpty();

  await anchorA.hover();

  await expect(tooltipA).toBeVisible();
  await expect(tooltipA).toHaveText('Tooltip A');

  const anchorBox = await anchorA.boundingBox();
  const tooltipBox = await tooltipA.boundingBox();
  if (!anchorBox || !tooltipBox) throw new Error('Missing bounding box');
  const anchorCenter = anchorBox.x + anchorBox.width / 2;
  const tooltipCenter = tooltipBox.x + tooltipBox.width / 2;
  expect(Math.abs(anchorCenter - tooltipCenter)).toBeLessThanOrEqual(2);
  expect(tooltipBox.y).toBeGreaterThanOrEqual(anchorBox.y + anchorBox.height);
});

test('calls onInterest when shown', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);
  await expect(page.locator('body')).not.toHaveAttribute('data-interest-count');

  await anchorA.hover();

  await expect(tooltipA).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute(
    'data-interest-count',
    '1',
  );
});

test('hands off between tooltips', async ({ page }) => {
  const { anchorA, anchorB, tooltipA, tooltipB } = await mountTooltips(page);

  await anchorA.hover();
  await expect(tooltipA).toBeVisible();

  await anchorB.hover();
  await expect(tooltipB).toBeVisible();
  await expect(tooltipB).toHaveText('Tooltip B');
  await expect(tooltipA).toBeHidden();
  await expect(page.locator('.tooltip:popover-open')).toHaveCount(1);
});

test('hides when the pointer leaves', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);

  await anchorA.hover();
  await expect(tooltipA).toBeVisible();

  await page.mouse.move(0, 0);
  await expect(tooltipA).toBeHidden();
});

test('stays open while the pointer is on it', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);

  await anchorA.hover();
  await expect(tooltipA).toBeVisible();

  const box = await tooltipA.boundingBox();
  if (!box) throw new Error('Tooltip has no bounding box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);

  await expect(tooltipA).toBeVisible();
});

test('dismisses with Escape', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);

  await anchorA.hover();
  await expect(tooltipA).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(tooltipA).toBeHidden();
});

test('shows the tooltip on focus', async ({ page }) => {
  const { anchorA, tooltipA } = await mountTooltips(page);

  await anchorA.focus();

  await expect(tooltipA).toBeVisible();
});

test('does not show the tooltip on tap', async ({ page }) => {
  const { anchorA } = await mountTooltips(page);

  await anchorA.tap();
  await expect(page).toHaveURL(/#a$/);
  await page.waitForTimeout(700);

  await expect(page.locator('.tooltip:popover-open')).toHaveCount(0);
});
