// @ts-check
import {
  createStatus,
  expect,
  MOCK_ACCOUNT,
  openStatus,
  setupApp,
  test,
} from './fixtures.js';

test.describe('PostEmbedModal', () => {
  test('escapes plain-text fields in embed HTML', async ({ page }) => {
    const maliciousDisplayName = '<img src=x onerror="window.__xss=1">';
    const maliciousSpoiler = '<img src=x onerror="window.__xss=2">';
    const status = createStatus({
      id: '100',
      spoilerText: maliciousSpoiler,
      account: {
        ...MOCK_ACCOUNT,
        id: '2',
        username: 'evil',
        acct: 'evil@example.com',
        display_name: maliciousDisplayName,
        url: 'https://example.com/@evil',
      },
    });
    await setupApp(page, {
      'v1/statuses/100': status,
      'v1/statuses/100/context': { ancestors: [], descendants: [] },
    });
    await openStatus(page, '100');
    await expect(page.locator('.status-deck .hero')).toBeVisible({
      timeout: 15000,
    });

    await page.locator('.status-deck .hero button[title="More"]').click();
    await page.getByRole('menuitem', { name: /Embed post/i }).click();
    const modal = page.locator('#embed-post');
    await expect(modal).toBeVisible({ timeout: 15000 });

    const preview = modal.locator('.embed-preview');
    await expect(preview).toContainText(maliciousDisplayName);
    await expect(preview).toContainText(maliciousSpoiler);
    await expect(preview.locator('img[src="x"]')).toHaveCount(0);
    expect(
      await page.evaluate(
        () => /** @type {Window & { __xss?: number }} */ (window).__xss,
      ),
    ).toBeUndefined();
  });
});
