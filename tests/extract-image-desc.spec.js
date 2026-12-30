// @ts-check
import { expect, test } from '@playwright/test';

import extractImageDescription from '../src/utils/extract-image-desc.js';

// Minimal JPEG with EXIF ImageDescription, from ExifReader's Cypress tests.
const descriptionJpeg = Buffer.from(
  '/9j/4QA2RXhpZgAATU0AKgAAAAgAAQEOAAIAAAAUAAAAGgAAAAA8YiBpZD0icHJvYmUiPng8L2I+AP/Z',
  'base64',
);

/** @type {PropertyDescriptor | undefined} */
let originalDOMParser;

// ExifReader's XMP group requires a DOM parser even when the image has no XMP.
test.beforeAll(() => {
  originalDOMParser = Object.getOwnPropertyDescriptor(globalThis, 'DOMParser');
  Object.defineProperty(globalThis, 'DOMParser', {
    value: class {},
    configurable: true,
    writable: true,
  });
});

test.afterAll(() => {
  if (originalDOMParser) {
    Object.defineProperty(globalThis, 'DOMParser', originalDOMParser);
  } else {
    Reflect.deleteProperty(globalThis, 'DOMParser');
  }
});

test.describe('extractImageDescription()', () => {
  test('extracts the EXIF ImageDescription', async () => {
    const file = new File([descriptionJpeg], 'desc.jpg', {
      type: 'image/jpeg',
    });
    await expect(extractImageDescription(file)).resolves.toBe(
      '<b id="probe">x</b>',
    );
  });

  test('returns null for non-image files', async () => {
    const file = new File([descriptionJpeg], 'desc.jpg', {
      type: 'text/plain',
    });
    await expect(extractImageDescription(file)).resolves.toBeNull();
  });

  test('returns null for invalid image data', async () => {
    const file = new File([Buffer.from('not an image')], 'invalid.jpg', {
      type: 'image/jpeg',
    });
    await expect(extractImageDescription(file)).resolves.toBeNull();
  });
});
