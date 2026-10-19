'use strict';
/* ============================================================================
   DepositProof — move-out deposit evidence pack.
   Static, no build step. All data in localStorage (photos downscaled before
   storage). NOT legal advice: every legal surface shows the disclaimer and a
   link to an official source.
   Pure section (data + date math + computeTimeline + buildLetter) has no DOM
   dependencies so it can be unit-tested in Node.
   ============================================================================ */

/* ============================ PURE DATA =================================== */

const GUIDE_URL = 'https://selfhelp.courts.ca.gov/form/demand-letter-for-security-depos';
const NOT_LEGAL = 'DepositProof is not legal advice. Verify deadlines with an official source.';

const JURISDICTIONS = {
  CA: { label: 'California, USA', days: 21, cite: 'Cal. Civil Code § 1950.5',
    rule: 'The landlord must return your deposit — or a written, itemized statement of deductions — within 21 calendar days after you move out.',
    remedies: 'If the deposit is withheld in bad faith, a court may award up to 2× the deposit plus actual losses.' },
  TX: { label: 'Texas, USA', days: 30, cite: 'Tex. Prop. Code §§ 92.103, 92.109',
    rule: 'The deposit (or an itemized list of deductions) is due within 30 days after you surrender the unit. Give your forwarding address in writing — the clock starts when the landlord receives it.',
    remedies: 'Bad-faith withholding can cost the landlord $100 + 3× the amount wrongfully withheld, plus your attorney’s fees.' },
  NY: { label: 'New York, USA', days: 14, cite: 'N.Y. Gen. Oblig. Law § 7-108(1-a)',
    rule: 'Within 14 days after you vacate, the landlord must return the deposit and provide an itemized statement of any deductions. Missing the deadline forfeits the right to deduct anything.',
    remedies: 'No fixed statutory multiplier; courts can award additional damages for willful violations.' },
  FL: { label: 'Florida, USA', days: 15, cite: 'Fla. Stat. § 83.49',
    rule: 'If the landlord makes no claim, the full deposit is due within 15 days. If claiming deductions, the landlord must mail you written notice by certified mail within 30 days.',
    remedies: 'Missing the 30-day claim notice forfeits the landlord’s right to deduct anything.' },
  UK: { label: 'England, UK', days: 10, cite: 'Housing Act 2004 (deposit protection)',
    rule: 'Your deposit must be held in a government-approved scheme and returned within 10 days after you and the landlord agree the repayment amount.',
    remedies: 'If the deposit was never protected, a court can order the landlord to pay you 1×–3× the deposit.' },
  IN: { label: 'India (general)', days: null, cite: 'Your lease / leave-and-license agreement',
    rule: 'No fixed national deadline — your agreement controls the timeline. Enter the deadline from your lease below.',
    remedies: 'Per your agreement; state-level rent rules vary.' }
};

const ROOMS = [
  { id: 'living', name: 'Living room', icon: '🛋️', items: [
    'Overall room — wide angle', 'Walls and paint condition', 'Flooring',
    'Windows and blinds / curtains', 'Light fixtures and switches', 'Furniture (if furnished)' ] },
  { id: 'kitchen', name: 'Kitchen', icon: '🍳', items: [
    'Overall kitchen — wide angle', 'Countertops', 'Sink and faucet',
    'Stove / oven interior', 'Fridge interior', 'Cabinets — inside', 'Floor' ] },
  { id: 'bed', name: 'Bedroom(s)', icon: '🛏️', items: [
    'Each bedroom — wide angle', 'Walls and paint', 'Flooring / carpet',
    'Closet — inside', 'Windows' ] },
  { id: 'bath', name: 'Bathroom(s)', icon: '🚿', items: [
    'Each bathroom — wide angle', 'Toilet', 'Sink and mirror',
    'Shower / tub', 'Tiles and grout', 'Floor' ] },
  { id: 'hall', name: 'Hallways', icon: '🚪', items: [
    'Hallway — both directions', 'Walls and doors', 'Flooring', 'Entry door and locks' ] },
  { id: 'ext', name: 'Exterior / Balcony', icon: '🌿', items: [
    'Balcony / patio — wide angle', 'Exterior walls', 'Keys handed over (photo of keys)',
    'Meter readings (photo)', 'Parking area / storage (if any)' ] }
];

const CURRENCIES = ['$', '€', '£', '₹', 'A$', 'C$', 'AED', '¥'];

/* ============================ PURE LOGIC ================================== */

function parseISO(s) {
  const parts = String(s).split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}
