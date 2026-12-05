// Bow Nails Beauty Bar — public website
// Cloudflare Worker + D1 (prices, bookings, enquiries, admin) + R2 (photos uploaded from the phone).
// Pages in /public are served as-is; this Worker answers /api/* and /img/*.
//
// Photos come from two places and show together:
//   1. the photos/ folder in this project, published by "Publish photos" (public/photos/manifest.json)
//   2. uploads from the admin page, stored in R2 and listed in bw_photos
// "Who's in today" is read from the time clock (TIMECLOCK_URL), first names and shifts only.

const TZ_OFFSET_MS = 8 * 3600e3; // Asia/Manila, no daylight saving
const OPEN_HOUR = 10, CLOSE_HOUR = 21;
const SESSION_MS = 60 * 60 * 1000; // admin stays signed in for an hour of inactivity

// The printed menu card. Admin → Prices changes these; this is only the starting point.
export const DEFAULT_PRICES = {
  rm: 109, rp: 129, gm: 430, gp: 430, biab: 799, sg: 899, pg: 1299, gro: '10/100', grn: '10/100', bro: 249, brn: 299,
  lc: 699, lcv: 799, lce: 799, lcev: 899, lh: 799, lhv: 899, lv: 999, lvv: 999, lw: 999, lwv: 999, lp: 499, lpt: 699, ll: 699, llt: 899, lro: 299, lrn: 350,
  cfs: 249, pfs: 299, fm: 199, hs: 180, hm: 180, hpa: 299, fpa: 349, pext: 100,
  p1: 349, p2: 459, p3: 688, p4: 809, p5: 1029, p6: 899,
  acc: 20, fr: 25, mb: 25, ce: 25, ch: 20, bl: 20, art: 50, gems: 10, gemm: 20, geml: 50, chs: 25, chb: 50, b1: 1759, b2: 2119,
};
// Bookable services. Minutes are rough, for checking a booking ends before closing.
export const SERVICES = [
  ['Nails', 'rm', 'Regular manicure', 30], ['Nails', 'rp', 'Regular pedicure', 40], ['Nails', 'gm', 'UV gel manicure', 60], ['Nails', 'gp', 'UV gel pedicure', 60],
  ['Nails', 'biab', 'BIAB', 75], ['Nails', 'sg', 'Softgel extension', 90], ['Nails', 'pg', 'Polygel extension', 120],
  ['Lashes', 'lc', 'Classic lashes', 90], ['Lashes', 'lce', 'Cat-eye lashes', 105], ['Lashes', 'lh', 'Hybrid lashes', 105], ['Lashes', 'lv', 'Volume lashes', 120],
  ['Lashes', 'lw', 'Wispy lashes', 120], ['Lashes', 'll', 'Lash lift', 60], ['Lashes', 'lp', 'Lash perm', 60],
  ['Spa', 'cfs', 'Classic foot spa', 45], ['Spa', 'pfs', 'Premium foot spa', 60], ['Spa', 'fm', 'Foot massage', 30], ['Spa', 'hs', 'Hand spa', 30],
  ['Spa', 'hm', 'Hand massage', 30], ['Spa', 'hpa', 'Hand paraffin', 30], ['Spa', 'fpa', 'Foot paraffin', 30],
  ['Packages', 'p1', 'Package 1', 75], ['Packages', 'p2', 'Package 2', 100], ['Packages', 'p3', 'Package 3', 105], ['Packages', 'p4', 'Package 4', 110],
  ['Packages', 'p5', 'Package 5', 150], ['Packages', 'p6', 'Package 6', 150], ['Packages', 'b1', 'Bestie 1', 210], ['Packages', 'b2', 'Bestie 2', 240],
].map(([c, id, n, m]) => ({ c, id, n, m }));
export const ADDONS = [['acc', 'Accent'], ['fr', 'French tip'], ['mb', 'Marble'], ['ce', 'Cat-eye'], ['ch', 'Chrome'], ['bl', 'Makeup blush'], ['art', '3D art / nail art']].map(([id, n]) => ({ id, n }));
// Words used in photo file names (rose-chrome__chrome.jpg) → add-on price key
export const ADDON_WORDS = { accent: 'acc', french: 'fr', marble: 'mb', cateye: 'ce', chrome: 'ch', blush: 'bl', art: 'art' };
const EVENT_KINDS = { shower: 'Bridal shower', party: 'Birthday and barkada', entourage: 'Bride and entourage' };
const EVENT_SERVICES = ['gm', 'p2', 'p4', 'p5', 'sg', 'lc'];
const STATUSES = ['new', 'confirmed', 'done', 'cancelled'];
const DEFAULT_DETAILS = { phone: '', messenger: 'https://m.me/bownailsbeautybar', address: '', mapUrl: '', hours: 'Monday to Sunday, 10:00 AM – 9:00 PM' };

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS bw_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  "CREATE TABLE IF NOT EXISTS bw_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, gallery TEXT NOT NULL, r2_key TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', addon TEXT, sort INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS bw_bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, day TEXT NOT NULL, time TEXT NOT NULL, items TEXT NOT NULL, total REAL NOT NULL, minutes INTEGER NOT NULL, look TEXT, request TEXT, name TEXT NOT NULL, contact TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', ip TEXT, gcal_id TEXT)",
  "CREATE TABLE IF NOT EXISTS bw_enquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, kind TEXT NOT NULL, day TEXT NOT NULL, guests INTEGER NOT NULL, guest_service TEXT NOT NULL, bride TEXT, estimate REAL NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'new', ip TEXT, gcal_id TEXT)",
  'CREATE TABLE IF NOT EXISTS bw_sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS bw_pin_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, net TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS bw_bookings_day ON bw_bookings(day)',
  'CREATE INDEX IF NOT EXISTS bw_pin_fails_net ON bw_pin_fails(net, ts)',
];

