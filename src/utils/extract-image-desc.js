import { createReader } from 'exifreader/core';
import { heic, jpeg, png, webp } from 'exifreader/formats';
import { xmp } from 'exifreader/groups';
import { ImageDescription } from 'exifreader/tags/exif';
import { CaptionAbstract } from 'exifreader/tags/iptc';

const reader = createReader({
  formats: [jpeg, png, heic, webp],
  groups: [xmp],
  tags: [ImageDescription, CaptionAbstract],
});

const TAG_NAMES = ['Caption/Abstract', 'description', 'ImageDescription'];

/** @param {File | null | undefined} file */
export default async function extractImageDescription(file) {
  if (!file || !file.type?.startsWith?.('image/')) return null;

  try {
    const tags = await reader.load(file, { expanded: false });
    for (const name of TAG_NAMES) {
      if (tags[name]?.description) {
        return tags[name].description.trim();
      }
    }
    return null;
  } catch (error) {
    console.debug('Failed to extract image description:', error);
    return null;
  }
}
