import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { buildPhotos } from '../scripts/publish-photos.mjs';

test('Publish photos: shrinks, orders, names, and removes deleted photos', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bw-'));
  try {
    await mkdir(join(dir, 'photos', 'looks'), { recursive: true });
    await mkdir(join(dir, 'photos', 'events'), { recursive: true });
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#f8a8c6' } }).jpeg().toBuffer();
    await writeFile(join(dir, 'photos', 'looks', '02-milk-bath.jpg'), big);
    await writeFile(join(dir, 'photos', 'looks', '01-rose-chrome__chrome.jpg'), await sharp(big).tint('#ffffff').jpeg().toBuffer());
    await writeFile(join(dir, 'photos', 'looks', 'README.txt'), 'ignored');
    await writeFile(join(dir, 'photos', 'events', 'broken.jpg'), 'not a photo');
    const { manifest, report } = await buildPhotos({ dir, sharp });
    assert.deepEqual(manifest.looks.map((p) => [p.title, p.addon]), [['Rose chrome', 'ch'], ['Milk bath', null]]);
    assert.equal(manifest.events.length, 0);
    assert.match(report[0], /broken\.jpg/);
    const out = join(dir, 'public', 'photos', 'looks');
    const meta = await sharp(await readFile(join(out, manifest.looks[1].src.split('/').pop()))).metadata();
    assert.equal(meta.width, 1600);
    assert.equal(meta.format, 'webp');
    assert.deepEqual(JSON.parse(await readFile(join(dir, 'public', 'photos', 'manifest.json'), 'utf8')), manifest);
    await rm(join(dir, 'photos', 'looks', '02-milk-bath.jpg'));
    const again = await buildPhotos({ dir, sharp });
    assert.equal(again.manifest.looks.length, 1);
    assert.equal((await readdir(out)).length, 1, 'the deleted photo is gone from the website folder');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
