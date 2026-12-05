// Bow Nails Beauty Bar — public site. Prices, photos and salon details come from /api/site;
// the menu card below is only the fallback while that loads.
{
const $ = (id) => document.getElementById(id);
const peso = (n) => '₱' + Number(n).toLocaleString('en-PH');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const B = '<span class="best">Best seller</span>';

let P = {}, SVC = [], ADD = [], PHOTOS = { looks: [], events: [] }, DETAILS = {}, HOURS = { open: 10, close: 21 };
const num = (k) => (typeof P[k] === 'number' ? P[k] : 0);
const show = (k) => (P[k] === undefined ? '' : typeof P[k] === 'number' ? peso(P[k]) : '₱' + esc(P[k]));

const MENU = [
  { h: 'Nail services', rows: [
    { n: 'Regular manicure', k: ['rm'] }, { n: 'Regular pedicure', k: ['rp'] },
    { n: 'UV gel manicure', best: 1, k: ['gm'] }, { n: 'UV gel pedicure', k: ['gp'] },
    { n: 'BIAB (builder in a bottle)', k: ['biab'] }, { n: 'Softgel extension', best: 1, k: ['sg'] }, { n: 'Polygel extension', d: 'With plain gel polish', k: ['pg'] },
    { s: 'Removal' }, { n: 'Gel removal', d: 'Our work · not our work', k: ['gro', 'grn'] },
    { n: 'BIAB / extension removal', d: 'Our work · not our work', k: ['bro', 'brn'] }] },
  { h: 'Lash services', cols: ['Classic', 'Volume'], rows: [
    { s: 'Eyelash extension' }, { n: 'Classic', k: ['lc', 'lcv'] }, { n: 'Cat-eye', best: 1, k: ['lce', 'lcev'] }, { n: 'Hybrid', k: ['lh', 'lhv'] }, { n: 'Volume', k: ['lv', 'lvv'] }, { n: 'Wispy', k: ['lw', 'lwv'] },
    { s: 'Lift and perm', cols: ['Plain', 'With tint'] }, { n: 'Lash perm', k: ['lp', 'lpt'] }, { n: 'Lash lift', best: 1, k: ['ll', 'llt'] },
    { n: 'Lash removal', d: 'Our work · not our work', k: ['lro', 'lrn'] }] },
  { h: 'Spa services', rows: [
    { n: 'Classic foot spa', k: ['cfs'] }, { n: 'Premium foot spa', best: 1, k: ['pfs'] }, { n: 'Foot massage', k: ['fm'] }, { n: 'Hand spa', k: ['hs'] }, { n: 'Hand massage', k: ['hm'] },
    { s: 'Paraffin' }, { n: 'Hand paraffin', k: ['hpa'] }, { n: 'Foot paraffin', best: 1, k: ['fpa'] }, { n: 'Extend paraffin', d: 'Hand to arm, or foot to knee', k: ['pext'] }] },
  { h: 'Packages', rows: [
    { n: 'Package 1', d: 'Classic foot spa + basic pedicure', k: ['p1'] }, { n: 'Package 2', d: 'Classic foot spa + basic mani pedi', k: ['p2'] },
    { n: 'Package 3', d: 'Classic foot spa + basic pedi + foot paraffin', k: ['p3'] }, { n: 'Package 4', d: 'UV gel mani + UV gel pedi', k: ['p4'] },
    { n: 'Package 5', d: 'Premium foot spa + UV gel mani pedi', k: ['p5'] }, { n: 'Package 6', d: 'Classic eyelash ext + basic mani pedi', k: ['p6'] }] },
  { h: 'Add-ons', addons: 1, rows: [{ n: 'Accent', k: ['acc'] }, { n: 'French tip', k: ['fr'] }, { n: 'Marble', k: ['mb'] }, { n: 'Cat-eye', k: ['ce'] }, { n: 'Chrome', k: ['ch'] }, { n: 'Makeup blush', k: ['bl'] }, { n: '3D art / nail art', k: ['art'] },
    { n: 'Gems, small', k: ['gems'] }, { n: 'Gems, medium', k: ['gemm'] }, { n: 'Gems, large', k: ['geml'] }, { n: 'Charms, small', k: ['chs'] }, { n: 'Charms, big', k: ['chb'] }] },
  { h: 'Bestie packages', bestie: 1, rows: [
    { n: 'Bestie 1', d: 'UV gel mani pedi + premium foot spa + classic eyelash', k: ['b1'] },
    { n: 'Bestie 2', d: 'Softgel extension + classic eyelash + premium foot spa + UV gel pedicure', k: ['b2'] }] }];
const colh = (c) => (c ? `<span class="colh">${c.map((x) => `<span>${x}</span>`).join('')}</span>` : '');
function renderMenu() {
  $('menulist').innerHTML = MENU.map((g) => {
    let body = g.rows.map((r) => r.s ? `<div class="subh"><p>${r.s}</p>${colh(r.cols)}</div>`
      : `<div class="it"><div class="n">${r.n}${r.best ? B : ''}${r.d ? `<small>${r.d}</small>` : ''}</div><div class="p">${r.k.map((k) => `<span>${show(k)}</span>`).join('')}</div></div>`).join('');
    if (g.addons) body = `<div class="addons">${body}</div>`;
    return `<div class="grp${g.bestie ? ' bestie' : ''}"><h3>${g.h}${colh(g.cols)}</h3>${body}</div>`;
  }).join('');
  $('s1').textContent = P.rm !== undefined ? 'from ' + peso(num('rm')) : '';
  $('s2').textContent = P.gm !== undefined ? peso(num('gm')) + ', a best seller' : '';
  $('s3').textContent = P.lc !== undefined ? 'from ' + peso(num('lc')) : '';
}

// ---------- looks ----------
// Shown only until real photos are added (photos/looks folder or Admin → Photos).
const SAMPLE_LOOKS = [
  { title: 'Milk bath', d: 'Sheer milky pink, UV gel', addon: null, bg: '#fbeef1', c: ['#f8dfe6'] },
  { title: 'Rose chrome', d: 'Soft pink with chrome', addon: 'ch', bg: '#f8e6ec', c: ['linear-gradient(160deg,#fff 0%,#eab9cb 45%,#f9e7ee 100%)'] },
  { title: 'Modern French', d: 'Nude base, micro French tip', addon: 'fr', bg: '#fbf1ea', c: ['linear-gradient(#fff 0 22%,#efd8cb 22%)'] },
  { title: 'Blush cat-eye', d: 'Pink shimmer that moves', addon: 'ce', bg: '#f6e8f0', c: ['radial-gradient(ellipse at 45% 35%,#fff,#e9a9c4 45%,#c9709a 90%)'] },
  { title: 'Soft marble', d: 'Milky white with pink veins', addon: 'mb', bg: '#f9f0f3', c: ['linear-gradient(135deg,#fdf6f8 30%,#f1b8cd 34%,#fdf6f8 40%,#fdf6f8 62%,#f6cada 66%,#fdf6f8 70%)'] },
  { title: 'Little bow', d: 'Milky white with a hand-painted bow', addon: 'art', bg: '#fdf0f4', c: ['#fdf6f8', '#fdf6f8', 'radial-gradient(circle at 50% 55%,#e27ca6 0 18%,#fdf6f8 20%)', '#fdf6f8', '#fdf6f8'] }];
const HT = [54, 68, 74, 70, 50];
const nails = (l, k = 1) => HT.map((h, i) => `<i class="nail" style="height:${h * k}%;background:${l.c[i % l.c.length]}"></i>`).join('');
const looks = () => (PHOTOS.looks.length ? PHOTOS.looks : SAMPLE_LOOKS);
const lookThumb = (l, small) => (l.src ? `<img src="${esc(l.src)}" alt="${esc(l.title)}" loading="lazy">` : `<span class="tile" style="background:${l.bg}${small ? ';padding:8px;gap:3px' : ''}">${nails(l, small ? 0.8 : 1)}</span>`);
const addonName = (k) => ADD.find((a) => a.id === k)?.n;

// ---------- booking ----------
const CATS = ['Nails', 'Lashes', 'Spa', 'Packages'];
const st = { cat: 'Nails', svc: new Set(['gm']), add: new Set(), day: 0, slot: null, look: null, sending: false };
const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmt = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return ((H + 11) % 12 + 1) + ':' + String(M).padStart(2, '0') + (H < 12 ? ' AM' : ' PM'); };
const hhmm = (h) => String(Math.floor(h)).padStart(2, '0') + ':' + (h % 1 ? '30' : '00');
const pick = () => [...st.svc].map((id) => SVC.find((s) => s.id === id)).filter(Boolean);
const adds = () => [...st.add].map((id) => ADD.find((a) => a.id === id)).filter(Boolean);
const mins = () => pick().reduce((a, s) => a + s.m, 0) + (st.add.size ? 15 : 0);
const price = () => pick().reduce((a, s) => a + num(s.id), 0) + adds().reduce((a, x) => a + num(x.id), 0);
const dur = (m) => ((Math.floor(m / 60) ? Math.floor(m / 60) + ' h ' : '') + (m % 60 ? (m % 60) + ' min' : '')).trim();
const longDay = (d) => d.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });

