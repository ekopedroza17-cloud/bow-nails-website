// Publish photos: shrinks the pictures in photos/looks and photos/events, puts them in public/photos,
// writes the list the website reads, then sends them to GitHub so Cloudflare puts them online.
//   node scripts/publish-photos.mjs            (resize + upload)
//   node scripts/publish-photos.mjs --no-git   (resize only)
import { readdir, readFile, writeFile, mkdir, unlink, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePhotoName, slugOf, IMAGE_EXT } from './photo-names.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GALLERIES = ['looks', 'events'];
const noGit = process.argv.includes('--no-git');

export async function buildPhotos({ dir = root, sharp } = {}) {
  sharp = sharp || (await import('sharp')).default;
  const manifest = { looks: [], events: [] };
  const report = [];
  for (const g of GALLERIES) {
    const src = join(dir, 'photos', g), out = join(dir, 'public', 'photos', g);
    await mkdir(src, { recursive: true }); await mkdir(out, { recursive: true });
    const files = (await readdir(src)).filter((f) => IMAGE_EXT.test(f));
    const items = files.map((f) => ({ f, ...parsePhotoName(f) })).sort((a, b) => a.order - b.order || a.f.localeCompare(b.f));
    const keep = new Set();
    for (const it of items) {
      const buf = await readFile(join(src, it.f));
      const hash = createHash('sha1').update(buf).digest('hex').slice(0, 8);
      const name = `${slugOf(it.title, 'photo')}-${hash}.webp`;
      keep.add(name);
      try { await access(join(out, name)); } // already made, skip
      catch {
        try { await sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(join(out, name)); }
        catch { report.push(`Skipped ${g}/${it.f}: couldn't read it. Save it as JPEG or PNG and try again.`); keep.delete(name); continue; }
      }
      manifest[g].push({ src: `/photos/${g}/${name}`, title: it.title, addon: g === 'looks' ? it.addon : null });
    }
    for (const f of await readdir(out)) if (f.endsWith('.webp') && !keep.has(f)) await unlink(join(out, f));
  }
  await writeFile(join(dir, 'public', 'photos', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { manifest, report };
}

async function main() {
  console.log('Getting your photos ready…');
  const { manifest, report } = await buildPhotos();
  for (const line of report) console.log('  ! ' + line);
  console.log(`  Looks: ${manifest.looks.length} photo(s), Events: ${manifest.events.length} photo(s)`);
  if (noGit) { console.log('Done (not uploaded).'); return; }
  const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  try { git('rev-parse', '--is-inside-work-tree'); } catch { console.log('This folder isn’t connected to GitHub yet, so nothing was uploaded.'); return; }
  git('add', '--all', 'public/photos');
  if (!git('status', '--porcelain', 'public/photos')) { console.log('No photo changes. The website is already up to date.'); return; }
  git('commit', '-m', 'Update photos', '--', 'public/photos');
  console.log('Uploading to GitHub…');
  try { execFileSync('git', ['push'], { cwd: root, stdio: 'inherit' }); }
  catch { console.log('Couldn’t upload. Check the internet connection and run Publish photos again.'); process.exitCode = 1; return; }
  console.log('Done! The website shows the new photos in about a minute.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