function toISO(d) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function todayISO() { return toISO(new Date()); }
function addDaysISO(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
function diffDaysISO(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}
function fmtD(iso) {
  if (!iso) return '—';
  return parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}
function fmtDT(ts) {
  return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/**
 * Auto-computed deadline timeline from move-out date + jurisdiction.
 * Returns { days, basis, deadline, cite, milestones:[{key,label,date,note}] }
 */
function computeTimeline(moveOutISO, jid, leaseDays) {
  const j = JURISDICTIONS[jid] || JURISDICTIONS.CA;
  const days = (j.days === null || j.days === undefined) ? Math.max(1, Number(leaseDays) || 30) : j.days;
  const basis = jid === 'UK' ? 'agreement' : 'move-out';
  const deadline = addDaysISO(moveOutISO, days);
  return {
    days, basis, deadline, cite: j.cite, label: j.label,
    milestones: [
      { key: 'moveout', label: 'Move-out day — finish all photo evidence', date: moveOutISO },
      { key: 'deadline', label: 'Deposit return deadline — ' + j.label, date: deadline,
        note: jid === 'UK' ? '10 days after you both agree the repayment amount' : days + ' days after move-out (' + j.cite + ')' },
      { key: 'demand', label: 'Send demand letter if the deposit is not back', date: addDaysISO(deadline, 1) },
      { key: 'legal', label: 'Consider small-claims / formal options', date: addDaysISO(deadline, 30) }
    ]
  };
}

/**
 * Formal demand letter. f = { date, landlord, landlordAddr, tenant, address,
 *   deposit, currency, moveOut, deadline, days, jurisdiction, forwarding }
 */
function buildLetter(f) {
  const j = JURISDICTIONS[f.jurisdiction] || JURISDICTIONS.CA;
  const days = (j.days === null || j.days === undefined) ? Math.max(1, Number(f.leaseDays) || 30) : j.days;
  const L = [];
  L.push(f.date);
  L.push('');
  L.push(f.landlord);
  if (f.landlordAddr) L.push(f.landlordAddr);
  L.push('');
  L.push('Re: Formal demand for return of security deposit — ' + f.address);
  L.push('');
  L.push('Dear ' + f.landlord + ',');
  L.push('');
  L.push('I am writing regarding the security deposit of ' + f.currency + f.deposit + ' paid for the tenancy at ' + f.address + '.');
  L.push('');
  L.push('I vacated the property on ' + f.moveOut + '. Under ' + j.label + ' law (' + j.cite + '), my deposit — or a written, itemized statement of any deductions — was due within ' + days + ' days of move-out, i.e. by ' + f.deadline + '.');
  L.push('');
  L.push('As of the date of this letter, that deadline has passed and I have not received my deposit or an itemized statement. I have documented the condition of the property at move-out with timestamped photographs, and I retain copies of my lease and related correspondence.');
  L.push('');
  L.push('I demand payment of ' + f.currency + f.deposit + ' within 10 days of your receipt of this letter, sent to my forwarding address below. ' + j.remedies);
  L.push('');
  L.push('If this matter is not resolved, I will pursue the remedies available to me under applicable law, which may include filing in small claims court.');
  L.push('');
  L.push('Please direct all correspondence to:');
  L.push(f.tenant);
  if (f.forwarding) L.push(f.forwarding);
  L.push('');
  L.push('Sincerely,');
  L.push('');
  L.push('');
  L.push(f.tenant);
  return L.join('\n');
}

/* ============================ STORAGE ===================================== */

const DP_KEY = 'depositProof.v1';
const _mem = {};
const LS = (() => {
  try {
    localStorage.setItem('__dp_t', '1');
    localStorage.removeItem('__dp_t');
    return localStorage;
  } catch (e) {
    return {
      getItem: k => (_mem[k] !== undefined ? _mem[k] : null),
      setItem: (k, v) => { _mem[k] = String(v); },
      removeItem: k => { delete _mem[k]; }
    };
  }
})();

function blankState() {
  return {
    kase: { address: '', leaseEnd: '', moveOut: '', jurisdiction: 'CA', leaseDays: '30',
      deposit: '', currency: '$', landlord: '', landlordAddr: '', tenant: '', forwarding: '' },
    checks: {}, photos: [], lease: null, receipts: [], notes: [],
    done: {}, openRoom: 'living', seq: 1
  };
}
function loadState() {
  try {
    const s = JSON.parse(LS.getItem(DP_KEY));
    if (s && typeof s === 'object') return Object.assign(blankState(), s);
  } catch (e) { /* corrupted -> fresh */ }
  return blankState();
}
function saveState() {
  try {
    LS.setItem(DP_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    if (typeof alert !== 'undefined') alert('Storage is full — oldest photos may need deleting, or export a backup first. This change was not saved.');
    return false;
  }
}
function storageBytes() {
  try { return new Blob([JSON.stringify(state)]).size; } catch (e) { return 0; }
}
function fmtBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}

/* ============================ UI ========================================== */

if (typeof document !== 'undefined') {

const $ = sel => document.querySelector(sel);
const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let state = loadState();
let ui = { tab: 'case', preview: false, letter: '' };
let pendingPhoto = null;   // {room, item}
let pendingDoc = null;     // 'lease' | 'receipt'

const roomById = id => ROOMS.find(r => r.id === id);
const itemKey = (room, idx) => room + '|' + idx;
const photosFor = (room, idx) => state.photos.filter(p => p.room === room && p.item === idx);

function legalLine() {
  return '<p class="muted" style="margin-top:14px">⚖️ ' + esc(NOT_LEGAL) +
    ' <a href="' + GUIDE_URL + '" target="_blank" rel="noopener">CA Courts: demand letter for security deposit guide</a></p>';
}

/* ------------------------------ CASE -------------------------------------- */

function renderCase() {
  const k = state.kase;
  const j = JURISDICTIONS[k.jurisdiction] || JURISDICTIONS.CA;
  const jopts = Object.keys(JURISDICTIONS).map(id =>
    '<option value="' + id + '"' + (k.jurisdiction === id ? ' selected' : '') + '>' + esc(JURISDICTIONS[id].label) + '</option>').join('');
  let h = '<div class="card"><h2>📝 Case setup</h2><p class="muted">Everything is stored on this device only.</p>';

  h += '<label class="f" for="k-address">Rental address *</label><input type="text" id="k-address" data-k="address" value="' + esc(k.address) + '" placeholder="Flat 4B, 123 Main St, City" autocomplete="off">';
  h += '<div class="frow"><div><label class="f" for="k-leaseEnd">Lease end date</label><input type="date" id="k-leaseEnd" data-k="leaseEnd" value="' + esc(k.leaseEnd) + '"></div>' +
    '<div><label class="f" for="k-moveOut">Move-out date *</label><input type="date" id="k-moveOut" data-k="moveOut" value="' + esc(k.moveOut) + '"></div></div>';
  h += '<label class="f" for="k-jurisdiction">Jurisdiction *</label><select id="k-jurisdiction" data-k="jurisdiction">' + jopts + '</select>';
  h += '<div class="jnote"><strong>' + esc(j.label) + ' — deposit return deadline: ' +
    (j.days === null ? 'per your lease' : j.days + ' days') + '</strong><br>' + esc(j.rule) +
    '<br><em>' + esc(j.cite) + '. ' + esc(j.remedies) + '</em></div>';
  if (j.days === null) {
    h += '<label class="f" for="k-leaseDays">Deadline per your lease (days)</label><input type="number" id="k-leaseDays" data-k="leaseDays" min="1" max="365" value="' + esc(k.leaseDays) + '">';
  }
  h += '<div class="frow"><div><label class="f" for="k-deposit">Deposit amount *</label><input type="text" id="k-deposit" data-k="deposit" value="' + esc(k.deposit) + '" placeholder="1500" inputmode="decimal" autocomplete="off"></div>' +
    '<div><label class="f" for="k-currency">Currency</label><select id="k-currency" data-k="currency">' +
    CURRENCIES.map(c => '<option' + (k.currency === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div></div>';
  h += '<label class="f" for="k-tenant">Your name (tenant)</label><input type="text" id="k-tenant" data-k="tenant" value="' + esc(k.tenant) + '" autocomplete="off">';
  h += '<label class="f" for="k-forwarding">Forwarding address</label><input type="text" id="k-forwarding" data-k="forwarding" value="' + esc(k.forwarding) + '" placeholder="Where should the deposit be sent?" autocomplete="off">';
  h += '<label class="f" for="k-landlord">Landlord / agent name</label><input type="text" id="k-landlord" data-k="landlord" value="' + esc(k.landlord) + '" autocomplete="off">';
  h += '<label class="f" for="k-landlordAddr">Landlord address</label><input type="text" id="k-landlordAddr" data-k="landlordAddr" value="' + esc(k.landlordAddr) + '" autocomplete="off">';
  h += '<div id="case-err"></div>';
  h += '<button type="button" class="btn btn-primary" data-act="case-next">Save &amp; continue to rooms →</button>';
  h += legalLine() + '</div>';
  return h;
}

/* ------------------------------ ROOMS ------------------------------------- */

function roomProgress(room) {
  const total = room.items.length;
  const done = room.items.filter((_, i) => state.checks[itemKey(room.id, i)]).length;
  const ph = state.photos.filter(p => p.room === room.id).length;
  return { total, done, ph };
}

function renderRooms() {
  const b = storageBytes();
  let h = '<div class="card"><h2>📸 Room-by-room evidence</h2>' +
    '<p class="muted">Tick each item as you photograph it. Photos are timestamped automatically. Use your phone — the camera button opens it directly.</p>' +
    '<div class="storage">Device storage used: <strong>' + esc(fmtBytes(b)) + '</strong> of ~5 MB. Photos are compressed on save.</div></div>';

  for (const room of ROOMS) {
    const pr = roomProgress(room);
    const open = state.openRoom === room.id;
    h += '<div class="room"><button type="button" class="room-head" data-act="room-toggle" data-id="' + room.id + '">' +
      '<span>' + room.icon + ' ' + esc(room.name) + '</span>' +
      '<span class="muted" style="font-weight:400;font-size:13px">' + pr.done + '/' + pr.total + ' ✓ · ' + pr.ph + ' 📷</span>' +
      '<span class="chev">' + (open ? '▾' : '▸') + '</span></button>';
    if (open) {
      h += '<div class="room-body"><div class="prog"><i style="width:' + Math.round(pr.done / pr.total * 100) + '%"></i></div>';
      room.items.forEach((label, i) => {
        const key = itemKey(room.id, i);
        const checked = !!state.checks[key];
        const phs = photosFor(room.id, i);
        h += '<div class="item"><div class="item-top">' +
          '<input type="checkbox" class="item-check" data-chk="' + esc(key) + '"' + (checked ? ' checked' : '') + ' aria-label="Mark photographed">' +
          '<span class="item-label' + (checked ? ' done' : '') + '">' + esc(label) + '</span></div>';
        h += '<div><button type="button" class="btn btn-sm btn-ghost" data-act="photo-cam" data-room="' + room.id + '" data-item="' + i + '">📷 Take photo</button>' +
          '<button type="button" class="btn btn-sm btn-plain" data-act="photo-lib" data-room="' + room.id + '" data-item="' + i + '">🖼️ Upload</button></div>';
        if (phs.length) {
          h += '<div class="thumbs">' + phs.map(p =>
            '<div class="thumb"><img src="' + p.dataUrl + '" alt="Evidence photo" data-act="pview" data-id="' + p.id + '">' +
            '<div class="ts">' + esc(fmtDT(p.ts)) + '</div>' +
            '<button type="button" class="del" data-act="pdel" data-id="' + p.id + '" aria-label="Delete photo">×</button></div>').join('') + '</div>';
        }
        h += '</div>';
      });
      h += '</div>';
    }
    h += '</div>';
  }
  h += '<div class="card center"><button type="button" class="btn btn-primary" data-act="tab" data-tab="vault">Continue to document vault →</button></div>';
  return h;
}

/* ------------------------------ VAULT ------------------------------------- */

function docRow(d, kind) {
  const isImg = d.type.indexOf('image/') === 0;
  return '<div class="doc-row"><div class="dinfo"><div class="dname">' + esc(d.name) + '</div>' +
    '<div class="dmeta">' + esc(fmtBytes(d.size)) + ' · added ' + esc(fmtD(d.tsISO || toISO(new Date(d.ts)))) + '</div></div>' +
    '<button type="button" class="btn btn-sm btn-ghost" data-act="doc-view" data-kind="' + kind + '" data-id="' + d.id + '">' +
    (isImg ? 'View' : 'Open') + '</button>' +
    '<button type="button" class="btn btn-sm btn-plain" data-act="doc-del" data-kind="' + kind + '" data-id="' + d.id + '">Delete</button></div>';
}

function renderVault() {
  const b = storageBytes();
  let h = '<div class="card"><h2>🗄️ Document vault</h2>' +
    '<p class="muted">Lease, receipts, and a dated log of messages with your landlord. Stored on this device only.</p>' +
    '<div class="storage">Device storage used: <strong>' + esc(fmtBytes(b)) + '</strong> of ~5 MB.</div>';

  h += '<h3>Lease agreement</h3>';
  if (state.lease) h += docRow(state.lease, 'lease');
  else h += '<p class="muted">No lease uploaded yet.</p>';
  h += '<button type="button" class="btn btn-sm btn-ghost" data-act="doc-add" data-kind="lease">' + (state.lease ? 'Replace lease' : '＋ Upload lease (PDF or photo)') + '</button>';

  h += '<h3>Receipts</h3>';
  if (!state.receipts.length) h += '<p class="muted">No receipts yet — cleaning, repairs, rent payments.</p>';
  h += state.receipts.map(d => docRow(d, 'receipt')).join('');
  h += '<button type="button" class="btn btn-sm btn-ghost" data-act="doc-add" data-kind="receipt">＋ Add receipt</button>';

  h += '<h3>Messages &amp; notes</h3><p class="muted">Log calls, texts, and emails about the deposit — with dates.</p>';
  h += '<label class="f" for="n-date">Date</label><input type="date" id="n-date" value="' + esc(todayISO()) + '">';
  h += '<label class="f" for="n-text">Note</label><textarea id="n-text" placeholder="e.g. Called landlord — said the deposit will be returned within 2 weeks."></textarea>';
  h += '<button type="button" class="btn btn-primary" data-act="note-add">＋ Add note</button>';
  const notes = state.notes.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  h += notes.length ? notes.map(n =>
    '<div class="note-card"><div class="ndate">' + esc(fmtD(n.date)) + ' <button type="button" class="linklike" data-act="note-del" data-id="' + n.id + '">Delete</button></div>' +
    '<p>' + esc(n.text) + '</p></div>').join('')
    : '<p class="muted">No notes yet.</p>';
  h += '</div>';
  return h;
}

/* ------------------------------ TIMELINE ---------------------------------- */

function renderTimeline() {
  const k = state.kase;
  if (!k.moveOut) {
    return '<div class="card"><div class="empty"><div class="big-ico">⏳</div>' +
      '<p>Set your move-out date to generate your deadline timeline.</p>' +
      '<button type="button" class="btn btn-primary" data-act="tab" data-tab="case">Set up case →</button></div></div>';
  }
  const tl = computeTimeline(k.moveOut, k.jurisdiction, k.leaseDays);
  const today = todayISO();
  const daysLeft = diffDaysISO(today, tl.deadline);
  let cls = 'ok', big, sub;
  if (daysLeft > 7) { big = daysLeft + ' days'; sub = 'until your deposit is due back'; }
  else if (daysLeft > 0) { cls = 'warn'; big = daysLeft + (daysLeft === 1 ? ' day' : ' days'); sub = 'left — start preparing your demand letter'; }
  else if (daysLeft === 0) { cls = 'warn'; big = 'Today'; sub = 'is the deadline day'; }
  else { cls = 'over'; big = Math.abs(daysLeft) + (Math.abs(daysLeft) === 1 ? ' day' : ' days'); sub = 'overdue — send the demand letter now'; }

  let h = '<div class="card count-card"><h2>Deposit return deadline</h2>' +
    '<div class="count-big ' + cls + '">' + esc(big) + '</div><p class="muted">' + esc(sub) + '</p>' +
    '<p><strong>' + esc(fmtD(tl.deadline)) + '</strong> · ' + esc(tl.days) + ' days after ' +
    (tl.basis === 'agreement' ? 'agreement on deductions' : 'move-out') + '<br><span class="muted">' + esc(tl.cite) + '</span></p></div>';

  h += '<div class="card"><h2>Milestones</h2>';
  for (const m of tl.milestones) {
    const autoDone = m.date < today;
    const done = autoDone || !!state.done[m.key];
    h += '<div class="ms' + (done ? ' done' : '') + '"><span class="mdot"></span><span class="mlabel"><strong>' + esc(m.label) + '</strong>' +
      (m.note ? '<br><span class="muted">' + esc(m.note) + '</span>' : '') + '</span>' +
      '<span class="mdate">' + esc(fmtD(m.date)) + '<br><button type="button" class="linklike" data-act="ms-toggle" data-id="' + m.key + '">' +
      (state.done[m.key] ? 'Mark not done' : 'Mark done') + '</button></span></div>';
  }
  h += legalLine() + '</div>';
  return h;
}

/* ------------------------------ EXPORT ------------------------------------ */

function stats() {
  const totalItems = ROOMS.reduce((n, r) => n + r.items.length, 0);
  const doneItems = Object.keys(state.checks).filter(k => state.checks[k]).length;
  return { totalItems, doneItems, photos: state.photos.length,
    docs: (state.lease ? 1 : 0) + state.receipts.length, notes: state.notes.length };
}

function buildReportHTML() {
  const k = state.kase;
  const j = JURISDICTIONS[k.jurisdiction] || JURISDICTIONS.CA;
  const st = stats();
  const gen = new Date().toLocaleString();
  let h = '<div class="pr-doc">';
  h += '<h1>🗂️ Deposit Evidence Pack</h1>';
  h += '<p>Generated: ' + esc(gen) + '<br>' + esc(NOT_LEGAL) + '</p>';

  h += '<h2>1. Case summary</h2><table>' +
    '<tr><th>Rental address</th><td>' + esc(k.address || '—') + '</td></tr>' +
    '<tr><th>Lease end</th><td>' + esc(fmtD(k.leaseEnd)) + '</td></tr>' +
    '<tr><th>Move-out date</th><td>' + esc(fmtD(k.moveOut)) + '</td></tr>' +
    '<tr><th>Jurisdiction</th><td>' + esc(j.label) + ' — ' + esc(j.cite) + '</td></tr>' +
    '<tr><th>Return deadline</th><td>' + (k.moveOut ? esc(fmtD(computeTimeline(k.moveOut, k.jurisdiction, k.leaseDays).deadline)) : '—') + '</td></tr>' +
    '<tr><th>Deposit</th><td>' + esc(k.currency + k.deposit || '—') + '</td></tr>' +
    '<tr><th>Tenant</th><td>' + esc(k.tenant || '—') + '</td></tr>' +
    '<tr><th>Landlord</th><td>' + esc(k.landlord || '—') + '</td></tr>' +
    '<tr><th>Forwarding address</th><td>' + esc(k.forwarding || '—') + '</td></tr></table>';

  h += '<h2>2. Index</h2><table><tr><th>Section</th><th>Contents</th></tr>' +
    '<tr><td>Room photo evidence</td><td>' + st.photos + ' photos · ' + st.doneItems + '/' + st.totalItems + ' checklist items verified</td></tr>' +
    '<tr><td>Documents</td><td>' + st.docs + ' file(s) in vault</td></tr>' +
    '<tr><td>Messages &amp; notes</td><td>' + st.notes + ' dated note(s)</td></tr>' +
    '<tr><td>Deadline timeline</td><td>See section 5</td></tr></table>';

  h += '<h2>3. Room photo evidence</h2>';
  for (const room of ROOMS) {
    h += '<h3>' + room.icon + ' ' + esc(room.name) + '</h3>';
    room.items.forEach((label, i) => {
      const key = itemKey(room.id, i);
      h += '<p class="pr-check">' + (state.checks[key] ? '☑' : '☐') + ' ' + esc(label) + '</p>';
      const phs = photosFor(room.id, i);
      for (const p of phs) {
        h += '<div class="pr-photo"><img src="' + p.dataUrl + '" alt="Evidence photo"><div class="pr-cap">' +
          esc(label) + ' — ' + esc(fmtDT(p.ts)) + '</div></div>';
      }
    });
  }

  h += '<h2>4. Documents &amp; notes</h2>';
  if (state.lease) h += '<p><strong>Lease:</strong> ' + esc(state.lease.name) + ' (uploaded ' + esc(fmtD(toISO(new Date(state.lease.ts)))) + ')</p>';
  for (const d of state.receipts) h += '<p><strong>Receipt:</strong> ' + esc(d.name) + ' (uploaded ' + esc(fmtD(toISO(new Date(d.ts)))) + ')</p>';
  const notes = state.notes.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const n of notes) h += '<p><strong>' + esc(fmtD(n.date)) + ':</strong> ' + esc(n.text) + '</p>';
  if (!state.lease && !state.receipts.length && !notes.length) h += '<p>No documents or notes recorded.</p>';

  if (k.moveOut) {
    const tl = computeTimeline(k.moveOut, k.jurisdiction, k.leaseDays);
    h += '<h2>5. Deadline timeline</h2><table><tr><th>Milestone</th><th>Date</th></tr>' +
      tl.milestones.map(m => '<tr><td>' + esc(m.label) + (m.note ? '<br><small>' + esc(m.note) + '</small>' : '') + '</td><td>' + esc(fmtD(m.date)) + '</td></tr>').join('') +
      '</table>';
  }

  h += '<div class="pr-foot">' + esc(NOT_LEGAL) +
    '<br>Official reference: <a href="' + GUIDE_URL + '">CA Courts — demand letter for security deposit guide</a>' +
    '<br>DepositProof · generated on-device ' + esc(gen) + '</div></div>';
  return h;
}

function renderExport() {
  const st = stats();
  const k = state.kase;
  let h = '<div class="card"><h2>🖨️ Evidence pack</h2>' +
    '<div class="stat-grid">' +
    '<div class="stat"><div class="n">' + st.doneItems + '/' + st.totalItems + '</div><div class="l">checklist items</div></div>' +
    '<div class="stat"><div class="n">' + st.photos + '</div><div class="l">timestamped photos</div></div>' +
    '<div class="stat"><div class="n">' + st.docs + '</div><div class="l">documents in vault</div></div>' +
    '<div class="stat"><div class="n">' + st.notes + '</div><div class="l">dated notes</div></div></div>' +
    '<div class="btn-row"><button type="button" class="btn btn-ghost" data-act="rep-preview">' + (ui.preview ? 'Hide preview' : '👁️ Preview report') + '</button>' +
    '<button type="button" class="btn btn-primary" data-act="rep-print">🖨️ Print / Save as PDF</button></div>';
  if (ui.preview) h += '<div class="paper">' + buildReportHTML() + '</div>';
  h += legalLine() + '</div>';

  // Demand letter
  const j = JURISDICTIONS[k.jurisdiction] || JURISDICTIONS.CA;
  const days = j.days === null ? Math.max(1, Number(k.leaseDays) || 30) : j.days;
  h += '<div class="card"><h2>✉️ Demand letter generator</h2>' +
    '<p class="muted">Fill the case details (or complete the Case tab — they sync), then generate a formal demand letter citing your jurisdiction’s ' + days + '-day deadline (' + esc(j.cite) + ').</p>';
  h += '<div class="frow"><div><label class="f" for="k-landlord2">Landlord name *</label><input type="text" id="k-landlord2" data-k="landlord" value="' + esc(k.landlord) + '"></div>' +
    '<div><label class="f" for="k-deposit2">Deposit amount *</label><input type="text" id="k-deposit2" data-k="deposit" value="' + esc(k.deposit) + '" inputmode="decimal"></div></div>';
  h += '<div class="frow"><div><label class="f" for="k-moveOut2">Move-out date *</label><input type="date" id="k-moveOut2" data-k="moveOut" value="' + esc(k.moveOut) + '"></div>' +
    '<div><label class="f" for="k-address2">Property address *</label><input type="text" id="k-address2" data-k="address" value="' + esc(k.address) + '"></div></div>';
  h += '<div id="letter-err"></div>';
  h += '<button type="button" class="btn btn-primary" data-act="letter-gen">Generate letter</button>';
  if (ui.letter) {
    h += '<div class="letter-prev">' + esc(ui.letter) + '</div>' +
      '<div class="btn-row"><button type="button" class="btn btn-ghost" data-act="letter-copy">📋 Copy letter</button>' +
      '<button type="button" class="btn btn-plain" data-act="letter-print">🖨️ Print letter</button></div>';
  }
  h += '</div>';

  h += '<div class="card"><h2>💾 Backup &amp; reset</h2>' +
    '<div class="btn-row"><button type="button" class="btn btn-ghost" data-act="bk-down">⬇️ Download backup</button>' +
    '<button type="button" class="btn btn-plain" data-act="bk-up">⬆️ Restore backup</button></div>' +
    '<button type="button" class="btn btn-danger" data-act="reset-all">🗑️ Delete all DepositProof data</button></div>';
  return h;
}

/* ------------------------------ RENDER ------------------------------------ */

function render() {
  document.querySelectorAll('.tabbar button').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === ui.tab));
  const v = $('#view');
  if (ui.tab === 'case') v.innerHTML = renderCase();
  else if (ui.tab === 'rooms') v.innerHTML = renderRooms();
  else if (ui.tab === 'vault') v.innerHTML = renderVault();
  else if (ui.tab === 'timeline') v.innerHTML = renderTimeline();
  else if (ui.tab === 'export') v.innerHTML = renderExport();
  window.scrollTo(0, 0);
}

/* ------------------------------ FILES ------------------------------------- */

function downscaleImage(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.width, hh = img.height;
        const s = Math.min(1, maxDim / Math.max(w, hh));
        w = Math.max(1, Math.round(w * s)); hh = Math.max(1, Math.round(hh * s));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = hh;
        cv.getContext('2d').drawImage(img, 0, 0, w, hh);
        const dataUrl = cv.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(url);
        resolve({ dataUrl, w, h: hh });
      } catch (err) { URL.revokeObjectURL(url); reject(err); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('Could not read that file.'));
    fr.readAsDataURL(file);
  });
}

