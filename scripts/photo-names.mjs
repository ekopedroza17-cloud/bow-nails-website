// Turns a photo file name into its order, title and add-on.
//   01-rose-chrome__chrome.jpg  ->  { order: 1, title: 'Rose chrome', addon: 'ch' }
//   bridal party.jpg            ->  { order: Infinity, title: 'Bridal party', addon: null }
import { ADDON_WORDS } from '../src/worker.js';

export const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

export function parsePhotoName(file) {
  let base = file.replace(/\.[^.]+$/, '');
  let addon = null;
  const at = base.lastIndexOf('__');
  if (at >= 0) {
    const word = base.slice(at + 2).toLowerCase().replace(/[^a-z]/g, '');
    addon = ADDON_WORDS[word] || null;
    base = base.slice(0, at);
  }
  let order = Infinity;
  const m = base.match(/^(\d+)[\s._-]*(.*)$/);
  if (m) { order = Number(m[1]); base = m[2]; }
  const words = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const title = words ? words[0].toUpperCase() + words.slice(1) : '';
  return { order, title, addon };
}

export function slugOf(title, fallback) {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || fallback;
}