function draw() {
  $('cats').innerHTML = CATS.map((c) => { const n = SVC.filter((s) => s.c === c && st.svc.has(s.id)).length; return `<button class="o" data-c="${c}" aria-pressed="${st.cat === c}">${c}${n ? ' · ' + n : ''}</button>`; }).join('');
  $('svc').innerHTML = SVC.filter((s) => s.c === st.cat).map((s) => `<button class="o" data-s="${s.id}" aria-pressed="${st.svc.has(s.id)}">${esc(s.n)}<span class="pr">${show(s.id)}</span></button>`).join('');
  const L = st.look;
  $('lk').innerHTML = L ? `<div class="look">${lookThumb(L, true)}<span>Look: ${esc(L.title)}</span><button id="rml">Remove</button></div>` : '';
  $('adds').innerHTML = ADD.map((a) => `<button class="o" data-a="${a.id}" aria-pressed="${st.add.has(a.id)}">${esc(a.n)}<span class="pr">${show(a.id)}</span></button>`).join('');
  $('days').innerHTML = days.map((d, i) => `<button class="o day" data-d="${i}" aria-pressed="${st.day === i}"><small>${i === 0 ? 'Today' : d.toLocaleDateString('en-PH', { weekday: 'short' })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', { month: 'short' })}</small></button>`).join('');
  const d = days[st.day], now = new Date(), out = [];
  if (st.svc.size) for (let h = HOURS.open; h + mins() / 60 <= HOURS.close; h += 0.5) {
    if (st.day === 0 && h <= now.getHours() + now.getMinutes() / 60 + 0.5) continue;
    out.push(h);
  }
  if (st.slot != null && !out.includes(st.slot)) st.slot = null;
  if (st.slot == null && out.length) st.slot = out[0];
  $('slots').innerHTML = out.map((h) => `<button class="o" data-h="${h}" aria-pressed="${st.slot === h}">${fmt(h)}</button>`).join('');
  $('hint').textContent = !st.svc.size ? 'Choose a service to see open times.' : !out.length ? 'No times left that day. Try the next one.' : 'Times fit your appointment (about ' + dur(mins()) + ') before closing.';
  const items = [...pick().map((s) => ({ n: s.n, id: s.id, k: 's' })), ...adds().map((a) => ({ n: a.n, id: a.id, k: 'a' }))];
  $('rows').innerHTML = items.length ? items.map((i) => `<div class="srow"><span>${esc(i.n)}<button data-x="${i.k}:${i.id}" aria-label="Remove ${esc(i.n)}">remove</button></span><span>${show(i.id)}</span></div>`).join('') + (L ? `<div class="srow"><span>Look: ${esc(L.title)}</span><span></span></div>` : '') : '<p class="hint">Nothing chosen yet.</p>';
  $('tot').textContent = peso(price());
  $('when').textContent = st.slot != null ? longDay(d) + ', ' + fmt(st.slot) + ' · about ' + dur(mins()) : '';
  $('go').disabled = st.sending || !(st.svc.size && st.slot != null);
  $('gal').innerHTML = looks().map((l, i) => `<div class="card"><div class="tile${l.src ? ' ph' : ''}" style="${l.src ? '' : 'background:' + l.bg}">${l.src ? `<img src="${esc(l.src)}" alt="${esc(l.title)}" loading="lazy">` : nails(l)}</div><h3>${esc(l.title)}</h3><p>${esc(l.d || (l.addon ? 'UV gel with ' + (addonName(l.addon) || '').toLowerCase() : 'UV gel manicure'))} · ${peso(num('gm') + (l.addon ? num(l.addon) : 0))}</p><button data-l="${i}">${st.look && st.look.title === l.title ? 'In your booking' : 'Book this look'}</button></div>`).join('');
}