async function handlePhotoFile(file) {
  if (!file || !pendingPhoto) return;
  if (file.type.indexOf('image/') !== 0) { alert('Please choose an image file.'); return; }
  try {
    const { dataUrl } = await downscaleImage(file, 1280, 0.72);
    state.photos.push({ id: 'ph' + (state.seq++), room: pendingPhoto.room, item: pendingPhoto.item, ts: Date.now(), dataUrl });
    const key = itemKey(pendingPhoto.room, pendingPhoto.item);
    state.checks[key] = true; // photo taken => item verified
    if (!saveState()) state.photos.pop();
  } catch (e) {
    alert('Could not process that photo: ' + e.message);
  }
  pendingPhoto = null;
  render();
}

async function handleDocFile(file) {
  if (!file || !pendingDoc) return;
  const isImg = file.type.indexOf('image/') === 0;
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isImg && !isPdf) { alert('Please upload a PDF or an image.'); pendingDoc = null; return; }
  try {
    let dataUrl, size = file.size;
    if (isImg) {
      const r = await downscaleImage(file, 1600, 0.8);
      dataUrl = r.dataUrl; size = Math.round(dataUrl.length * 0.75);
    } else {
      if (file.size > 3 * 1048576) { alert('That PDF is over 3 MB — too large for on-device storage.'); pendingDoc = null; return; }
      dataUrl = await readAsDataURL(file);
    }
    const doc = { id: 'd' + (state.seq++), name: file.name, type: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'), size, ts: Date.now(), dataUrl };
    if (pendingDoc === 'lease') state.lease = doc; else state.receipts.push(doc);
    saveState();
  } catch (e) {
    alert('Could not save that document: ' + e.message);
  }
  pendingDoc = null;
  render();
}