export default {
  async fetch(request, env, exec) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/img/')) return env.ASSETS.fetch(request);
    const ctx = { req: request, env, db: env.DB, url, cookies: [], exec };
    try {
      await ensureSchema(ctx);
      for (const r of ROUTES) {
        if (r.method !== request.method) continue;
        const m = url.pathname.match(r.pattern);
        if (m) return withCookies(await r.handler(ctx, m), ctx);
      }
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      if (err instanceof HttpError) return withCookies(json({ error: err.message }, err.status), ctx);
      console.error(err);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
  async scheduled(event, env) {
    // keep small tables small
    await env.DB.prepare('DELETE FROM bw_pin_fails WHERE ts < ?').bind(Date.now() - 30 * 86400e3).run().catch(() => {});
    await env.DB.prepare('DELETE FROM bw_sessions WHERE expires < ?').bind(Date.now()).run().catch(() => {});
  },
};

// ---------- plumbing ----------
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new HttpError(status, message); };
function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}
function withCookies(res, ctx) {
  if (!ctx.cookies.length) return res;
  const r = new Response(res.body, res);
  for (const c of ctx.cookies) r.headers.append('Set-Cookie', c);
  return r;
}
async function readJson(ctx) {
  const text = await ctx.req.text();
  if (text.length > 30000) fail(400, 'Bad request.');
  if (!text) return {};
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : {}; } catch { fail(400, 'Bad request.'); }
}
const q = (ctx, sql, ...a) => ctx.db.prepare(sql).bind(...a);
const first = (ctx, sql, ...a) => q(ctx, sql, ...a).first();
const all = async (ctx, sql, ...a) => (await q(ctx, sql, ...a).all()).results;
const run = (ctx, sql, ...a) => q(ctx, sql, ...a).run();
const clientIp = (ctx) => ctx.req.headers.get('CF-Connecting-IP') || 'unknown';
const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(d + 'T00:00:00Z'));
export const localDate = (ts) => new Date(ts + TZ_OFFSET_MS).toISOString().slice(0, 10);
const localMinutes = (ts) => { const d = new Date(ts + TZ_OFFSET_MS); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);