// ---------- Messenger hand-off ----------
// Facebook only lets the salon reply once the customer has messaged the page, so the customer sends first.
// m.me doesn't always fill in the text, so the message is also copied for pasting.
function messengerBlock(el, message, opened) {
  const link = msgrLink(), href = msgrHref(message);
  el.innerHTML = `<p class="small" style="text-align:center">${link ? (opened ? 'We opened Messenger with your booking. Tap Send there and we’ll confirm your seat. Didn’t open? Use the button below.' : 'Last step: send this to us on Messenger so we can confirm your seat.') : 'We’ll message or text you to confirm.'}</p>
    <pre id="${el.id}t"></pre>
    ${link ? `<a class="btn" id="${el.id}go" href="${esc(href)}" target="_blank" rel="noopener">Open Messenger</a>` : ''}
    <button class="btn line" id="${el.id}cp" type="button">Copy message</button>
    <p class="small" id="${el.id}ok" style="text-align:center">${link ? 'If the chat opens empty, tap Paste and send. The message is already copied.' : ''}</p>`;
  $(el.id + 't').textContent = message;
  const copy = async () => { try { await navigator.clipboard.writeText(message); $(el.id + 'ok').textContent = link ? 'Message copied. If the chat opens empty, tap Paste and send.' : 'Message copied.'; } catch { $(el.id + 'ok').textContent = ''; } };
  $(el.id + 'cp').addEventListener('click', copy);
  if (link) $(el.id + 'go').addEventListener('click', copy);
}

