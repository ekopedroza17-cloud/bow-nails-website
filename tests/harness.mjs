// Runs the real Worker against an in-memory SQLite database (stand-in for D1), an in-memory R2 bucket and the public folder.
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;

function d1(db) {
  const norm = (a) => a.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  return {
    prepare(sql) {
      let args = [];
      const st = {
        bind(...a) { args = norm(a); return st; },
        async first() { return db.prepare(sql).get(...args) ?? null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
      };
      return st;
    },
  };
}

function r2() {
  const m = new Map();
  return {
    m,
    async put(key, buf, opts) { m.set(key, { buf: Buffer.from(buf), type: opts?.httpMetadata?.contentType }); },
    async get(key) { const o = m.get(key); return o ? { body: o.buf, httpMetadata: { contentType: o.type } } : null; },
    async delete(key) { m.delete(key); },
  };
}

export async function makeSite({ pin = '482916', photos = true, manifest = null, timeclock = null, fetch: fetchMock = null, env: extraEnv = {} } = {}) {
  const worker = (await import('../src/worker.js?t=' + ++n)).default;
  const db = new DatabaseSync(':memory:');
  const env = {
    DB: d1(db), ADMIN_PIN: pin, TIMECLOCK_URL: 'https://clock.test', PHOTOS: photos ? r2() : undefined,
    ASSETS: { async fetch(req) {
      const p = new URL(req.url).pathname;
      if (p === '/photos/manifest.json' && manifest) return new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } });
      try { return new Response(await readFile(join(root, 'public', p === '/' ? 'index.html' : p))); } catch { return new Response('Not found', { status: 404 }); }
    } },
    ...extraEnv,
  };
  let cookie = '';
  const site = {
    env, db,
    async call(method, path, { body, ip = '1.1.1.1', origin, form, keepCookie = true, noCookie = false } = {}) {
      const headers = { 'CF-Connecting-IP': ip };
      if (cookie && !noCookie) headers.Cookie = 'bw_admin=' + cookie;
      if (origin) headers.Origin = origin;
      let b;
      if (form) b = form; else if (body !== undefined) { b = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
      const realFetch = globalThis.fetch;
      if (fetchMock) globalThis.fetch = async (url, init) => fetchMock(String(url), init || {});
      else if (timeclock) globalThis.fetch = async (url) => timeclock(String(url));
      try {
        const res = await worker.fetch(new Request('https://site.test' + path, { method, headers, body: b }), env);
        const sc = res.headers.get('Set-Cookie');
        if (sc && keepCookie) { const m = /bw_admin=([^;]*)/.exec(sc); if (m) cookie = m[1]; }
        const type = res.headers.get('Content-Type') || '';
        return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
      } finally { globalThis.fetch = realFetch; }
    },
    async login(p = pin, opts) { return site.call('POST', '/api/admin/login', { body: { pin: p }, ...opts }); },
    clearCookie() { cookie = ''; },
  };
  return site;
}

// Time travel: setNow('2026-12-05T10:00:00+08:00')
const realNow = Date.now;
export function setNow(iso) { const t = typeof iso === 'number' ? iso : Date.parse(iso); Date.now = () => t; }
export function resetNow() { Date.now = realNow; }
