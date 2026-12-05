'use strict';
// Bow Nails website admin: bookings, event enquiries, prices, photos, salon details.
(() => {
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayName = (iso) => { const [y, m, d] = iso.split('-').map(Number); const D = new Date(y, m - 1, d); return `${DAYS[D.getDay()]}, ${MONTHS[m - 1]} ${d}`; };
const time12 = (t) => { const [h, m] = t.split(':').map(Number); return `${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const first = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';
const isPhone = (c) => /^[+\d][\d\s-]{6,}$/.test(String(c || '').trim());
const INBOX = 'https://business.facebook.com/latest/inbox/all';

let D = null; // data from /api/admin/data

async function api(path, opts = {}) {
  const o = { method: 'GET', credentials: 'same-origin', ...opts };
  if (o.body && !(o.body instanceof FormData)) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(o.body); }
  const res = await fetch(path, o);
  const r = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/admin/login') { showSignin('Please sign in again.'); throw new Error('Signed out'); }
  if (!res.ok) { const e = new Error(r.error || 'Something went wrong. Please try again.'); e.data = r; throw e; }
  return r;
}

// ---------- toast and popups ----------
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function modal(title, bodyHtml, buttons) {
  $('mtitle').textContent = title; $('mbody').innerHTML = bodyHtml; $('mbtns').innerHTML = '';
  for (const b of buttons) {
    const el = document.createElement(b.href ? 'a' : 'button');
    el.className = 'btn' + (b.line ? ' line' : ''); el.textContent = b.label;
    if (b.href) { el.href = b.href; if (!b.href.startsWith('sms:')) { el.target = '_blank'; el.rel = 'noopener'; } }
    el.addEventListener('click', async (e) => { if (b.onClick && (await b.onClick(e)) === false) return; if (!b.stay) closeModal(); });
    $('mbtns').appendChild(el);
  }
  $('modal').classList.add('on');
}
const closeModal = () => $('modal').classList.remove('on');
$('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
const ask = (title, text, yes, danger) => new Promise((ok) => modal(title, `<p>${esc(text)}</p>`, [
  { label: 'Not now', line: true, onClick: () => ok(false) }, { label: yes, onClick: () => ok(true) }]));

// ---------- sign in ----------
let pin = '';
function drawPad() {
  $('pad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) =>
    `<button type="button" data-k="${k}" ${k === 'del' ? 'class="k2" aria-label="Delete"' : k === 'ok' ? 'class="k2" aria-label="Sign in"' : ''}>${k === 'del' ? '⌫' : k === 'ok' ? 'Enter' : k}</button>`).join('');
  drawDots();
}
const drawDots = () => { $('dots').innerHTML = [...Array(Math.max(6, pin.length))].map((_, i) => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join(''); };
function key(k) {
  $('perr').textContent = '';
  if (k === 'del') pin = pin.slice(0, -1);
  else if (k === 'ok') { signIn(); return; }
  else if (pin.length < 8) pin += k;
  drawDots();
}
$('pad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) key(b.dataset.k); });
document.addEventListener('keydown', (e) => {
  if ($('signin').hidden) return;
  if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); else if (e.key === 'Enter') key('ok');
});
async function signIn() {
  if (pin.length < 6) { $('perr').textContent = 'The PIN has 6 to 8 digits.'; return; }
  try { await api('/api/admin/login', { method: 'POST', body: { pin } }); pin = ''; drawDots(); await start(); }
  catch (e) { pin = ''; drawDots(); $('perr').textContent = e.message; }
}
function showSignin(msg) { $('app').hidden = true; $('signin').hidden = false; $('perr').textContent = msg || ''; pin = ''; drawPad(); }
$('logout').addEventListener('click', async () => { try { await api('/api/admin/logout', { method: 'POST' }); } catch {} showSignin(); });

// ---------- tabs ----------
const TABS = [['bookings', 'Bookings'], ['events', 'Events'], ['prices', 'Prices'], ['photos', 'Photos'], ['details', 'Salon details']];
function drawTabs() {
  const html = TABS.map(([id, n]) => `<a href="#${id}" data-t="${id}">${n}<span class="cnt" data-c="${id}"></span></a>`).join('');
  $('atabs').innerHTML = html; $('atabs2').innerHTML = html;
}
function route() {
  const t = TABS.some(([id]) => '#' + id === location.hash) ? location.hash.slice(1) : 'bookings';
  for (const s of document.querySelectorAll('.amain>section')) s.classList.toggle('on', s.dataset.t === t);
  for (const a of document.querySelectorAll('a[data-t]')) a.setAttribute('aria-current', a.dataset.t === t ? 'page' : 'false');
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
function counts() {
  const nb = D.bookings.filter((b) => b.status === 'new').length, ne = D.enquiries.filter((e) => e.status === 'new').length;
  for (const el of document.querySelectorAll('[data-c=bookings]')) el.textContent = nb ? ` ${nb}` : '';
  for (const el of document.querySelectorAll('[data-c=events]')) el.textContent = ne ? ` ${ne}` : '';
}

// ---------- replies (paste into Messenger, or send as a text) ----------
function bookingReply(b, status) {
  const what = b.items.map((i) => i.n).join(' + ');
  if (status === 'cancelled') return `Hi ${first(b.name)}! Sorry, we can't take your booking BN-${b.id} on ${dayName(b.day)} at ${time12(b.time)}. Would another time work for you?`;
  return `Hi ${first(b.name)}! Your booking BN-${b.id} is confirmed:\n${what}\n${dayName(b.day)} at ${time12(b.time)}\nTotal ${peso(b.total)}, pay at the salon with GCash, Maya or cash.\nSee you at Bow Nails!`;
}
function enquiryReply(e, status) {
  if (status === 'cancelled') return `Hi ${first(e.name)}! Thank you for your ${e.kindName.toLowerCase()} enquiry (EV-${e.id}). Sorry, ${dayName(e.day)} is fully booked. Would another date work for you?`;
  return `Hi ${first(e.name)}! Thank you for your ${e.kindName.toLowerCase()} enquiry (EV-${e.id}). ${dayName(e.day)} is available for ${e.guests} guests.\nEstimate: ${peso(e.estimate)} (${e.serviceName} for each guest).\nA deposit holds your slot. Shall we lock it in?`;
}
function replyPopup(title, text, contact) {
  modal(title, `<p class="small">Copy this and paste it into their chat in the Bow Nails Messenger inbox. You can change the words first.</p><textarea id="rtext" aria-label="Reply message"></textarea>`, [
    ...(isPhone(contact) ? [{ label: 'Text message', line: true, stay: true, href: 'sms:' + contact.replace(/[\s-]/g, '') + '?body=' + encodeURIComponent(text),
      onClick: (ev) => { ev.currentTarget.href = 'sms:' + contact.replace(/[\s-]/g, '') + '?body=' + encodeURIComponent($('rtext').value); } }] : []),
    { label: 'Close', line: true },
    { label: 'Open Messenger inbox', line: true, stay: true, href: INBOX },
    { label: 'Copy message', stay: true, onClick: async () => { try { await navigator.clipboard.writeText($('rtext').value); toast('Copied. Paste it in their Messenger chat.'); } catch { $('rtext').select(); toast('Press and hold to copy.'); } } },
  ]);
  $('rtext').value = text;
}

// ---------- bookings ----------
let bView = 'upcoming';
function drawBookings() {
  $('bfilter').innerHTML = [['upcoming', 'Upcoming'], ['new', 'Needs reply'], ['past', 'Past']].map(([k, n]) => `<button class="o" aria-pressed="${bView === k}" data-bv="${k}">${n}</button>`).join('');
  const list = D.bookings.filter((b) => bView === 'past' ? b.day < D.today : bView === 'new' ? b.status === 'new' : b.day >= D.today && b.status !== 'cancelled');
  if (bView === 'past') list.reverse();
  if (!list.length) { $('blist').innerHTML = `<p class="empty">${bView === 'new' ? 'All caught up. No bookings waiting for a reply.' : 'No bookings here yet.'}</p>`; return; }
  let html = '', day = '';
  for (const b of list) {
    if (b.day !== day) { day = b.day; html += `<h3 class="dayh">${b.day === D.today ? 'Today, ' : ''}${dayName(b.day)}</h3>`; }
    const items = b.items.map((i) => esc(i.n)).join(' + ');
    html += `<div class="bk"><div class="tm">${time12(b.time)}</div>
      <div><div class="nm">${esc(b.name)}<span class="pill ${b.status}">${statusName(b.status)}</span></div>
        <div class="it2">${items}${b.look ? ` <span class="small">(look: ${esc(b.look)})</span>` : ''}</div>
        <div class="ct small">BN-${b.id}${b.contact ? ' · ' + esc(b.contact) : ''}${b.onCalendar ? ' · on Google Calendar' : ''}</div>
        ${b.request ? `<div class="rq">${esc(b.request)}</div>` : ''}</div>
      <div class="tt">${peso(b.total)}</div>
      <div class="acts">${actions('bookings', b)}</div></div>`;
  }
  $('blist').innerHTML = html;
}
const statusName = (s) => ({ new: 'Needs reply', confirmed: 'Confirmed', done: 'Done', cancelled: 'Cancelled' })[s] || s;
function actions(kind, x) {
  const btn = (act, label) => `<button class="o" data-kind="${kind}" data-id="${x.id}" data-act="${act}">${label}</button>`;
  return [x.status === 'new' && btn('confirmed', 'Confirm'), x.status !== 'new' && x.status !== 'cancelled' && btn('reply', 'Message'),
    x.status === 'confirmed' && btn('done', kind === 'bookings' ? 'Mark done' : 'Event done'),
    x.status !== 'cancelled' && x.status !== 'done' && btn('cancelled', kind === 'bookings' ? 'Can’t take it' : 'Date not free'),
    (x.status === 'cancelled' || x.status === 'done') && btn('new', 'Undo')].filter(Boolean).join('');
}
async function act(kind, id, a) {
  const list = kind === 'bookings' ? D.bookings : D.enquiries, x = list.find((r) => r.id === id);
  if (!x) return;
  const code = (kind === 'bookings' ? 'BN-' : 'EV-') + id;
  const reply = (s) => replyPopup(s === 'cancelled' ? `Let ${first(x.name)} know` : `Reply to ${first(x.name)}`, kind === 'bookings' ? bookingReply(x, s) : enquiryReply(x, s), x.contact);
  if (a === 'reply') { reply(x.status); return; }
  if (a === 'cancelled' && !(await ask(`Can't take ${code}?`, `This marks ${first(x.name)}'s ${kind === 'bookings' ? 'booking' : 'enquiry'} as cancelled. You'll get a message to send them next.`, 'Yes, cancel it'))) return;
  try {
    await api(`/api/admin/${kind}/${id}`, { method: 'PATCH', body: { status: a } });
    x.status = a; drawBookings(); drawEvents(); counts();
    if (a === 'confirmed' || a === 'cancelled') reply(a); else toast(a === 'new' ? 'Moved back to Needs reply.' : 'Marked done.');
  } catch (e) { toast(e.message); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (b) { act(b.dataset.kind, Number(b.dataset.id), b.dataset.act); return; }
  const f = e.target.closest('[data-bv]'); if (f) { bView = f.dataset.bv; drawBookings(); return; }
  const g = e.target.closest('[data-ev]'); if (g) { eView = g.dataset.ev; drawEvents(); }
});

// ---------- event enquiries ----------
let eView = 'open';
function drawEvents() {
  $('efilter').innerHTML = [['open', 'Open'], ['all', 'All']].map(([k, n]) => `<button class="o" aria-pressed="${eView === k}" data-ev="${k}">${n}</button>`).join('');
  const list = D.enquiries.filter((e) => eView === 'all' || (e.status === 'new' || (e.status === 'confirmed' && e.day >= D.today)));
  if (!list.length) { $('elist').innerHTML = '<p class="empty">No event enquiries waiting.</p>'; return; }
  $('elist').innerHTML = list.map((e) => `<div class="bk"><div class="tm">${dayName(e.day)}</div>
    <div><div class="nm">${esc(e.name)}<span class="pill ${e.status}">${statusName(e.status)}</span></div>
      <div class="it2">${esc(e.kindName)} · ${e.guests} guests · ${esc(e.serviceName)} each${e.bride ? ' · bride treat' : ''}</div>
      <div class="ct small">EV-${e.id}${e.contact ? ' · ' + esc(e.contact) : ''}${e.onCalendar ? ' · on Google Calendar' : ''}</div>
      ${e.note ? `<div class="rq">${esc(e.note)}</div>` : ''}</div>
    <div class="tt">${peso(e.estimate)}</div>
    <div class="acts">${actions('enquiries', e)}</div></div>`).join('');
}

// ---------- prices ----------
const PRICE_GROUPS = [
  ['Nail services', [['rm', 'Regular manicure'], ['rp', 'Regular pedicure'], ['gm', 'UV gel manicure'], ['gp', 'UV gel pedicure'], ['biab', 'BIAB'], ['sg', 'Softgel extension'], ['pg', 'Polygel extension'],
    ['gro', 'Gel removal, our work'], ['grn', 'Gel removal, not our work'], ['bro', 'BIAB / extension removal, our work'], ['brn', 'BIAB / extension removal, not our work']]],
  ['Lash services', [['lc', 'Classic'], ['lcv', 'Classic, volume'], ['lce', 'Cat-eye'], ['lcev', 'Cat-eye, volume'], ['lh', 'Hybrid'], ['lhv', 'Hybrid, volume'], ['lv', 'Volume'], ['lvv', 'Volume, volume'],
    ['lw', 'Wispy'], ['lwv', 'Wispy, volume'], ['lp', 'Lash perm'], ['lpt', 'Lash perm with tint'], ['ll', 'Lash lift'], ['llt', 'Lash lift with tint'], ['lro', 'Lash removal, our work'], ['lrn', 'Lash removal, not our work']]],
  ['Spa services', [['cfs', 'Classic foot spa'], ['pfs', 'Premium foot spa'], ['fm', 'Foot massage'], ['hs', 'Hand spa'], ['hm', 'Hand massage'], ['hpa', 'Hand paraffin'], ['fpa', 'Foot paraffin'], ['pext', 'Extend paraffin']]],
  ['Packages', [['p1', 'Package 1'], ['p2', 'Package 2'], ['p3', 'Package 3'], ['p4', 'Package 4'], ['p5', 'Package 5'], ['p6', 'Package 6'], ['b1', 'Bestie 1'], ['b2', 'Bestie 2']]],
  ['Add-ons', [['acc', 'Accent'], ['fr', 'French tip'], ['mb', 'Marble'], ['ce', 'Cat-eye'], ['ch', 'Chrome'], ['bl', 'Makeup blush'], ['art', '3D art / nail art'],
    ['gems', 'Gems, small'], ['gemm', 'Gems, medium'], ['geml', 'Gems, large'], ['chs', 'Charms, small'], ['chb', 'Charms, big']]]];
const priceOk = (v) => /^\d+(\.\d{1,2})?(\/\d+(\.\d{1,2})?)?$/.test(v.trim());
function drawPrices() {
  $('plist').innerHTML = PRICE_GROUPS.map(([h, rows]) => `<div class="pg" data-g><h4>${h}</h4>${rows.map(([k, n]) =>
    `<label class="er" data-n="${esc(n.toLowerCase())}"><span>${esc(n)}</span><span class="pf"><input data-k="${k}" inputmode="decimal" value="${esc(D.prices[k] ?? '')}" aria-label="${esc(n)} price"></span></label>`).join('')}</div>`).join('');
}
function markPrice(inp) {
  const v = inp.value.trim();
  inp.classList.toggle('ch', v !== String(D.prices[inp.dataset.k] ?? ''));
  inp.classList.toggle('bad', !priceOk(v));
}
$('plist').addEventListener('input', (e) => { if (e.target.dataset.k) { markPrice(e.target); $('pmsg').textContent = ''; $('pmsg').className = 'msg'; } });
$('pfind').addEventListener('input', () => {
  const q = $('pfind').value.trim().toLowerCase();
  for (const r of document.querySelectorAll('.er')) r.style.display = !q || r.dataset.n.includes(q) ? '' : 'none';
  for (const g of document.querySelectorAll('[data-g]')) g.style.display = [...g.querySelectorAll('.er')].some((r) => r.style.display !== 'none') ? '' : 'none';
});
$('preset').addEventListener('click', async () => {
  if (!(await ask('Use the printed menu prices?', 'This fills in every price from the printed menu card. Nothing changes on the website until you tap Save prices.', 'Fill them in'))) return;
  for (const inp of document.querySelectorAll('#plist input')) { inp.value = D.defaults[inp.dataset.k] ?? ''; markPrice(inp); }
});
$('psave').addEventListener('click', async () => {
  const inputs = [...document.querySelectorAll('#plist input')];
  const bad = inputs.filter((i) => !priceOk(i.value));
  if (bad.length) { bad[0].focus(); $('pmsg').className = 'msg no'; $('pmsg').textContent = 'Some prices aren’t numbers. Use numbers only, like 430 or 10/100.'; return; }
  const changed = inputs.filter((i) => i.classList.contains('ch'));
  if (!changed.length) { $('pmsg').className = 'msg'; $('pmsg').textContent = 'No changes to save.'; return; }
  const prices = {};
  for (const i of changed) prices[i.dataset.k] = i.value.trim();
  try {
    const r = await api('/api/admin/prices', { method: 'PUT', body: { prices } });
    D.prices = r.prices; drawPrices(); $('pfind').dispatchEvent(new Event('input'));
    $('pmsg').className = 'msg ok'; $('pmsg').textContent = `Saved ${changed.length} price${changed.length === 1 ? '' : 's'}. The website shows them now.`;
  } catch (e) { $('pmsg').className = 'msg no'; $('pmsg').textContent = e.message; }
});

// ---------- photos ----------
let uGal = 'looks';
const queue = [];
function addonPills(name, sel) {
  return `<div class="opts">${[{ id: '', n: 'No add-on' }, ...D.addons].map((a) => `<button type="button" class="o" aria-pressed="${(sel || '') === a.id}" data-pill="${name}" data-v="${a.id}">${esc(a.n)}</button>`).join('')}</div>`;
}
function drawUpload() {
  $('ugal').innerHTML = [['looks', 'Looks'], ['events', 'Events']].map(([k, n]) => `<button type="button" class="o" aria-pressed="${uGal === k}" data-ug="${k}">${n}</button>`).join('');
  $('uqueue').innerHTML = queue.map((q, i) => `<div class="qi"><img src="${q.url}" alt="">
    <div><input data-qt="${i}" placeholder="${uGal === 'looks' ? 'Name of the look, like Rose chrome' : 'Caption, optional'}" value="${esc(q.title)}" maxlength="60">
      ${uGal === 'looks' ? addonPills('q' + i, q.addon) : ''}
      <div class="row" style="margin-top:8px"><button type="button" class="o" data-qx="${i}">Remove</button></div></div></div>`).join('')
    + (queue.length ? `<div class="row" style="margin-top:12px"><button class="btn" id="usend">Upload ${queue.length} photo${queue.length === 1 ? '' : 's'} to ${uGal === 'looks' ? 'Looks' : 'Events'}</button></div>` : '');
  if (!D.photoStorage) $('umsg').textContent = 'Photo storage isn’t connected yet, so uploads won’t work until it’s set up. The photos folder still works.';
}
// Shrink big phone photos before upload: max 1600 px, JPEG.
function shrink(file) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : no(new Error('Couldn’t read that photo.'))), 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error(`Couldn’t read ${file.name}. Try a JPEG or PNG.`)); };
    img.src = url;
  });
}
$('ufile').addEventListener('change', () => {
  for (const f of $('ufile').files) queue.push({ file: f, url: URL.createObjectURL(f), title: '', addon: '' });
  $('ufile').value = ''; $('umsg').textContent = ''; drawUpload();
});
document.querySelector('[data-t=photos]').addEventListener('input', (e) => {
  if (e.target.dataset.qt !== undefined) queue[Number(e.target.dataset.qt)].title = e.target.value;
});
document.querySelector('[data-t=photos]').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.ug) { uGal = t.dataset.ug; drawUpload(); return; }
  if (t.dataset.qx !== undefined) { const [q] = queue.splice(Number(t.dataset.qx), 1); URL.revokeObjectURL(q.url); drawUpload(); return; }
  if (t.dataset.pill) {
    const v = t.dataset.v, n = t.dataset.pill;
    if (n[0] === 'q') { queue[Number(n.slice(1))].addon = v; drawUpload(); }
    else { await savePhoto(Number(n.slice(1)), { addon: v || null }); }
    return;
  }
  if (t.id === 'usend') { upload(); return; }
  const id = Number(t.dataset.pid); if (!id) return;
  const p = D.photos.looks.concat(D.photos.events).find((x) => x.id === id);
  if (t.dataset.pa === 'hide') await savePhoto(id, { hidden: !p.hidden });
  if (t.dataset.pa === 'up' || t.dataset.pa === 'down') await movePhoto(id, t.dataset.pa === 'up' ? -1 : 1);
  if (t.dataset.pa === 'del' && (await ask('Delete this photo?', 'It comes off the website and can’t be brought back. To take it down for now, use Hide instead.', 'Delete'))) {
    try { await api('/api/admin/photos/' + id, { method: 'DELETE' }); await reload(); toast('Photo deleted.'); } catch (err) { toast(err.message); }
  }
});
document.querySelector('[data-t=photos]').addEventListener('change', (e) => {
  if (e.target.dataset.ptitle) savePhoto(Number(e.target.dataset.ptitle), { title: e.target.value });
});
async function upload() {
  const btn = $('usend'); btn.disabled = true;
  let done = 0;
  try {
    while (queue.length) {
      const q = queue[0];
      $('umsg').className = 'msg'; $('umsg').textContent = `Uploading ${done + 1} of ${done + queue.length}…`;
      const fd = new FormData();
      fd.append('file', await shrink(q.file), 'photo.jpg'); fd.append('gallery', uGal); fd.append('title', q.title.trim());
      if (uGal === 'looks' && q.addon) fd.append('addon', q.addon);
      await api('/api/admin/photos', { method: 'POST', body: fd });
      URL.revokeObjectURL(q.url); queue.shift(); done++;
    }
    $('umsg').className = 'msg ok'; $('umsg').textContent = `Uploaded ${done} photo${done === 1 ? '' : 's'}. They’re on the website now.`;
  } catch (e) { $('umsg').className = 'msg no'; $('umsg').textContent = e.message; }
  await reload();
}
async function savePhoto(id, patch) {
  try { await api('/api/admin/photos/' + id, { method: 'PATCH', body: patch }); await reload(); toast('Saved.'); } catch (e) { toast(e.message); }
}
async function movePhoto(id, dir) {
  const g = D.photos.looks.some((p) => p.id === id) ? 'looks' : 'events';
  const ids = D.photos[g].filter((p) => p.from === 'upload').map((p) => p.id), i = ids.indexOf(id), j = i + dir;
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  try { await api('/api/admin/photos/order', { method: 'POST', body: { ids } }); await reload(); } catch (e) { toast(e.message); }
}
function drawGalleries() {
  $('glist').innerHTML = [['looks', 'Looks'], ['events', 'Events']].map(([g, n]) => {
    const list = D.photos[g];
    const rows = list.map((p) => p.from === 'folder'
      ? `<div class="gi"><img src="${esc(p.src)}" alt="" loading="lazy"><div><b>${esc(p.title || 'No title')}</b> <span class="from">from the photos folder</span>
          <p class="small">To change or remove it, edit the photos folder on the computer and run Publish photos.</p></div></div>`
      : `<div class="gi${p.hidden ? ' off' : ''}"><img src="${esc(p.src)}" alt="" loading="lazy"><div>
          <input data-ptitle="${p.id}" value="${esc(p.title || '')}" placeholder="${g === 'looks' ? 'Name of the look' : 'Caption, optional'}" maxlength="60" aria-label="Title">
          ${g === 'looks' ? addonPills('p' + p.id, p.addon) : ''}
          <div class="row"><button class="o" data-pid="${p.id}" data-pa="up" aria-label="Move up">↑</button><button class="o" data-pid="${p.id}" data-pa="down" aria-label="Move down">↓</button>
            <button class="o" data-pid="${p.id}" data-pa="hide">${p.hidden ? 'Show on website' : 'Hide'}</button><button class="o" data-pid="${p.id}" data-pa="del">Delete</button></div></div></div>`).join('');
    return `<div class="gh"><h3>${n}</h3><span class="small">${list.length} photo${list.length === 1 ? '' : 's'}</span></div>${rows || `<p class="empty">No ${n.toLowerCase()} photos yet. The website shows sample pictures until you add some.</p>`}`;
  }).join('');
}

