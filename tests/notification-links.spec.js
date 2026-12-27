import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

test('notification links receive clicks while the post stays clickable', async ({
  page,
}) => {
  await page.setContent(`
    <div class="notification">
      <div class="status-link status-type-mention" role="link"
           onclick="if (event.target === this) location.hash = 'post'">
        <div class="status">
          <div class="content">Reply with <a href="#article">an article</a></div>
          <a class="card link" href="#preview"><span>Preview</span></a>
          <div class="content-container has-spoiler">
            <button class="spoiler-button">Show</button>
            <a class="card link" href="#hidden">Hidden preview</a>
          </div>
          <div class="status-card">
            <div class="content"><a href="#quote">Quoted link</a></div>
          </div>
        </div>
      </div>
    </div>
  `);
  await page.addStyleTag({
    path: resolve(import.meta.dirname, '../src/pages/notifications.css'),
  });

  await page.getByText('an article').click();
  await expect(page).toHaveURL(/#article$/);
  await page.getByText('Preview', { exact: true }).click();
  await expect(page).toHaveURL(/#preview$/);
  await page.locator('.status-link').click({ position: { x: 5, y: 5 } });
  await expect(page).toHaveURL(/#post$/);

  await expect(page.getByText('Hidden preview')).toHaveCSS(
    'pointer-events',
    'none',
  );
  await expect(page.getByText('Quoted link')).toHaveCSS(
    'pointer-events',
    'none',
  );
  await page
    .locator('.has-spoiler')
    .evaluate((el) => el.classList.add('show-spoiler'));
  await page.getByText('Hidden preview').click();
  await expect(page).toHaveURL(/#hidden$/);
});
