import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSite, setNow, resetNow } from './harness.mjs';
import { parsePhotoName } from '../scripts/photo-names.mjs';
import { weakPin, DEFAULT_PRICES } from '../src/worker.js';

const NOW = '2026-12-05T09:00:00+08:00'; // Saturday morning in Manila
test.beforeEach(() => setNow(NOW));
test.afterEach(resetNow);

const booking = (o = {}) => ({ day: '2026-12-06', time: '14:00', services: ['gm'], addons: ['ch'], name: 'Maria Santos', contact: '', request: 'Short almond', ...o });

test('public site data has printed-menu prices and services', async () => {
  const s = await makeSite();
  const r = await s.call('GET', '/api/site');
  assert.equal(r.status, 200);
  assert.equal(r.data.prices.gm, 430);
  assert.equal(r.data.prices.gro, '10/100');
  assert.ok(r.data.services.find((x) => x.id === 'lc'));
  assert.equal(r.data.today, '2026-12-05');
  assert.deepEqual(r.data.photos, { looks: [], events: [] });
});

test('booking: total is worked out by the server, phone is optional', async () => {
  const s = await makeSite();
  const r = await s.call('POST', '/api/bookings', { body: booking({ total: 1 }) });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.total, 450);
  assert.equal(r.data.minutes, 75);
  const withPhone = await s.call('POST', '/api/bookings', { body: booking({ contact: '0917 123 4567' }) });
  assert.equal(withPhone.status, 200);
  assert.equal((await s.call('POST', '/api/bookings', { body: booking({ contact: '12' }) })).status, 400);
});

test('booking: checks date, time, services and name', async () => {
  const s = await makeSite();
  const bad = async (o) => (await s.call('POST', '/api/bookings', { body: booking(o), ip: Math.random() + '' })).status;
  assert.equal(await bad({ day: '2026-12-04' }), 400, 'yesterday');
  assert.equal(await bad({ day: '2027-03-01' }), 400, 'too far ahead');
  assert.equal(await bad({ time: '14:15' }), 400, 'not on the half hour');
  assert.equal(await bad({ time: '09:00' }), 400, 'before opening');
  assert.equal(await bad({ time: '20:30' }), 400, 'runs past closing');
  assert.equal(await bad({ day: '2026-12-05', time: '09:30' }), 400, 'already passed today');
  assert.equal(await bad({ services: [] }), 400);
  assert.equal(await bad({ services: ['nope'] }), 400);
  assert.equal(await bad({ addons: ['nope'] }), 400);
  assert.equal(await bad({ name: 'M' }), 400);
  assert.equal(await bad({ day: '2026-12-05', time: '11:00' }), 200, 'later today is fine');
});

test('booking: bots (hidden field) are ignored, and 5 an hour per network', async () => {
  const s = await makeSite();
  const bot = await s.call('POST', '/api/bookings', { body: booking({ website: 'spam' }) });
  assert.equal(bot.status, 200);
  assert.equal(s.db.prepare('SELECT COUNT(*) n FROM bw_bookings').get().n, 0);
  for (let i = 0; i < 5; i++) assert.equal((await s.call('POST', '/api/bookings', { body: booking() })).status, 200);
  assert.equal((await s.call('POST', '/api/bookings', { body: booking() })).status, 429);
  assert.equal((await s.call('POST', '/api/bookings', { body: booking(), ip: '2.2.2.2' })).status, 200);
});

test('event enquiry: estimate with and without a bride treat', async () => {
  const s = await makeSite();
  const e = { kind: 'shower', day: '2026-12-12', guests: 10, guestService: 'gm', name: 'Ana', contact: '' };
  const a = await s.call('POST', '/api/enquiries', { body: e });
  assert.equal(a.status, 200, JSON.stringify(a.data));
  assert.equal(a.data.estimate, 4300);
  const b = await s.call('POST', '/api/enquiries', { body: { ...e, bride: 'b1' } });
  assert.equal(b.data.estimate, 9 * 430 + 1759);
  assert.equal((await s.call('POST', '/api/enquiries', { body: { ...e, day: '2026-12-07' } })).status, 400, 'needs 3 days notice');
  assert.equal((await s.call('POST', '/api/enquiries', { body: { ...e, guests: 41 } })).status, 400);
  assert.equal((await s.call('POST', '/api/enquiries', { body: { ...e, guestService: 'pg' } })).status, 400);
  assert.equal((await s.call('POST', '/api/enquiries', { body: { ...e, kind: 'x' } })).status, 400);
});