// ---------- salon details ----------
function drawDetails() {
  const d = D.details || {};
  $('dcal').textContent = D.calendar ? 'Google Calendar: on. New bookings and event enquiries are added to the Bow Nails calendar by themselves.' : 'Google Calendar: not set up yet. See the setup steps in the README.';
  $('dmessenger').value = d.messenger || ''; $('dphone').value = d.phone || ''; $('dhours').value = d.hours || ''; $('daddress').value = d.address || ''; $('dmap').value = d.mapUrl || '';
}
$('dform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = { messenger: $('dmessenger').value.trim(), phone: $('dphone').value.trim(), hours: $('dhours').value.trim(), address: $('daddress').value.trim(), mapUrl: $('dmap').value.trim() };
  if (body.messenger && !/^https:\/\//.test(body.messenger)) body.messenger = 'https://' + body.messenger.replace(/^\/+/, '');
  if (body.mapUrl && !/^https:\/\//.test(body.mapUrl)) body.mapUrl = 'https://' + body.mapUrl.replace(/^\/+/, '');
  try {
    const r = await api('/api/admin/details', { method: 'PUT', body });
    D.details = r.details; drawDetails();
    $('dmsg').className = 'msg ok'; $('dmsg').textContent = 'Saved. The website shows them now.';
  } catch (err) { $('dmsg').className = 'msg no'; $('dmsg').textContent = err.message; }
});

// ---------- start ----------
async function reload() {
  D = await api('/api/admin/data');
  drawBookings(); drawEvents(); drawGalleries(); drawUpload(); counts();
}
async function start() {
  D = await api('/api/admin/data');
  $('signin').hidden = true; $('app').hidden = false;
  drawTabs(); drawBookings(); drawEvents(); drawPrices(); drawUpload(); drawGalleries(); drawDetails(); counts(); route();
  if (!(D.details && D.details.messenger)) toast('Add your Messenger link in Salon details so bookings come to Messenger.');
}
// Refresh the lists every 2 minutes so new bookings show up.
setInterval(() => { if (!$('app').hidden && !$('modal').classList.contains('on') && !queue.length) reload().catch(() => {}); }, 120000);
drawPad();
start().catch(() => showSignin());
})();
