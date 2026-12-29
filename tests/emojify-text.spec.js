// @ts-check
import { expect, test } from '@playwright/test';

import emojifyText from '../src/utils/emojify-text.js';

test('escapes emoji attributes when replacing shortcodes', () => {
  const html = emojifyText(':evil:', [
    {
      shortcode: 'evil',
      url: 'https://example.com/a.png" onerror="alert(1)',
      staticUrl: 'https://example.com/a.gif" onerror="alert(2)',
    },
  ]);
  expect(html).toContain(
    'srcset="https://example.com/a.gif&quot; onerror=&quot;alert(2)"',
  );
  expect(html).toContain(
    'src="https://example.com/a.png&quot; onerror=&quot;alert(1)"',
  );
  expect(html).not.toContain('" onerror="alert');
});