test('admin: weak PINs are refused and the admin page stays locked', async () => {
  assert.ok(weakPin('123456') && weakPin('111111') && weakPin('121212') && weakPin('654321'));
  assert.ok(!weakPin('482916'));
  const s = await makeSite({ pin: '123456' });
  assert.equal((await s.login('123456')).status, 503);
});

test('admin: sign in, see data, sign out', async () => {
  const s = await makeSite();
  assert.equal((await s.call('GET', '/api/admin/data')).status, 401);
  const r = await s.login();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Set-Cookie'), /HttpOnly; Secure; SameSite=Strict/);
  await s.call('POST', '/api/bookings', { body: booking() });
  const d = await s.call('GET', '/api/admin/data');
  assert.equal(d.status, 200);
  assert.equal(d.data.bookings.length, 1);
  assert.equal(d.data.bookings[0].items[1].n, 'Chrome');
  assert.equal(d.data.defaults.gm, 430);
  await s.call('POST', '/api/admin/logout', { origin: 'https://site.test' });
  assert.equal((await s.call('GET', '/api/admin/data')).status, 401);
});

test('admin: session ends after an hour of not using it', async () => {
  const s = await makeSite();
  await s.login();
  setNow(Date.parse(NOW) + 59 * 60e3);
  assert.equal((await s.call('GET', '/api/admin/data')).status, 200, 'still in, and the hour restarts');
  setNow(Date.parse(NOW) + 118 * 60e3);
  assert.equal((await s.call('GET', '/api/admin/data')).status, 200);
  setNow(Date.parse(NOW) + 180 * 60e3);
  assert.equal((await s.call('GET', '/api/admin/data')).status, 401);
});

test('admin: wrong PINs pause sign-in for 5 min; other networks still work', async () => {
  const s = await makeSite();
  for (let i = 0; i < 4; i++) assert.equal((await s.login('999990')).status, 401);
  assert.equal((await s.login()).status, 200, '4 wrong is still fine');
  s.clearCookie();
  for (let i = 0; i < 5; i++) await s.login('999990');
  const locked = await s.login();
  assert.equal(locked.status, 429);
  assert.match(locked.data.error, /5 min/);
  assert.equal((await s.login(undefined, { ip: '9.9.9.9' })).status, 200, 'another network can still sign in');
  setNow(Date.parse(NOW) + 6 * 60e3);
  assert.equal((await s.login()).status, 200, 'pause is over');
});

test('admin: 20 wrong PINs in an hour from anywhere pauses everyone', async () => {
  const s = await makeSite();
  for (let i = 0; i < 20; i++) await s.login('999990', { ip: '10.0.0.' + i });
  assert.equal((await s.login(undefined, { ip: '8.8.8.8' })).status, 429);
  setNow(Date.parse(NOW) + 16 * 60e3);
  assert.equal((await s.login(undefined, { ip: '8.8.8.8' })).status, 200);
});

test('admin: changes from another website are refused', async () => {
  const s = await makeSite();
  await s.login();
  const r = await s.call('PUT', '/api/admin/prices', { body: { prices: { gm: 450 } }, origin: 'https://evil.test' });
  assert.equal(r.status, 403);
});

test('admin: update prices, and the public site and booking totals follow', async () => {
  const s = await makeSite();
  await s.login();
  const bad = await s.call('PUT', '/api/admin/prices', { body: { prices: { gm: 'abc' } } });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.data.bad, ['gm']);
  const ok = await s.call('PUT', '/api/admin/prices', { body: { prices: { gm: '₱450', gro: '15/120' } } });
  assert.equal(ok.status, 200);
  const site = await s.call('GET', '/api/site');
  assert.equal(site.data.prices.gm, 450);
  assert.equal(site.data.prices.gro, '15/120');
  assert.equal(site.data.prices.rm, DEFAULT_PRICES.rm, 'others unchanged');
  assert.equal((await s.call('POST', '/api/bookings', { body: booking() })).data.total, 470);
});

test('admin: booking status and salon details', async () => {
  const s = await makeSite();
  await s.login();
  const b = await s.call('POST', '/api/bookings', { body: booking() });
  assert.equal((await s.call('PATCH', '/api/admin/bookings/' + b.data.id, { body: { status: 'confirmed' } })).status, 200);
  assert.equal((await s.call('PATCH', '/api/admin/bookings/' + b.data.id, { body: { status: 'weird' } })).status, 400);
  assert.equal((await s.call('PATCH', '/api/admin/bookings/999', { body: { status: 'done' } })).status, 404);
  assert.equal((await s.call('GET', '/api/admin/data')).data.bookings[0].status, 'confirmed');
  assert.equal((await s.call('PUT', '/api/admin/details', { body: { messenger: 'javascript:alert(1)' } })).status, 400);
  const d = await s.call('PUT', '/api/admin/details', { body: { messenger: 'https://m.me/bownails', phone: '0917 000 0000' } });
  assert.equal(d.status, 200);
  assert.equal((await s.call('GET', '/api/site')).data.details.messenger, 'https://m.me/bownails');
});