async function ensureSchema(ctx) {
  if (ensureSchema.done) return;
  for (const sql of SCHEMA) await ctx.db.prepare(sql).run();
  // columns added after the first release (fails harmlessly once they exist)
  for (const t of ['bw_bookings', 'bw_enquiries']) await ctx.db.prepare(`ALTER TABLE ${t} ADD COLUMN gcal_id TEXT`).run().catch(() => {});
  ensureSchema.done = true;
}
async function getSetting(ctx, key, fallback) {
  const r = await first(ctx, 'SELECT value FROM bw_settings WHERE key = ?', key);
  if (!r) return fallback;
  try { return JSON.parse(r.value); } catch { return fallback; }
}
const putSetting = (ctx, key, value) => run(ctx, 'INSERT OR REPLACE INTO bw_settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));

// A price is a peso amount, or a pair written as on the card (10/100).
const cleanPrice = (v) => {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000) return Math.round(v * 100) / 100;
  if (typeof v === 'string') {
    const s = v.replace(/[₱,\s]/g, '');
    if (/^\d+(\.\d{1,2})?$/.test(s) && Number(s) <= 100000) return Number(s);
    if (/^\d{1,6}(\/\d{1,6}){1,3}$/.test(s)) return s;
  }
  return undefined;
};
async function getPrices(ctx) {
  const saved = await getSetting(ctx, 'prices', {});
  const out = { ...DEFAULT_PRICES };
  for (const k of Object.keys(DEFAULT_PRICES)) { const v = cleanPrice(saved?.[k]); if (v !== undefined) out[k] = v; }
  return out;
}
const amount = (prices, k) => (typeof prices[k] === 'number' ? prices[k] : 0);
async function getDetails(ctx) { return { ...DEFAULT_DETAILS, ...(await getSetting(ctx, 'details', {})) }; }

// ---------- photos ----------
async function folderPhotos(ctx) {
  try {
    const res = await ctx.env.ASSETS.fetch(new Request(new URL('/photos/manifest.json', ctx.url).toString()));
    if (!res.ok) return { looks: [], events: [] };
    const m = await res.json();
    const pick = (list) => (Array.isArray(list) ? list : []).filter((p) => p && typeof p.src === 'string' && /^\/photos\/(looks|events)\/[\w.-]+$/.test(p.src))
      .map((p) => ({ src: p.src, title: str(p.title, 60), addon: Object.values(ADDON_WORDS).includes(p.addon) ? p.addon : null, from: 'folder' }));
    return { looks: pick(m.looks), events: pick(m.events) };
  } catch { return { looks: [], events: [] }; }
}
const uploadedSrc = (key) => '/img/' + key;
async function allPhotos(ctx, { includeHidden = false } = {}) {
  const folder = await folderPhotos(ctx);
  const rows = await all(ctx, `SELECT * FROM bw_photos ${includeHidden ? '' : 'WHERE hidden = 0'} ORDER BY gallery, sort, id`);
  const up = (g) => rows.filter((r) => r.gallery === g).map((r) => ({ id: r.id, src: uploadedSrc(r.r2_key), title: r.title, addon: r.addon, hidden: !!r.hidden, from: 'upload' }));
  return { looks: [...folder.looks, ...up('looks')], events: [...folder.events, ...up('events')] };
}