function viewDoc(kind, id) {
  const d = kind === 'lease' ? state.lease : state.receipts.find(x => x.id === id);
  if (!d) return;
  if (d.type.indexOf('image/') === 0) {
    showLightbox(d.dataUrl, d.name);
  } else {
    // PDFs: blob URL avoids data:-URL navigation blocks
    fetch(d.dataUrl).then(r => r.blob()).then(blob => {
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }).catch(() => alert('Could not open that file.'));
  }
}

function showLightbox(src, cap) {
  $('#lb-img').src = src;
  $('#lb-cap').textContent = cap || '';
  $('#lightbox').hidden = false;
}
function hideLightbox() {
  $('#lightbox').hidden = true;
  $('#lb-img').src = '';
}

/* ------------------------------ PRINT / COPY ------------------------------ */

function doPrint(html) {
  $('#printRoot').innerHTML = html;
  setTimeout(() => window.print(), 50);
}
function copyText(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(() => alert('Copied to clipboard.')).catch(() => fallbackCopy(t));
  } else fallbackCopy(t);
}
function fallbackCopy(t) {
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); alert('Copied to clipboard.'); }
  catch (e) { alert('Copy failed — please select the text manually.'); }
  document.body.removeChild(ta);
}

/* ------------------------------ EVENTS ------------------------------------ */