test('admin: upload, rename, hide, reorder and delete photos', async () => {
  const s = await makeSite({ manifest: { looks: [{ src: '/photos/looks/a-1.webp', title: 'From folder', addon: 'ch' }, { src: 'https://bad.test/x.jpg', title: 'x' }], events: [] } });
  await s.login();
  const up = async (title) => { const f = new FormData(); f.append('file', new Blob([Buffer.from('fakejpeg')], { type: 'image/jpeg' }), 'p.jpg'); f.append('gallery', 'looks'); f.append('title', title); f.append('addon', 'fr'); return s.call('POST', '/api/admin/photos', { form: f }); };
  const a = await up('Modern French'), b = await up('Milk bath');
  assert.equal(a.status, 200, JSON.stringify(a.data));
  const img = await s.call('GET', a.data.src);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('Content-Type'), 'image/jpeg');
  let looks = (await s.call('GET', '/api/site')).data.photos.looks;
  assert.deepEqual(looks.map((p) => p.title), ['From folder', 'Modern French', 'Milk bath'], 'folder photos first, bad links dropped');
  assert.equal(looks[1].addon, 'fr');
  await s.call('POST', '/api/admin/photos/order', { body: { ids: [b.data.id, a.data.id] } });
  await s.call('PATCH', '/api/admin/photos/' + a.data.id, { body: { hidden: true, title: 'French' } });
  looks = (await s.call('GET', '/api/site')).data.photos.looks;
  assert.deepEqual(looks.map((p) => p.title), ['From folder', 'Milk bath'], 'hidden photo is off the site');
  assert.equal((await s.call('GET', '/api/admin/data')).data.photos.looks.length, 3, 'admin still sees it');
  await s.call('DELETE', '/api/admin/photos/' + b.data.id);
  assert.equal((await s.call('GET', '/img/' + 'x')).status, 404);
  assert.equal(s.env.PHOTOS.m.size, 1);
  const txt = new FormData(); txt.append('file', new Blob(['hi'], { type: 'text/plain' }), 'a.txt'); txt.append('gallery', 'looks');
  assert.equal((await s.call('POST', '/api/admin/photos', { form: txt })).status, 400);
});

test('admin: photo upload explains when storage is not set up', async () => {
  const s = await makeSite({ photos: false });
  await s.login();
  const f = new FormData(); f.append('file', new Blob(['x'], { type: 'image/jpeg' }), 'p.jpg'); f.append('gallery', 'looks');
  const r = await s.call('POST', '/api/admin/photos', { form: f });
  assert.equal(r.status, 503);
  assert.equal((await s.call('GET', '/api/admin/data')).data.photoStorage, false);
});

test("who's in today comes from the time clock, first names only", async () => {
  const s = await makeSite({ timeclock: (url) => {
    assert.equal(url, 'https://clock.test/api/public/whos-in');
    return new Response(JSON.stringify({ staff: [{ name: 'Rina', shift: 'opening', until: '19:00' }, { name: '<b>x</b>', shift: 'closing', until: 'bad', pay: 999 }] }));
  } });
  const r = await s.call('GET', '/api/whos-in');
  assert.equal(r.data.ok, true);
  assert.deepEqual(r.data.staff[0], { name: 'Rina', shift: 'opening', until: '19:00' });
  assert.equal(r.data.staff[1].until, '');
  assert.equal(r.data.staff[1].pay, undefined);
  const down = await makeSite({ timeclock: () => new Response('x', { status: 500 }) });
  assert.deepEqual((await down.call('GET', '/api/whos-in')).data, { ok: false, staff: [] });
});

test('photo file names become order, title and add-on', () => {
  assert.deepEqual(parsePhotoName('01-rose-chrome__chrome.jpg'), { order: 1, title: 'Rose chrome', addon: 'ch' });
  assert.deepEqual(parsePhotoName('3_milk_bath__cat-eye.png'), { order: 3, title: 'Milk bath', addon: 'ce' });
  assert.deepEqual(parsePhotoName('bridal party.jpg'), { order: Infinity, title: 'Bridal party', addon: null });
  assert.equal(parsePhotoName('02-gold__sparkly.jpg').addon, null, 'unknown add-on word');
});