// ---------- admin PIN ----------
// Same idea as the time clock: wrong PINs are counted per network; a correct PIN clears that network.
// 5 / 10 / 15 wrong → paused 5 min / 30 min / 24 h. 20 wrong from anywhere in an hour → paused 15 min for everyone.
export function weakPin(p) {
  p = String(p);
  if (/^(\d)\1+$/.test(p)) return true;
  const d = [...p].map(Number), step = d[1] - d[0];
  if (Math.abs(step) === 1 && d.every((x, i) => !i || x - d[i - 1] === step)) return true;
  for (const n of [2, 3, 4]) if (p.length % n === 0 && p === p.slice(0, n).repeat(p.length / n)) return true;
  if (p === [...p].reverse().join('') && new Set(p).size <= 2) return true;
  return ['123321', '654321', '696969', '159753', '147258', '258369', '102030', '112358', '142536', '010203', '200000', '100000', '123654', '789456', '456123'].includes(p);
}
const adminPinReady = (env) => /^\d{6,8}$/.test(String(env.ADMIN_PIN || '')) && !weakPin(env.ADMIN_PIN);
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function pinMatches(env, pin) {
  const [a, b] = await Promise.all([sha256('bw-pin:' + String(pin)), sha256('bw-pin:' + String(env.ADMIN_PIN))]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function lockState(ctx, now) {
  const net = clientIp(ctx);
  const [mine, everyone] = await Promise.all([
    all(ctx, 'SELECT ts FROM bw_pin_fails WHERE net = ? AND ts > ? ORDER BY ts DESC', net, now - 86400e3),
    first(ctx, 'SELECT COUNT(*) AS n, MAX(ts) AS last FROM bw_pin_fails WHERE ts > ?', now - 3600e3),
  ]);
  const n = mine.length, last = n ? mine[0].ts : 0;
  let until = 0;
  if (n >= 15) until = last + 86400e3; else if (n >= 10) until = last + 30 * 60e3; else if (n >= 5) until = last + 5 * 60e3;
  if (everyone.n >= 20) until = Math.max(until, everyone.last + 15 * 60e3);
  return { net, until: until > now ? until : 0 };
}
const cookieOf = (ctx, name) => (ctx.req.headers.get('Cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1] || '';
const sessionCookie = (token, maxAge) => `bw_admin=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
async function requireAdmin(ctx) {
  if (!adminPinReady(ctx.env)) fail(503, 'The admin PIN isn’t set up yet.');
  // changes must come from this site's own pages
  if (ctx.req.method !== 'GET') {
    const origin = ctx.req.headers.get('Origin');
    if (origin && origin !== ctx.url.origin) fail(403, 'Not allowed.');
  }
  const token = cookieOf(ctx, 'bw_admin');
  if (!/^[0-9a-f]{64}$/.test(token)) fail(401, 'Please sign in again.');
  const hash = await sha256(token), now = Date.now();
  const s = await first(ctx, 'SELECT expires FROM bw_sessions WHERE token_hash = ?', hash);
  if (!s || s.expires < now) fail(401, 'Please sign in again.');
  await run(ctx, 'UPDATE bw_sessions SET expires = ? WHERE token_hash = ?', now + SESSION_MS, hash);
  ctx.cookies.push(sessionCookie(token, SESSION_MS / 1000));
}

// ---------- routes ----------
const ROUTES = [];
const route = (method, pattern, handler) => ROUTES.push({ method, pattern, handler });

// Everything the public pages need, in one call.
route('GET', /^\/api\/site$/, async (ctx) => {
  const [prices, details, photos] = await Promise.all([getPrices(ctx), getDetails(ctx), allPhotos(ctx)]);
  return json({ prices, details, services: SERVICES, addons: ADDONS, photos, today: localDate(Date.now()), hours: { open: OPEN_HOUR, close: CLOSE_HOUR } });
});

// Who's in today, from the time clock. Cached for a minute so the time clock isn't asked on every visit.
route('GET', /^\/api\/whos-in$/, async (ctx) => {
  const base = String(ctx.env.TIMECLOCK_URL || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(base)) return json({ ok: false, staff: [] });
  try {
    const res = await fetch(base + '/api/public/whos-in', { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    const staff = (Array.isArray(d?.staff) ? d.staff : []).slice(0, 20)
      .filter((p) => p && typeof p.name === 'string' && p.name.trim())
      .map((p) => ({ name: str(p.name, 30), shift: p.shift === 'closing' ? 'closing' : 'opening', until: /^\d{2}:\d{2}$/.test(p.until) ? p.until : '' }));
    return json({ ok: true, staff }, 200, { 'Cache-Control': 'public, max-age=60' });
  } catch {
    return json({ ok: false, staff: [] });
  }
});

// Uploaded photos, served from R2.
route('GET', /^\/img\/((?:looks|events)\/[\w.-]+)$/, async (ctx, m) => {
  const obj = ctx.env.PHOTOS ? await ctx.env.PHOTOS.get(m[1]) : null;
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
});

async function tooMany(ctx, table) {
  const r = await first(ctx, `SELECT COUNT(*) AS n FROM ${table} WHERE ip = ? AND created_at > ?`, clientIp(ctx), Date.now() - 3600e3);
  if (r.n >= 5) fail(429, 'We’ve received several requests from you already. Please message us on Messenger instead.');
}

route('POST', /^\/api\/bookings$/, async (ctx) => {
  const b = await readJson(ctx);
  if (b.website) return json({ ok: true }); // a field people can't see: only bots fill it
  const now = Date.now(), today = localDate(now);
  const day = String(b.day || ''), time = String(b.time || '');
  if (!isDate(day) || day < today || day > addDays(today, 60)) fail(400, 'Please pick a date within the next two months.');
  const tm = /^(\d{2}):(00|30)$/.exec(time);
  if (!tm) fail(400, 'Please pick a time.');
  const ids = [...new Set(Array.isArray(b.services) ? b.services.map(String) : [])];
  const svcs = ids.map((id) => SERVICES.find((s) => s.id === id));
  if (!svcs.length || svcs.length > 6 || svcs.some((s) => !s)) fail(400, 'Please choose at least one service.');
  const addIds = [...new Set(Array.isArray(b.addons) ? b.addons.map(String) : [])];
  const adds = addIds.map((id) => ADDONS.find((a) => a.id === id));
  if (adds.some((a) => !a)) fail(400, 'Please check your add-ons.');
  const minutes = svcs.reduce((a, s) => a + s.m, 0) + (adds.length ? 15 : 0);
  const start = Number(tm[1]) * 60 + Number(tm[2]);
  if (start < OPEN_HOUR * 60 || start + minutes > CLOSE_HOUR * 60) fail(400, 'That time doesn’t leave enough time before we close. Please pick an earlier time.');
  if (day === today && start <= localMinutes(now) + 30) fail(400, 'That time has passed. Please pick a later time.');
  const name = str(b.name, 60), contact = str(b.contact, 60);
  if (name.length < 2) fail(400, 'Please add your name.');
  if (contact && contact.length < 4) fail(400, 'That mobile number looks too short.');
  await tooMany(ctx, 'bw_bookings');
  const prices = await getPrices(ctx);
  const items = [...svcs.map((s) => ({ id: s.id, n: s.n, p: amount(prices, s.id) })), ...adds.map((a) => ({ id: a.id, n: a.n, p: amount(prices, a.id), addon: true }))];
  const total = items.reduce((a, i) => a + i.p, 0);
  const r = await run(ctx, 'INSERT INTO bw_bookings (created_at, day, time, items, total, minutes, look, request, name, contact, status, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    now, day, time, JSON.stringify(items), total, minutes, str(b.look, 60) || null, str(b.request, 300) || null, name, contact, 'new', clientIp(ctx));
  await later(ctx, syncCalendar(ctx, 'bookings', r.meta.last_row_id));
  return json({ ok: true, id: r.meta.last_row_id, total, minutes });
});

route('POST', /^\/api\/enquiries$/, async (ctx) => {
  const b = await readJson(ctx);
  if (b.website) return json({ ok: true });
  const today = localDate(Date.now());
  if (!EVENT_KINDS[b.kind]) fail(400, 'Please choose the type of event.');
  if (!isDate(b.day) || b.day < addDays(today, 3) || b.day > addDays(today, 365)) fail(400, 'Please pick a date at least 3 days from today.');
  const guests = Math.trunc(Number(b.guests));
  if (!(guests >= 1 && guests <= 40)) fail(400, 'Please enter between 1 and 40 guests.');
  if (!EVENT_SERVICES.includes(b.guestService)) fail(400, 'Please choose a service for your guests.');
  const bride = b.bride === 'b1' || b.bride === 'b2' ? b.bride : null;
  const name = str(b.name, 60), contact = str(b.contact, 60);
  if (name.length < 2) fail(400, 'Please add your name.');
  if (contact && contact.length < 4) fail(400, 'That mobile number looks too short.');
  await tooMany(ctx, 'bw_enquiries');
  const prices = await getPrices(ctx);
  const estimate = (bride ? guests - 1 : guests) * amount(prices, b.guestService) + (bride ? amount(prices, bride) : 0);
  const r = await run(ctx, 'INSERT INTO bw_enquiries (created_at, kind, day, guests, guest_service, bride, estimate, name, contact, note, status, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    Date.now(), b.kind, b.day, guests, b.guestService, bride, estimate, name, contact, str(b.note, 500) || null, 'new', clientIp(ctx));
  await later(ctx, syncCalendar(ctx, 'enquiries', r.meta.last_row_id));
  return json({ ok: true, id: r.meta.last_row_id, estimate });
});

// --- admin ---
route('POST', /^\/api\/admin\/login$/, async (ctx) => {
  if (!adminPinReady(ctx.env)) fail(503, 'The admin PIN isn’t set up yet. Add an ADMIN_PIN secret (6 to 8 digits, not an easy one like 123456) in Cloudflare.');
  const now = Date.now();
  const lock = await lockState(ctx, now);
  if (lock.until) {
    const mins = Math.ceil((lock.until - now) / 60000);
    fail(429, `Too many wrong PINs. Admin sign-in is paused for ${mins >= 60 ? Math.ceil(mins / 60) + ' h' : mins + ' min'}.`);
  }
  const { pin } = await readJson(ctx);
  if (!/^\d{6,8}$/.test(String(pin || '')) || !(await pinMatches(ctx.env, pin))) {
    await run(ctx, 'INSERT INTO bw_pin_fails (ts, net) VALUES (?, ?)', now, lock.net);
    fail(401, 'Wrong PIN.');
  }
  await run(ctx, 'DELETE FROM bw_pin_fails WHERE net = ?', lock.net);
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  await run(ctx, 'INSERT INTO bw_sessions (token_hash, expires) VALUES (?, ?)', await sha256(token), now + SESSION_MS);
  ctx.cookies.push(sessionCookie(token, SESSION_MS / 1000));
  return json({ ok: true });
});

route('POST', /^\/api\/admin\/logout$/, async (ctx) => {
  const token = cookieOf(ctx, 'bw_admin');
  if (/^[0-9a-f]{64}$/.test(token)) await run(ctx, 'DELETE FROM bw_sessions WHERE token_hash = ?', await sha256(token));
  ctx.cookies.push(sessionCookie('', 0));
  return json({ ok: true });
});

route('GET', /^\/api\/admin\/data$/, async (ctx) => {
  await requireAdmin(ctx);
  const today = localDate(Date.now());
  const [prices, details, photos, bookings, enquiries] = await Promise.all([
    getPrices(ctx), getDetails(ctx), allPhotos(ctx, { includeHidden: true }),
    all(ctx, 'SELECT id, created_at, day, time, items, total, minutes, look, request, name, contact, status, gcal_id FROM bw_bookings WHERE day >= ? ORDER BY day, time, id LIMIT 500', addDays(today, -30)),
    all(ctx, 'SELECT id, created_at, kind, day, guests, guest_service, bride, estimate, name, contact, note, status, gcal_id FROM bw_enquiries ORDER BY created_at DESC LIMIT 300'),
  ]);
  for (const b of bookings) { try { b.items = JSON.parse(b.items); } catch { b.items = []; } }
  for (const x of [...bookings, ...enquiries]) { x.onCalendar = !!x.gcal_id; delete x.gcal_id; }
  for (const e of enquiries) { e.kindName = EVENT_KINDS[e.kind] || e.kind; e.serviceName = SERVICES.find((s) => s.id === e.guest_service)?.n || e.guest_service; }
  return json({ today, prices, defaults: DEFAULT_PRICES, details, photos, bookings, enquiries, addons: ADDONS, photoStorage: !!ctx.env.PHOTOS, calendar: calendarReady(ctx.env) });
});

route('PUT', /^\/api\/admin\/prices$/, async (ctx) => {
  await requireAdmin(ctx);
  const { prices } = await readJson(ctx);
  if (!prices || typeof prices !== 'object') fail(400, 'Bad request.');
  const out = {}, bad = [];
  for (const k of Object.keys(DEFAULT_PRICES)) {
    if (!(k in prices)) { out[k] = (await getPrices(ctx))[k]; continue; }
    const v = cleanPrice(prices[k]);
    if (v === undefined) bad.push(k); else out[k] = v;
  }
  if (bad.length) return json({ error: 'Some prices aren’t numbers. Use numbers only, like 430 or 10/100.', bad }, 400);
  await putSetting(ctx, 'prices', out);
  return json({ ok: true, prices: out });
});

route('PUT', /^\/api\/admin\/details$/, async (ctx) => {
  await requireAdmin(ctx);
  const b = await readJson(ctx);
  const link = (v) => { const s = str(v, 300); if (s && !/^https:\/\/[^\s<>"']+$/.test(s)) fail(400, 'Links must start with https://'); return s; };
  const out = { phone: str(b.phone, 40), messenger: link(b.messenger), address: str(b.address, 200), mapUrl: link(b.mapUrl), hours: str(b.hours, 120) || DEFAULT_DETAILS.hours };
  await putSetting(ctx, 'details', out);
  return json({ ok: true, details: out });
});

route('PATCH', /^\/api\/admin\/(bookings|enquiries)\/(\d+)$/, async (ctx, m) => {
  await requireAdmin(ctx);
  const { status } = await readJson(ctx);
  if (!STATUSES.includes(status)) fail(400, 'Unknown status.');
  const r = await run(ctx, `UPDATE ${m[1] === 'bookings' ? 'bw_bookings' : 'bw_enquiries'} SET status = ? WHERE id = ?`, status, Number(m[2]));
  if (!r.meta.changes) fail(404, 'Not found.');
  await later(ctx, syncCalendar(ctx, m[1], Number(m[2])));
  return json({ ok: true });
});

const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
route('POST', /^\/api\/admin\/photos$/, async (ctx) => {
  await requireAdmin(ctx);
  if (!ctx.env.PHOTOS) fail(503, 'Photo storage (R2) isn’t connected yet. See the setup steps.');
  let form;
  try { form = await ctx.req.formData(); } catch { fail(400, 'Bad upload.'); }
  const file = form.get('file'), gallery = form.get('gallery');
  if (gallery !== 'looks' && gallery !== 'events') fail(400, 'Choose Looks or Events.');
  if (!file || typeof file === 'string' || !IMAGE_TYPES[file.type]) fail(400, 'Please choose a JPEG, PNG or WebP photo.');
  if (file.size > 5 * 1024 * 1024) fail(400, 'That photo is too big (over 5 MB).');
  const addon = gallery === 'looks' && ADDONS.some((a) => a.id === form.get('addon')) ? form.get('addon') : null;
  const key = `${gallery}/${Date.now().toString(36)}-${[...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, '0')).join('')}.${IMAGE_TYPES[file.type]}`;
  await ctx.env.PHOTOS.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  const top = await first(ctx, 'SELECT COALESCE(MAX(sort), 0) AS s FROM bw_photos WHERE gallery = ?', gallery);
  const r = await run(ctx, 'INSERT INTO bw_photos (gallery, r2_key, title, addon, sort, hidden, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    gallery, key, str(form.get('title'), 60), addon, top.s + 1, Date.now());
  return json({ ok: true, id: r.meta.last_row_id, src: uploadedSrc(key) });
});

route('PATCH', /^\/api\/admin\/photos\/(\d+)$/, async (ctx, m) => {
  await requireAdmin(ctx);
  const b = await readJson(ctx);
  const p = await first(ctx, 'SELECT * FROM bw_photos WHERE id = ?', Number(m[1]));
  if (!p) fail(404, 'Not found.');
  const title = 'title' in b ? str(b.title, 60) : p.title;
  const addon = 'addon' in b ? (p.gallery === 'looks' && ADDONS.some((a) => a.id === b.addon) ? b.addon : null) : p.addon;
  const hidden = 'hidden' in b ? (b.hidden ? 1 : 0) : p.hidden;
  await run(ctx, 'UPDATE bw_photos SET title = ?, addon = ?, hidden = ? WHERE id = ?', title, addon, hidden, p.id);
  return json({ ok: true });
});

route('POST', /^\/api\/admin\/photos\/order$/, async (ctx) => {
  await requireAdmin(ctx);
  const { ids } = await readJson(ctx);
  if (!Array.isArray(ids) || ids.length > 500) fail(400, 'Bad request.');
  let i = 0;
  for (const id of ids) await run(ctx, 'UPDATE bw_photos SET sort = ? WHERE id = ?', ++i, Number(id));
  return json({ ok: true });
});

route('DELETE', /^\/api\/admin\/photos\/(\d+)$/, async (ctx, m) => {
  await requireAdmin(ctx);
  const p = await first(ctx, 'SELECT * FROM bw_photos WHERE id = ?', Number(m[1]));
  if (!p) fail(404, 'Not found.');
  if (ctx.env.PHOTOS) await ctx.env.PHOTOS.delete(p.r2_key);
  await run(ctx, 'DELETE FROM bw_photos WHERE id = ?', p.id);
  return json({ ok: true });
});

// ---------- Google Calendar ----------
// Every booking and event enquiry goes onto the salon's Google Calendar by itself:
// new = "Needs reply" (tentative), confirmed/done = confirmed, cancelled = removed, undo = put back.
// Needs two Cloudflare settings: GOOGLE_SERVICE_ACCOUNT (secret: the key file's text) and GOOGLE_CALENDAR_ID.
// Calendar trouble never stops a booking: it's logged and skipped.
const calendarReady = (env) => !!(env.GOOGLE_SERVICE_ACCOUNT && env.GOOGLE_CALENDAR_ID);
const later = (ctx, p) => (ctx.exec && ctx.exec.waitUntil ? ctx.exec.waitUntil(p) : p);
let gToken = null; // { value, exp, email }
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function googleToken(env) {
  const key = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT);
  if (gToken && gToken.email === key.client_email && gToken.exp > Date.now() + 60e3) return gToken.value;
  const now = Math.floor(Date.now() / 1000);
  const enc = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/calendar.events', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const der = Uint8Array.from(atob(String(key.private_key).replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const pk = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pk, new TextEncoder().encode(unsigned));
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + b64url(sig) }) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.access_token) throw new Error('Google sign-in failed: ' + (d.error_description || d.error || res.status));
  gToken = { value: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000, email: key.client_email };
  return gToken.value;
}
async function gcal(env, method, path, body) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(env.GOOGLE_CALENDAR_ID)}/events${path}`, {
    method, headers: { Authorization: 'Bearer ' + (await googleToken(env)), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 404 || res.status === 410) return { gone: true };
  if (!res.ok) throw new Error(`Google Calendar ${method} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return method === 'DELETE' ? {} : res.json();
}
function calendarEvent(kind, x, details) {
  const pending = x.status === 'new', lines = [];
  let ev;
  if (kind === 'bookings') {
    let items = []; try { items = JSON.parse(x.items); } catch {}
    const [h, m] = x.time.split(':').map(Number), end = h * 60 + m + (Number(x.minutes) || 60);
    const at = (t) => `${x.day}T${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:00`;
    lines.push(`Booking BN-${x.id}`, items.map((i) => i.n).join(' + '), `Total ₱${x.total}`);
    if (x.look) lines.push('Look: ' + x.look);
    if (x.request) lines.push('Request: ' + x.request);
    ev = { summary: `${pending ? 'Needs reply · ' : ''}${x.name} · ${items.filter((i) => !i.addon).map((i) => i.n).join(' + ')} (BN-${x.id})`,
      start: { dateTime: at(h * 60 + m), timeZone: 'Asia/Manila' }, end: { dateTime: at(end), timeZone: 'Asia/Manila' }, colorId: '4' };
  } else {
    lines.push(`Event enquiry EV-${x.id}`, `${EVENT_KINDS[x.kind] || x.kind}, ${x.guests} guests`,
      `${SERVICES.find((s) => s.id === x.guest_service)?.n || x.guest_service} for each guest${x.bride ? ', plus a bride treat' : ''}`, `Estimate ₱${x.estimate}`);
    if (x.note) lines.push('Note: ' + x.note);
    ev = { summary: `${pending ? 'Needs reply · ' : ''}${EVENT_KINDS[x.kind] || x.kind}: ${x.name}, ${x.guests} guests (EV-${x.id})`,
      start: { date: x.day }, end: { date: addDays(x.day, 1) }, colorId: '3' };
  }
  lines.push('', 'Name: ' + x.name);
  if (x.contact) lines.push('Mobile: ' + x.contact);
  return { ...ev, description: lines.join('\n'), location: details.address || undefined, status: pending ? 'tentative' : 'confirmed' };
}
async function syncCalendar(ctx, kind, id) {
  if (!calendarReady(ctx.env)) return;
  const table = kind === 'bookings' ? 'bw_bookings' : 'bw_enquiries';
  try {
    const x = await first(ctx, `SELECT * FROM ${table} WHERE id = ?`, id);
    if (!x) return;
    if (x.status === 'cancelled') {
      if (x.gcal_id) await gcal(ctx.env, 'DELETE', '/' + encodeURIComponent(x.gcal_id));
      await run(ctx, `UPDATE ${table} SET gcal_id = NULL WHERE id = ?`, id);
      return;
    }
    const ev = calendarEvent(kind, x, await getDetails(ctx));
    if (x.gcal_id) { const r = await gcal(ctx.env, 'PUT', '/' + encodeURIComponent(x.gcal_id), ev); if (!r.gone) return; }
    const made = await gcal(ctx.env, 'POST', '', ev);
    if (made.id) await run(ctx, `UPDATE ${table} SET gcal_id = ? WHERE id = ?`, made.id, id);
  } catch (err) { console.error('calendar:', err.message); }
}