const msgrLink = () => (/^https:\/\//.test(DETAILS.messenger || '') ? DETAILS.messenger : '');
const msgrHref = (message) => { const l = msgrLink(); return l ? l + (l.includes('?') ? '&' : '?') + 'text=' + encodeURIComponent(message) : ''; };

// One tap: save the booking, then open the salon's Messenger with the booking already written.
async function sendBooking() {
  const name = $('bname').value.trim(), contact = $('bcontact').value.trim();
  $('bname').classList.toggle('bad', name.length < 2);
  if (name.length < 2) { $('berr').textContent = 'Please add your name.'; $('bname').focus(); return; }
  const d = days[st.day], req = $('breq').value.trim();
  // Open the tab now, while the tap still counts, so phones don't block it. It's pointed at Messenger once saved.
  const tab = msgrLink() ? window.open('', '_blank') : null;
  st.sending = true; $('go').disabled = true; $('go').textContent = 'Sending…'; $('berr').textContent = '';
  try {
    const res = await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      day: iso(d), time: hhmm(st.slot), services: [...st.svc], addons: [...st.add], look: st.look ? st.look.title : '', request: req, name, contact, website: $('bweb').value }) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(r.error || 'Couldn’t send your booking. Please try again.');
    const lines = [...pick().map((s) => s.n), ...adds().map((a) => a.n)].join(' + ');
    const msg = `Hi Bow Nails! I'd like to book (BN-${r.id}).\n${lines}${st.look ? ' (look: ' + st.look.title + ')' : ''}\n${longDay(d)} at ${fmt(st.slot)}\nTotal: ${peso(r.total)}\nName: ${name}${contact ? '\nMobile: ' + contact : ''}${req ? '\nRequest: ' + req : ''}`;
    try { await navigator.clipboard.writeText(msg); } catch {}
    if (tab) tab.location.href = msgrHref(msg);
    $('dtxt').textContent = `${longDay(d)} at ${fmt(st.slot)}. Total ${peso(r.total)}, paid at the salon.`;
    messengerBlock($('dmsgr'), msg, !!tab);
    $('box').style.display = 'none'; $('done').classList.add('on');
  } catch (e) { if (tab) tab.close(); $('berr').textContent = e.message; }
  st.sending = false; $('go').textContent = goLabel(); draw();
}
const goLabel = () => (msgrLink() ? 'Book on Messenger' : 'Confirm booking');

