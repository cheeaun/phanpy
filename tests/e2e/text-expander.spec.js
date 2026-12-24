// @ts-check
import { expect, MOCK_ACCOUNT, setupApp, test } from './fixtures.js';

test.use({ serviceWorkers: 'block' });

test.describe('TextExpander', () => {
  test('escapes account and role names in mention results', async ({
    page,
  }) => {
    const maliciousDisplayName = '<img src=x onerror="window.__xss=1">';
    const maliciousRole = '<img src=x onerror="window.__xss=2">';
    await setupApp(page, {
      'v1/accounts/search*': [
        {
          ...MOCK_ACCOUNT,
          id: '2',
          username: 'evil',
          acct: 'evil@example.com',
          display_name: maliciousDisplayName,
          url: 'https://example.com/@evil',
          roles: [{ id: '1', name: maliciousRole }],
        },
      ],
      'v1/accounts/relationships*': [],
      'v1/custom_emojis': [],
    });
    await page.waitForSelector('#compose-button', { timeout: 20000 });
    await page.keyboard.press('c');

    const textarea = page.locator('#compose-container textarea');
    await expect(textarea).toBeVisible({ timeout: 15000 });
    await textarea.focus();
    await page.keyboard.type('@evi', { delay: 50 });

    const menu = page.locator('.text-expander-menu');
    const option = menu.locator('li[role="option"]').first();
    await expect(option).toBeVisible({ timeout: 15000 });
    await expect(option).toContainText(maliciousDisplayName);
    await expect(option).toContainText(maliciousRole);
    await expect(menu.locator('img[src="x"]')).toHaveCount(0);
    await expect(menu.locator('li')).toHaveCount(2);
    expect(
      await page.evaluate(
        () => /** @type {Window & { __xss?: number }} */ (window).__xss,
      ),
    ).toBeUndefined();
  });

  test('escapes typed text in the more-results attribute', async ({ page }) => {
    const query = 'evil"onfocus="window.__xss=3';
    await setupApp(page, {
      'v1/accounts/search*': [
        { ...MOCK_ACCOUNT, id: '2', username: 'evil', acct: 'evil' },
      ],
      'v1/accounts/relationships*': [],
      'v1/custom_emojis': [],
    });
    await page.waitForSelector('#compose-button', { timeout: 20000 });
    await page.keyboard.press('c');

    const textarea = page.locator('#compose-container textarea');
    await expect(textarea).toBeVisible({ timeout: 15000 });
    await textarea.focus();
    await page.keyboard.type(`@${query}`, { delay: 50 });

    const more = page.locator('.text-expander-menu li[data-more]');
    await expect(more).toBeVisible({ timeout: 15000 });
    await expect(more).toHaveAttribute('data-more', query);
    await expect(page.locator('.text-expander-menu [onfocus]')).toHaveCount(0);
  });
});