document.addEventListener('click', e => {
  const lb = e.target.closest('#lb-close');
  if (lb) { hideLightbox(); return; }
  if (e.target.id === 'lightbox') { hideLightbox(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  switch (act) {
    case 'tab':
      ui.tab = el.dataset.tab; ui.preview = false; render(); break;
    case 'case-next': {
      const err = $('#case-err');
      const missing = [];
      if (!state.kase.address.trim()) missing.push('rental address');
      if (!state.kase.moveOut) missing.push('move-out date');
      if (!state.kase.deposit.trim()) missing.push('deposit amount');
      if (missing.length) { err.innerHTML = '<p class="ferr">Please fill: ' + esc(missing.join(', ')) + '.</p>'; window.scrollTo(0, 0); }
      else { saveState(); ui.tab = 'rooms'; render(); }
      break;
    }
    case 'room-toggle':
      state.openRoom = state.openRoom === el.dataset.id ? '' : el.dataset.id;
      render(); break;
    case 'photo-cam':
      pendingPhoto = { room: el.dataset.room, item: Number(el.dataset.item) };
      $('#photo-camera').click(); break;
    case 'photo-lib':
      pendingPhoto = { room: el.dataset.room, item: Number(el.dataset.item) };
      $('#photo-upload').click(); break;
    case 'pview': {
      const p = state.photos.find(x => x.id === el.dataset.id);
      if (p) { const r = roomById(p.room); showLightbox(p.dataUrl, (r ? r.name : '') + ' — ' + fmtDT(p.ts)); }
      break;
    }
    case 'pdel': {
      const p = state.photos.find(x => x.id === el.dataset.id);
      if (p && confirm('Delete this photo?')) {
        state.photos = state.photos.filter(x => x.id !== el.dataset.id);
        saveState(); render();
      }
      break;
    }
    case 'doc-add':
      pendingDoc = el.dataset.kind;
      $('#doc-file').click(); break;
    case 'doc-view': viewDoc(el.dataset.kind, el.dataset.id); break;
    case 'doc-del': {
      const kind = el.dataset.kind, id = el.dataset.id;
      if (!confirm('Delete this document?')) break;
      if (kind === 'lease') state.lease = null;
      else state.receipts = state.receipts.filter(x => x.id !== id);
      saveState(); render(); break;
    }
    case 'note-add': {
      const d = $('#n-date').value, t = $('#n-text').value.trim();
      if (!d || !t) { alert('Please add both a date and a note.'); break; }
      state.notes.push({ id: 'n' + (state.seq++), date: d, text: t });
      saveState(); render(); break;
    }
    case 'note-del':
      if (confirm('Delete this note?')) {
        state.notes = state.notes.filter(x => x.id !== el.dataset.id);
        saveState(); render();
      }
      break;
    case 'ms-toggle': {
      const k = el.dataset.id;
      state.done[k] = !state.done[k];
      saveState(); render(); break;
    }
    case 'rep-preview': ui.preview = !ui.preview; render(); break;
    case 'rep-print': doPrint(buildReportHTML()); break;
    case 'letter-gen': {
      const k = state.kase;
      const err = $('#letter-err');
      const missing = [];
      if (!k.landlord.trim()) missing.push('landlord name');
      if (!k.deposit.trim()) missing.push('deposit amount');
      if (!k.moveOut) missing.push('move-out date');
      if (!k.address.trim()) missing.push('property address');
      if (missing.length) { err.innerHTML = '<p class="ferr">Please fill: ' + esc(missing.join(', ')) + '.</p>'; break; }
      const tl = computeTimeline(k.moveOut, k.jurisdiction, k.leaseDays);
      ui.letter = buildLetter({
        date: fmtD(todayISO()), landlord: k.landlord.trim(), landlordAddr: k.landlordAddr.trim(),
        tenant: k.tenant.trim() || '[Your name]', address: k.address.trim(),
        deposit: k.deposit.trim(), currency: k.currency, moveOut: fmtD(k.moveOut),
        deadline: fmtD(tl.deadline), days: tl.days, jurisdiction: k.jurisdiction,
        leaseDays: k.leaseDays, forwarding: k.forwarding.trim()
      });
      render(); break;
    }
    case 'letter-copy': if (ui.letter) copyText(ui.letter); break;
    case 'letter-print':
      if (ui.letter) doPrint('<div class="pr-doc"><div style="white-space:pre-wrap;font-family:Georgia,serif">' + esc(ui.letter) + '</div>' +
        '<div class="pr-foot">' + esc(NOT_LEGAL) + '</div></div>');
      break;
    case 'bk-down': {
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'depositproof-backup-' + todayISO() + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      break;
    }
    case 'bk-up': $('#restore-file').click(); break;
    case 'reset-all':
      if (confirm('Delete ALL DepositProof data on this device? This cannot be undone. Export a backup first if needed.')) {
        state = blankState(); ui.letter = ''; ui.preview = false;
        saveState(); render();
      }
      break;
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.k !== undefined) {
    state.kase[el.dataset.k] = el.value;
    saveState();
    // Re-render only for jurisdiction (shows/hides lease-days + rule note)
    if (el.dataset.k === 'jurisdiction') render();
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'photo-camera' || el.id === 'photo-upload') {
    handlePhotoFile(el.files[0]);
    el.value = '';
  } else if (el.id === 'doc-file') {
    handleDocFile(el.files[0]);
    el.value = '';
  } else if (el.id === 'restore-file') {
    const f = el.files[0];
    el.value = '';
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const s = JSON.parse(fr.result);
        if (!s || typeof s !== 'object' || !s.kase) throw new Error('bad backup');
        state = Object.assign(blankState(), s);
        ui.letter = ''; ui.preview = false;
        saveState(); render();
        alert('Backup restored.');
      } catch (err) { alert('That file is not a valid DepositProof backup.'); }
    };
    fr.readAsText(f);
  } else if (el.dataset.chk !== undefined) {
    state.checks[el.dataset.chk] = el.checked;
    saveState(); render();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#lightbox').hidden) hideLightbox();
});

render();

} /* end UI guard */