// ---------- events ----------
const ART = {
  shower: '<svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice"><rect width="300" height="150" fill="#fde3ec"/><path d="M0 30 Q75 70 150 30 T300 30" stroke="#f8a8c6" stroke-width="2" fill="none"/>' + [30, 70, 110, 150, 190, 230, 270].map((x, i) => `<path d="M${x - 9} ${44 + (i % 2 ? 6 : 0)} L${x + 9} ${44 + (i % 2 ? 6 : 0)} L${x} ${64 + (i % 2 ? 6 : 0)}Z" fill="${['#fff', '#f8a8c6', '#fdeadf'][i % 3]}"/>`).join('') + '<g transform="translate(150 100)"><path d="M0 0 C-22 -26 -50 -20 -48 2 C-46 22 -20 18 0 0Z M0 0 C22 -26 50 -20 48 2 C46 22 20 18 0 0Z" fill="#e27ca6"/><path d="M-3 3 L-18 34 L-8 31 L-4 38 L2 6Z M3 3 L18 34 L8 31 L4 38 L-2 6Z" fill="#cf6592"/><circle r="8" fill="#cf6592"/></g></svg>',
  party: '<svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice"><rect width="300" height="150" fill="#fdeee4"/>' + [[90, 70, 30, '#f8a8c6'], [140, 56, 34, '#fff'], [192, 74, 28, '#f6c3a8']].map(([x, y, r, c]) => `<line x1="${x}" y1="${y + r}" x2="150" y2="150" stroke="#e8b9a8" stroke-width="1.5"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.85}" ry="${r}" fill="${c}"/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.4}" rx="${r * 0.15}" ry="${r * 0.25}" fill="#fff" opacity=".7"/>`).join('') + [[40, 30], [260, 40], [60, 120], [250, 115], [220, 20], [30, 80]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${3 + i % 3}" fill="${['#e27ca6', '#f6a98e', '#d9c8ec'][i % 3]}"/>`).join('') + '</svg>',
  entourage: '<svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice"><rect width="300" height="150" fill="#f6eef7"/><g fill="none" stroke="#e27ca6" stroke-width="2.5"><circle cx="138" cy="84" r="26"/><circle cx="164" cy="84" r="26" stroke="#d9a5c0"/></g><path d="M151 50 l6 -10 l6 10 l-6 6Z" fill="#fff" stroke="#e27ca6" stroke-width="1.5"/>' + [[60, 40], [240, 50], [80, 115], [225, 110], [40, 80], [265, 85]].map(([x, y], i) => `<path d="M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6}Z" fill="${i % 2 ? '#f8a8c6' : '#d9c8ec'}"/>`).join('') + '</svg>' };
const EV = [
  { id: 'shower', n: 'Bridal shower', tag: 'Most requested', meta: 'Best for 6 to 15 guests', inc: ['A corner set up just for your group', 'Matching blush or nude palette for everyone', 'The bride gets a Bestie package treat', 'Room for balloons and photos'], g: 'gm', b: 'b1' },
  { id: 'party', n: 'Birthday and barkada', meta: 'Best for 4 to 12 guests', inc: ['Sit side by side with your friends', 'Mix and match nails, lashes or foot spa', 'Accent nail for everyone in a party colour', 'Bring your own cake'], g: 'p2', b: 'none' },
  { id: 'entourage', n: 'Bride and entourage', meta: 'Wedding week, morning slots', inc: ['Softgel set and lashes for the bride', 'Gel manicure for each bridesmaid', 'Early opening on request', 'Touch-ups the day before'], g: 'gm', b: 'b2' }];
const GSVC = ['gm', 'p2', 'p4', 'p5', 'sg', 'lc'];
const BR = [{ id: 'none', n: 'Same as guests' }, { id: 'b1', n: 'Bestie 1' }, { id: 'b2', n: 'Bestie 2' }];
const ev = { type: 'shower', g: 'gm', b: 'b1', sending: false };
const svcName = (id) => SVC.find((s) => s.id === id)?.n || id;
function eventTotal() {
  let g = parseInt($('eguests').value, 10); if (!(g > 0)) g = 1;
  const bp = ev.b === 'none' ? 0 : num(ev.b), others = bp ? g - 1 : g;
  return { g, bp, others, total: others * num(ev.g) + bp };
}
function drawEvents() {
  $('pk').innerHTML = EV.map((p) => `<div class="pkg${p.tag ? ' star' : ''}"><div class="art">${ART[p.id]}${p.tag ? `<span class="tag">${p.tag}</span>` : ''}</div><div class="body"><h3>${p.n}</h3><div class="meta">${p.meta}</div><ul>${p.inc.map((i) => `<li>${i}</li>`).join('')}</ul><button class="o" data-e="${p.id}" aria-pressed="${ev.type === p.id}">${ev.type === p.id ? 'Selected' : 'Get an estimate'}</button></div></div>`).join('');
  $('etype').innerHTML = EV.map((p) => `<button type="button" class="o" data-e="${p.id}" aria-pressed="${ev.type === p.id}">${p.n}</button>`).join('');
  $('egsvc').innerHTML = GSVC.map((id) => `<button type="button" class="o" data-eg="${id}" aria-pressed="${ev.g === id}">${esc(svcName(id))}<span class="pr">${show(id)}</span></button>`).join('');
  $('ebride').innerHTML = BR.map((b) => `<button type="button" class="o" data-eb="${b.id}" aria-pressed="${ev.b === b.id}">${b.n}${b.id !== 'none' ? `<span class="pr">${show(b.id)}</span>` : ''}</button>`).join('');
  const t = eventTotal(), bn = BR.find((b) => b.id === ev.b).n;
  $('etot').textContent = peso(t.total);
  $('ebreak').textContent = t.bp ? `${t.others} guest${t.others === 1 ? '' : 's'} × ${svcName(ev.g)} ${peso(num(ev.g))} + ${bn} for the bride ${peso(t.bp)}. Add-ons extra.` : `${t.g} guest${t.g === 1 ? '' : 's'} × ${svcName(ev.g)} ${peso(num(ev.g))}. Add-ons extra.`;
}
async function sendEnquiry(e) {
  e.preventDefault();
  if (ev.sending) return;
  const n = $('ename').value.trim(), ph = $('ephone').value.trim(), dt = $('edate').value;
  const miss = [!dt && 'a date', n.length < 2 && 'your name'].filter(Boolean);
  if (miss.length) { $('eerr').textContent = 'Please add ' + miss.join(' and ') + '.'; return; }
  const tab = msgrLink() ? window.open('', '_blank') : null;
  ev.sending = true; $('esend').disabled = true; $('esend').textContent = 'Sending…'; $('eerr').textContent = '';
  try {
    const t = eventTotal();
    const res = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      kind: ev.type, day: dt, guests: t.g, guestService: ev.g, bride: ev.b, name: n, contact: ph, note: $('enote').value.trim(), website: $('eweb').value }) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(r.error || 'Couldn’t send your enquiry. Please try again.');
    const E = EV.find((p) => p.id === ev.type), [y, m, dd] = dt.split('-').map(Number), D = new Date(y, m - 1, dd);
    $('edtxt').textContent = `${E.n} for ${t.g} guests on ${longDay(D)}, estimated ${peso(r.estimate)}.`;
    const note = $('enote').value.trim();
    const msg = `Hi Bow Nails! I'd like to ask about an event (EV-${r.id}).\n${E.n} for ${t.g} guests on ${longDay(D)}\nGuests: ${svcName(ev.g)}${ev.b !== 'none' ? '\nBride: ' + BR.find((b) => b.id === ev.b).n : ''}\nEstimate: ${peso(r.estimate)}\nName: ${n}${ph ? '\nMobile: ' + ph : ''}${note ? '\nNote: ' + note : ''}`;
    try { await navigator.clipboard.writeText(msg); } catch {}
    if (tab) tab.location.href = msgrHref(msg);
    messengerBlock($('emsgr'), msg, !!tab);
    $('ef').style.display = 'none'; $('edone').classList.add('on');
  } catch (err) { if (tab) tab.close(); $('eerr').textContent = err.message; }
  ev.sending = false; $('esend').disabled = false; $('esend').textContent = msgrLink() ? 'Send on Messenger' : 'Send enquiry';
}

