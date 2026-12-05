import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { makeSite, setNow, resetNow } from './harness.mjs';

test.beforeEach(() => setNow('2026-12-05T09:00:00+08:00'));
test.afterEach(resetNow);

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KEY = JSON.stringify({ client_email: 'bot@bow-nails.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
const ENV = { GOOGLE_SERVICE_ACCOUNT: KEY, GOOGLE_CALENDAR_ID: 'salon-calendar@example.test' };
const booking = { day: '2026-12-06', time: '14:00', services: ['gm'], addons: ['ch'], name: 'Maria Santos', contact: '0917 123 4567', request: 'Short almond' };

// A pretend Google: signs in, then keeps events in a Map.
function fakeGoogle({ down = false } = {}) {
  const g = { events: new Map(), calls: [], tokens: 0, n: 0 };
  g.fetch = async (url, init) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      const jwt = new URLSearchParams(init.body.toString()).get('assertion');
      const [h, c, sig] = jwt.split('.');
      const ok = createVerify('RSA-SHA256').update(h + '.' + c).verify(publicKey, Buffer.from(sig, 'base64url'));
      const claims = JSON.parse(Buffer.from(c, 'base64url'));
      assert.ok(ok, 'signed with the service account key');
      assert.equal(claims.scope, 'https://www.googleapis.com/auth/calendar.events');
      g.tokens++;
      return Response.json({ access_token: 'tok', expires_in: 3600 });
    }
    const m = /^https:\/\/www\.googleapis\.com\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/(.+))?$/.exec(url);
    if (!m) return new Response('no', { status: 404 });
    assert.equal(decodeURIComponent(m[1]), 'salon-calendar@example.test');
    assert.equal(init.headers.Authorization, 'Bearer tok');
    g.calls.push(init.method + (m[2] ? ' ' + m[2] : ''));
    if (down) return new Response('backend error', { status: 503 });
    const body = init.body ? JSON.parse(init.body) : null;
    if (init.method === 'POST') { const id = 'ev' + ++g.n; g.events.set(id, body); return Response.json({ id, ...body }); }
    if (!g.events.has(m[2])) return new Response('gone', { status: 404 });
    if (init.method === 'PUT') { g.events.set(m[2], body); return Response.json({ id: m[2], ...body }); }
    if (init.method === 'DELETE') { g.events.delete(m[2]); return new Response(null, { status: 204 }); }
  };
  return g;
}

test('a new booking goes onto the calendar as "Needs reply", at salon time', async () => {
  const g = fakeGoogle();
  const s = await makeSite({ fetch: g.fetch, env: ENV });
  await s.login();
  await s.call('PUT', '/api/admin/details', { body: { address: '12 Rose St, Manila' } });
  const r = await s.call('POST', '/api/bookings', { body: booking });
  assert.equal(r.status, 200);
  const ev = g.events.get('ev1');
  assert.equal(ev.summary, 'Needs reply · Maria Santos · UV gel manicure (BN-1)');
  assert.deepEqual(ev.start, { dateTime: '2026-12-06T14:00:00', timeZone: 'Asia/Manila' });
  assert.deepEqual(ev.end, { dateTime: '2026-12-06T15:15:00', timeZone: 'Asia/Manila' });
  assert.equal(ev.status, 'tentative');
  assert.equal(ev.location, '12 Rose St, Manila');
  assert.match(ev.description, /UV gel manicure \+ Chrome/);
  assert.match(ev.description, /Request: Short almond/);
  assert.match(ev.description, /Mobile: 0917 123 4567/);
  const d = await s.call('GET', '/api/admin/data');
  assert.equal(d.data.calendar, true);
  assert.equal(d.data.bookings[0].onCalendar, true);
  assert.equal(d.data.bookings[0].gcal_id, undefined, 'calendar ID stays on the server');
});

test('confirm updates the event, cancel removes it, undo puts it back', async () => {
  const g = fakeGoogle();
  const s = await makeSite({ fetch: g.fetch, env: ENV });
  await s.login();
  const { data: { id } } = await s.call('POST', '/api/bookings', { body: booking });
  await s.call('PATCH', '/api/admin/bookings/' + id, { body: { status: 'confirmed' } });
  assert.equal(g.events.get('ev1').status, 'confirmed');
  assert.equal(g.events.get('ev1').summary, 'Maria Santos · UV gel manicure (BN-1)');
  await s.call('PATCH', '/api/admin/bookings/' + id, { body: { status: 'cancelled' } });
  assert.equal(g.events.size, 0);
  assert.equal((await s.call('GET', '/api/admin/data')).data.bookings[0].onCalendar, false);
  await s.call('PATCH', '/api/admin/bookings/' + id, { body: { status: 'new' } });
  assert.equal(g.events.get('ev2').status, 'tentative');
  assert.deepEqual(g.calls, ['POST', 'PUT ev1', 'DELETE ev1', 'POST']);
  assert.equal(g.tokens, 1, 'Google sign-in is reused');
});

test('an event deleted by hand in Google Calendar is made again on the next change', async () => {
  const g = fakeGoogle();
  const s = await makeSite({ fetch: g.fetch, env: ENV });
  await s.login();
  const { data: { id } } = await s.call('POST', '/api/bookings', { body: booking });
  g.events.clear();
  await s.call('PATCH', '/api/admin/bookings/' + id, { body: { status: 'confirmed' } });
  assert.equal(g.events.get('ev2').status, 'confirmed');
});

test('event enquiries go on as all-day events', async () => {
  const g = fakeGoogle();
  const s = await makeSite({ fetch: g.fetch, env: ENV });
  await s.call('POST', '/api/enquiries', { body: { kind: 'shower', day: '2026-12-31', guests: 10, guestService: 'gm', bride: 'b1', name: 'Ana Cruz' } });
  const ev = g.events.get('ev1');
  assert.equal(ev.summary, 'Needs reply · Bridal shower: Ana Cruz, 10 guests (EV-1)');
  assert.deepEqual(ev.start, { date: '2026-12-31' });
  assert.deepEqual(ev.end, { date: '2027-01-01' });
  assert.match(ev.description, /plus a bride treat/);
});

test('if Google Calendar is down, the booking still goes through', async () => {
  const g = fakeGoogle({ down: true });
  const s = await makeSite({ fetch: g.fetch, env: ENV });
  const orig = console.error; console.error = () => {};
  try {
    const r = await s.call('POST', '/api/bookings', { body: booking });
    assert.equal(r.status, 200);
    assert.equal(s.db.prepare('SELECT gcal_id FROM bw_bookings').get().gcal_id, null);
  } finally { console.error = orig; }
});

test('without the Google settings, nothing is sent to Google', async () => {
  const g = fakeGoogle();
  const s = await makeSite({ fetch: g.fetch });
  await s.login();
  assert.equal((await s.call('POST', '/api/bookings', { body: booking })).status, 200);
  assert.equal(g.tokens + g.calls.length, 0);
  assert.equal((await s.call('GET', '/api/admin/data')).data.calendar, false);
});