// ---------- event photos ----------
const hand = (x, y, s, c, bow) => { let o = `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-40 120 C-44 60 -38 20 -30 0 L32 0 C42 24 46 70 42 120Z" fill="#f3cdb8"/><path d="M-30 0 C-30 -20 -12 -22 -12 0Z M-10 -2 C-10 -32 10 -32 10 -2Z M12 0 C12 -26 30 -26 30 2Z" fill="#f3cdb8"/>`;
  [[-21, -8], [0, -20], [21, -14]].forEach(([nx, ny], i) => { o += `<rect x="${nx - 6}" y="${ny - 8}" width="12" height="18" rx="6" fill="${c}"/><rect x="${nx - 3}" y="${ny - 5}" width="3" height="8" rx="1.5" fill="#fff" opacity=".6"/>`; if (bow && i === 1) o += `<path d="M${nx} ${ny} c-3 -4 -7 -3 -6 0 c0 3 4 2 6 0Z M${nx} ${ny} c3 -4 7 -3 6 0 c0 3 -4 2 -6 0Z" fill="#e27ca6"/>`; }); return o + '</g>'; };
const spk = (x, y, r, c) => `<path d="M${x} ${y - r} L${x + r * 0.27} ${y - r * 0.27} L${x + r} ${y} L${x + r * 0.27} ${y + r * 0.27} L${x} ${y + r} L${x - r * 0.27} ${y + r * 0.27} L${x - r} ${y} L${x - r * 0.27} ${y - r * 0.27}Z" fill="${c}"/>`;
const bal = (x, y, r, c) => `<path d="M${x} ${y + r} q-6 30 4 60" stroke="#e8b9a8" stroke-width="1.5" fill="none"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.86}" ry="${r}" fill="${c}"/><ellipse cx="${x - r * 0.32}" cy="${y - r * 0.38}" rx="${r * 0.14}" ry="${r * 0.24}" fill="#fff" opacity=".65"/>`;
const SAMPLE_EVENTS = [
  { title: 'Matching blush sets', d: 'The bride and her girls', svg: '<rect width="600" height="400" fill="#fde3ec"/><circle cx="300" cy="420" r="260" fill="#fbd0df"/>' + [90, 195, 300, 405, 510].map((x, i) => hand(x, 250 + (i === 2 ? -20 : Math.abs(i - 2) * 10), 1.35, i === 2 ? '#fff4f8' : '#f4b7cc', i === 2)).join('') + spk(70, 70, 14, '#fff') + spk(540, 90, 10, '#fff') },
  { title: 'Balloon corner', d: 'Room for photos', svg: '<rect width="600" height="400" fill="#fff1ec"/>' + [[200, 150, 70, '#f8a8c6'], [300, 120, 80, '#fff'], [400, 160, 66, '#f6c3a8'], [250, 230, 56, '#fbd0df'], [360, 240, 60, '#f8a8c6']].map((a) => bal(...a)).join('') },
  { title: 'The bride’s softgel set', d: 'Milky white with a little bow', svg: '<rect width="600" height="400" fill="#fdf0f4"/><circle cx="300" cy="200" r="150" fill="#fbe3ec"/>' + hand(300, 250, 2.6, '#fff4f8', true) },
  { title: 'Bring your own cake', d: 'We save a table for it', svg: '<rect width="600" height="400" fill="#fff6f1"/><rect x="0" y="290" width="600" height="110" fill="#fde3ec"/><ellipse cx="300" cy="292" rx="150" ry="18" fill="#fff"/><rect x="220" y="190" width="160" height="96" rx="10" fill="#fff"/><rect x="220" y="190" width="160" height="22" rx="10" fill="#f8a8c6"/><rect x="245" y="130" width="110" height="64" rx="10" fill="#fff"/><rect x="245" y="130" width="110" height="18" rx="9" fill="#f8a8c6"/>' + bal(90, 150, 40, '#fbd0df') + bal(520, 160, 36, '#f8a8c6') }];
const SHAPES = ['w2 h2', '', 'h2', '', '', 'w2'];
let SC = [], cur = 0;
const pic = (s) => (s.src ? `<img src="${esc(s.src)}" alt="${esc(s.title)}" loading="lazy">` : `<svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s.svg}</svg>`);
function drawMosaic() {
  SC = PHOTOS.events.length ? PHOTOS.events : SAMPLE_EVENTS;
  $('mos').innerHTML = SC.map((s, i) => `<button class="ph ${SHAPES[i % SHAPES.length]}" data-ph="${i}" aria-label="${esc(s.title || 'Event photo')}: open larger">${pic(s)}${s.title ? `<span>${esc(s.title)}</span>` : ''}</button>`).join('');
  $('mosnote').textContent = PHOTOS.events.length ? '' : 'Illustrations until our event photos are added.';
}
const openLb = (i) => { cur = (i + SC.length) % SC.length; const s = SC[cur]; $('lbpic').innerHTML = pic(s); $('lbt').textContent = s.title || ''; $('lbd').textContent = s.d || ''; $('lb').classList.add('on'); $('lbx').focus(); };
const closeLb = () => $('lb').classList.remove('on');
$('lb').addEventListener('click', (e) => { e.stopPropagation(); if (e.target.id === 'lb' || e.target.closest('#lbx')) closeLb(); else if (e.target.closest('#lbn')) openLb(cur + 1); else if (e.target.closest('#lbp')) openLb(cur - 1); });

// ---------- who's in today (from the time clock) ----------
const hm12 = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(v || ''); if (!m) return ''; const H = +m[1]; return ((H + 11) % 12 + 1) + (m[2] !== '00' ? ':' + m[2] : '') + (H < 12 ? ' AM' : ' PM'); };
async function loadIn() {
  try {
    const r = await fetch('/api/whos-in'); const d = await r.json();
    if (!d.ok) throw 0;
    const html = `<h3><span class="live${d.staff.length ? '' : ' off'}"></span>In today</h3><div class="inlist">${d.staff.length ? d.staff.map((p) => `<span class="who"><i>${esc(p.name.charAt(0))}</i><span>${esc(p.name)} <small>${p.shift === 'closing' ? 'Closing' : 'Opening'}${p.until ? ' · until ' + hm12(p.until) : ''}</small></span></span>`).join('') : '<span class="small">No one has punched in yet today. We open at 10 AM.</span>'}</div>`;
    for (const id of ['inhome', 'inbook']) { $(id).innerHTML = html; $(id).hidden = false; }
  } catch { for (const id of ['inhome', 'inbook']) $(id).hidden = true; }
  setTimeout(loadIn, 120000);
}

// ---------- footer ----------
function drawDetails() {
  $('fhours').textContent = DETAILS.hours || 'Monday to Sunday, 10:00 AM – 9:00 PM';
  const c = [];
  if (/^https:\/\//.test(DETAILS.messenger || '')) c.push(`<a href="${esc(DETAILS.messenger)}" target="_blank" rel="noopener">Message us on Messenger</a>`);
  if (DETAILS.phone) c.push(`Call or text: <a href="tel:${esc(DETAILS.phone.replace(/[^\d+]/g, ''))}">${esc(DETAILS.phone)}</a>`);
  $('fcontact').innerHTML = c.join('<br>') || 'Message us on Facebook';
  const a = [];
  if (DETAILS.address) a.push(esc(DETAILS.address));
  if (/^https:\/\//.test(DETAILS.mapUrl || '')) a.push(`<a href="${esc(DETAILS.mapUrl)}" target="_blank" rel="noopener">Open in Maps</a>`);
  $('faddr').innerHTML = a.join('<br>') || 'Ask us on Messenger';
}

// ---------- pages ----------
const PAGES = [['home', 'Home'], ['menu', 'Menu'], ['book', 'Book'], ['looks', 'Looks'], ['events', 'Events']];
const navHTML = PAGES.map(([id, n]) => `<a href="#${id}" data-nav="${id}">${n}</a>`).join('');
$('links').innerHTML = navHTML; $('tabs').innerHTML = navHTML;
$('go3').innerHTML = [['menu', 'The menu', 'Nails, lashes, spa and Bestie packages, with every price.', ART.party], ['looks', 'This season’s looks', 'Pick a look and it drops straight into your booking.', ART.entourage], ['events', 'Bridal showers', 'Packages, event photos and an instant estimate.', ART.shower]]
  .map(([h, t, p, a]) => `<a class="goc" href="#${h}"><div class="art">${a}</div><div class="t"><h3>${t}</h3><p>${p}</p><span class="more">Open ${t.toLowerCase()} →</span></div></a>`).join('');
function route() {
  const h = (location.hash || '').slice(1);
  if (h === 'visit') { $('visit').scrollIntoView(); return; }
  const id = PAGES.some((p) => p[0] === h) ? h : 'home';
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.dataset.v === id));
  document.querySelectorAll('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === id ? 'page' : 'false'));
  const t = document.querySelector(`#tabs [data-nav="${id}"]`); if (t) t.scrollIntoView({ inline: 'center', block: 'nearest' });
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

// ---------- events wiring ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.ph) { openLb(+D.ph); return; }
  if (D.e) { ev.type = D.e; const E = EV.find((p) => p.id === D.e); ev.g = E.g; ev.b = E.b; drawEvents(); if (b.closest('.pkg')) $('enq').scrollIntoView(); return; }
  if (D.eg) { ev.g = D.eg; drawEvents(); return; }
  if (D.eb) { ev.b = D.eb; drawEvents(); return; }
  if (D.g) { const g = (parseInt($('eguests').value, 10) || 1) + +D.g; $('eguests').value = Math.max(1, Math.min(40, g)); drawEvents(); return; }
  if (b.id === 'eagain') { $('ef').reset(); $('ef').style.display = ''; $('edone').classList.remove('on'); drawEvents(); return; }
  if (b.id === 'go') { sendBooking(); return; }
  if (D.c) st.cat = D.c;
  else if (D.s) { st.svc.has(D.s) ? st.svc.delete(D.s) : st.svc.add(D.s); }
  else if (D.a) { st.add.has(D.a) ? st.add.delete(D.a) : st.add.add(D.a); }
  else if (D.x) { const [k, id] = D.x.split(':'); (k === 's' ? st.svc : st.add).delete(id); }
  else if (D.d) { st.day = +D.d; st.slot = null; }
  else if (D.h) st.slot = +D.h;
  else if (D.l) {
    const L = looks()[+D.l];
    if (st.look && st.look.addon) st.add.delete(st.look.addon);
    st.look = L; if (L.addon) st.add.add(L.addon);
    if (!['gm', 'biab', 'sg', 'pg', 'p4', 'p5', 'b1'].some((id) => st.svc.has(id))) st.svc.add('gm');
    st.cat = 'Nails'; draw(); location.hash = 'book'; return;
  }
  else if (b.id === 'rml') { if (st.look && st.look.addon) st.add.delete(st.look.addon); st.look = null; }
  else if (b.id === 'again') { $('box').style.display = ''; $('done').classList.remove('on'); $('breq').value = ''; }
  else return;
  draw();
});
$('eguests').addEventListener('input', drawEvents);
$('ef').addEventListener('submit', sendEnquiry);
for (const id of ['bname', 'bcontact']) $(id).addEventListener('input', () => { $(id).classList.remove('bad'); $('berr').textContent = ''; });
document.addEventListener('keydown', (e) => { if (!$('lb').classList.contains('on')) return; if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowRight') openLb(cur + 1); if (e.key === 'ArrowLeft') openLb(cur - 1); });
const minD = new Date(); minD.setDate(minD.getDate() + 3); $('edate').min = iso(minD);

function renderAll() { renderMenu(); draw(); drawEvents(); drawMosaic(); drawDetails(); }
async function load() {
  try {
    const r = await fetch('/api/site'); if (!r.ok) throw 0;
    const d = await r.json();
    P = d.prices || {}; SVC = d.services || []; ADD = d.addons || []; DETAILS = d.details || {}; HOURS = d.hours || HOURS;
    PHOTOS = { looks: d.photos?.looks || [], events: d.photos?.events || [] };
  } catch {
    $('menulist').innerHTML = '<p class="hint">Prices couldn’t load. Please refresh the page.</p>';
  }
  renderAll();
  $('go').textContent = goLabel();
  if (msgrLink()) $('esend').textContent = 'Send on Messenger';
}
// always open on Home, whatever page was open last time
try { if (location.hash && location.hash !== '#home') history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
route(); renderAll(); load(); loadIn();
}
