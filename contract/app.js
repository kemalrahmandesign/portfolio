/* Contract page. Everything shown here comes from terms.js; the server
   recomputes every amount again, so nothing on this page decides what is charged. */
import {
  CONTRACT_VERSION, SECTIONS, SITES, LOGO, PLANS, TIMELINE, PAYMENT_STEPS, CONSENT_TEXT, INTENT_TEXT,
  SETUP_FEE_CENTS, DISCOUNT_LIMITS, money, computeQuote, QuoteError,
} from './terms.js';

const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const uuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const x = [...b].map(v => v.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};

const S = {
  documentId: uuid(), site: 'std', logo: false, plan: 'gf', hasSite: false,
  discOne: { type: 'none', value: '' }, discMo: { type: 'none', value: '' }, waiveSetup: false, label: '',
  unlock: null, emailToken: null, emailFor: '', skipVerify: false, strokes: 0, ink: 0, busy: false, signed: false, quote: null, quoteErr: '', pdf: null,
};
const DEF = { site: 'std', logo: false, plan: 'gf', hasSite: false };

/* ---------- static render from terms.js ---------- */
const priceOf = c => h('span', { class: 'p num' }, money(c));
function opt(type, name, id, value, title, short, priceNode, extra = {}) {
  return h('label', { class: 'opt' + (extra.none ? ' no' : '') }, h('input', { type, name, id, value }), h('b', {}, title), priceNode, h('small', {}, short || ''));
}
function renderPicker() {
  const sites = $('siteOpts'), plans = $('planOpts');
  for (const [k, s] of Object.entries(SITES)) sites.append(opt('radio', 'site', 'site-' + k, k, s.name, s.short, h('span', { class: 'p num', id: 'sp-' + k }, money(s.cents))));
  sites.append(opt('radio', 'site', 'site-none', 'none', 'No website', '', h('span', { class: 'p' }), { none: true }));
  $('logoOpts').append(opt('checkbox', 'logo', 'logo', 'logo', LOGO.name, LOGO.short, h('span', { class: 'p num', id: 'sp-logo' }, money(LOGO.cents))));
  for (const [k, p] of [['gf', PLANS.gf], ['care', PLANS.care]]) plans.append(opt('radio', 'plan', 'plan-' + k, k, p.name, p.short, h('span', { class: 'p num', id: 'sp-' + k }, money(p.cents) + '/mo')));
  plans.append(opt('radio', 'plan', 'plan-none', 'none', 'No monthly plan', '', h('span', { class: 'p' }), { none: true }));
}

function renderTerms() {
  const root = $('terms'), toc = $('toc');
  const link = (id, t) => toc.append(h('a', { href: '#' + id }, t));
  for (const s of SECTIONS) {
    link(s.id, s.title);
    const sec = h('section', { class: 'term', id: s.id }, h('div', { class: 'term-h' }, h('p', { class: 'mono' }, 'Section ' + s.number), h('h2', {}, s.title), h('p', { class: 'hint' }, s.lead)));
    const body = h('div');
    if (s.id === 'included') body.append(includedCards());
    if (s.id === 'payment') body.append(h('ol', { class: 'steps' }, PAYMENT_STEPS.map(p => h('li', {}, h('b', {}, p.title), p.text))));
    if (s.id === 'timeline') body.append(timelineChart());
    const dl = h('dl');
    for (const it of s.items) {
      if (s.id === 'included' && /^(Standard|Video|Logo|Care|Get Found,)/.test(it.term)) continue; // shown as cards above
      dl.append(h('dt', {}, it.term), h('dd', {}, it.text, it.bullets ? h('ul', {}, it.bullets.map(b => h('li', {}, b))) : null));
    }
    body.append(dl); sec.append(body); root.append(sec);
  }
  link('sign', 'Sign');
}
function includedCards() {
  const card = (title, price, lead, lists) => h('article', { class: 'card' }, h('header', {}, h('h3', {}, title), h('span', { class: 'price num' }, price)), lead ? h('p', {}, lead) : null, ...lists);
  const ul = a => h('ul', {}, a.map(x => h('li', {}, x)));
  return h('div', { class: 'cards' },
    card(SITES.std.name, money(SITES.std.cents), '', [ul(SITES.std.includes)]),
    card(SITES.video.name, money(SITES.video.cents), SITES.video.lead, [ul(SITES.video.includes)]),
    card(LOGO.name, money(LOGO.cents), '', [ul(LOGO.includes)]),
    card(PLANS.care.name, money(PLANS.care.cents) + '/mo', '', [ul(PLANS.care.includes)]),
    card(PLANS.gf.name, money(PLANS.gf.cents) + '/mo', PLANS.gf.lead, [h('h4', {}, 'First month (setup)'), ul(PLANS.gf.setup), h('h4', {}, 'Every month'), ul(PLANS.gf.monthly)]),
  );
}
function timelineChart() {
  const MAX = 4, wrap = h('div', { class: 'tl' });
  for (const t of TIMELINE) {
    const rng = h('div', { class: 'rng' });
    rng.style.left = (t.weeks[0] / MAX * 100) + '%'; rng.style.width = ((t.weeks[1] - t.weeks[0]) / MAX * 100) + '%';
    wrap.append(h('div', { class: 'row' }, h('span', {}, t.name), h('div', { class: 'track' }, rng), h('span', { class: 'num' }, t.weeks[0] + '–' + t.weeks[1] + ' weeks')));
  }
  wrap.append(h('div', { class: 'axis' }, h('span'), h('div', { class: 'ticks' }, [0, 1, 2, 3, 4].map(w => h('span', {}, String(w)))), h('span', {}, 'weeks')));
  return wrap;
}

/* ---------- selection and quote ---------- */
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
function selection() {
  const unlocked = !!S.unlock;
  return {
    site: S.site, logo: S.logo, plan: S.plan, hasSite: unlocked && S.hasSite,
    discount: unlocked ? {
      label: S.label, waiveSetup: S.waiveSetup,
      oneTime: S.discOne.type === 'none' ? null : { type: S.discOne.type, value: num(S.discOne.value) },
      monthly: S.discMo.type === 'none' ? null : { type: S.discMo.type, value: num(S.discMo.value) },
    } : {},
  };
}
function recompute() {
  try { S.quote = computeQuote(selection()); S.quoteErr = ''; }
  catch (e) { if (!(e instanceof QuoteError)) throw e; S.quote = null; S.quoteErr = e.message; }
  renderQuote(); renderDiscountUi(); renderSummary();
}

function li(label, value, cls = '') { return h('li', { class: cls }, h('span', {}, label), h('span', { class: 'num' }, value)); }
function quoteRows(q) {
  const rows = [];
  for (const i of q.items) rows.push(li(i.label, money(i.cents)));
  if (q.setupListCents) rows.push(li('Get Found setup' + (q.setupWaived ? ' (waived)' : ''), q.setupWaived ? h('s', {}, money(q.setupListCents)) : money(q.setupCents)));
  if (q.oneTimeDiscountCents) rows.push(li(q.discountLabel, '−' + money(q.oneTimeDiscountCents), 'minus'));
  return rows;
}
function renderQuote() {
  const q = S.quote;
  $('lines').replaceChildren(); $('sums').replaceChildren();
  $('toSign').setAttribute('aria-disabled', q ? 'false' : 'true');
  if (!q) {
    $('dueNow').textContent = '—'; $('barNow').textContent = '—'; $('barMo').textContent = '';
    $('dueNowNote').textContent = S.quoteErr || 'Pick a service to see your totals.'; $('planNote').textContent = ''; return;
  }
  $('dueNow').textContent = money(q.dueNowCents); $('barNow').textContent = money(q.dueNowCents);
  $('barMo').textContent = q.plan ? money(q.plan.monthlyCents) + '/mo' : '';
  $('dueNowNote').textContent = q.dueNowCents ? 'Paid when you sign. Work starts once it arrives.' : (q.plan?.startsOn === 'signing' ? 'Nothing due at signing. Your plan bills monthly in Stripe.' : 'Nothing due at signing.');
  $('lines').append(...quoteRows(q));
  const sum = (k, v, list) => h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, list ? h('s', {}, list) : null, v));
  const rows = [];
  if (q.finalPaymentCents) rows.push(sum(q.finalDueLabel, money(q.finalPaymentCents)));
  if (q.oneTimeTotalCents) rows.push(sum('One-time total', money(q.oneTimeTotalCents)));
  if (q.plan) rows.push(sum('Monthly, through Stripe', money(q.plan.monthlyCents) + '/mo', q.plan.discountCents ? money(q.plan.listCents) : ''));
  $('sums').append(...rows);
  let note = '';
  if (q.plan) {
    const start = q.plan.startsOn === 'launch' ? 'Starts on launch day' : 'Starts on signing day';
    note = q.plan.minMonths ? `${start}. ${q.plan.minMonths}-month minimum (${money(q.plan.minTotalCents)}), then month to month.` : `${start}. Month to month; cancel with 30 days’ notice.`;
  }
  $('planNote').textContent = note;
}
function renderSummary() {
  const box = $('signSummary'); box.replaceChildren();
  const q = S.quote;
  if (!q) { box.append(h('p', { class: 'err' }, S.quoteErr || 'Pick at least one service above.')); return; }
  box.append(h('ul', { class: 'lines' }, ...quoteRows(q)));
  const d = h('dl', { class: 'sums' });
  const row = (k, v) => d.append(h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, v)));
  row('Due at signing', money(q.dueNowCents));
  if (q.finalPaymentCents) row(q.finalDueLabel, money(q.finalPaymentCents));
  if (q.plan) row(`${q.plan.name}, monthly (${q.plan.startsOn === 'launch' ? 'from launch day' : 'from signing day'})`, money(q.plan.monthlyCents) + '/mo');
  box.append(d);
  if (q.hasDiscount) box.append(h('p', { class: 'note' }, 'A discount is applied. It is part of this agreement and shown in Schedule A.'));
}

/* ---------- Kemal-only discount panel ---------- */
function renderDiscountUi() {
  const on = !!S.unlock;
  $('discPanel').hidden = !on;
  const gfNoSite = S.plan === 'gf' && S.site === 'none';
  $('dSetupRow').hidden = !(on && gfNoSite && !S.hasSite);
  $('dHasSiteRow').hidden = !(on && gfNoSite);
  const hasOne = S.site !== 'none' || S.logo;
  $('dOneType').disabled = !hasOne; $('dMoType').disabled = S.plan === 'none';
  $('dOneVal').disabled = !hasOne || S.discOne.type === 'none'; $('dMoVal').disabled = S.plan === 'none' || S.discMo.type === 'none';
  $('dOneVal').max = S.discOne.type === 'percent' ? DISCOUNT_LIMITS.maxPercent : ''; $('dMoVal').max = S.discMo.type === 'percent' ? DISCOUNT_LIMITS.maxPercent : '';
  const err = $('discErr'); err.hidden = !(on && S.quoteErr); err.textContent = S.quoteErr;
}

/* ---------- form events ---------- */
function syncForm() {
  $('site-' + S.site).checked = true; $('plan-' + S.plan).checked = true; $('logo').checked = S.logo;
  $('dHasSite').checked = S.hasSite; $('dSetup').checked = S.waiveSetup;
  $('dOneType').value = S.discOne.type; $('dOneVal').value = S.discOne.value; $('dMoType').value = S.discMo.type; $('dMoVal').value = S.discMo.value; $('dLabel').value = S.label;
}
$('pick').addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'site') S.site = t.value; else if (t.name === 'plan') S.plan = t.value; else if (t.id === 'logo') S.logo = t.checked;
  else if (t.id === 'dHasSite') S.hasSite = t.checked; else if (t.id === 'dSetup') S.waiveSetup = t.checked;
  else if (t.id === 'dOneType') { S.discOne = { type: t.value, value: t.value === 'none' ? '' : S.discOne.value }; $('dOneVal').value = S.discOne.value; }
  else if (t.id === 'dMoType') { S.discMo = { type: t.value, value: t.value === 'none' ? '' : S.discMo.value }; $('dMoVal').value = S.discMo.value; }
  if (S.plan !== 'gf' || S.site !== 'none') { S.hasSite = false; S.waiveSetup = false; $('dHasSite').checked = false; $('dSetup').checked = false; }
  if (S.hasSite) { S.waiveSetup = false; $('dSetup').checked = false; }
  recompute();
});
$('pick').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'dOneVal') S.discOne.value = t.value; else if (t.id === 'dMoVal') S.discMo.value = t.value; else if (t.id === 'dLabel') S.label = t.value; else return;
  recompute();
});
$('pick').addEventListener('submit', e => e.preventDefault());
$('reset').addEventListener('click', () => {
  Object.assign(S, DEF, { discOne: { type: 'none', value: '' }, discMo: { type: 'none', value: '' }, waiveSetup: false, label: '' }); syncForm(); recompute();
});
$('toSign').addEventListener('click', e => { if (!S.quote) e.preventDefault(); });

/* ---------- unlock (Kemal's PIN) ---------- */
async function api(path, body) {
  let r;
  try { r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit' }); }
  catch { throw Object.assign(new Error('No connection. Check the internet and try again. Nothing was submitted.'), { status: 0 }); }
  let j = {}; try { j = await r.json(); } catch { /* non-JSON error page */ }
  if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
  return j;
}
const show = (el, msg) => { el.textContent = msg || ''; el.hidden = !msg; };

$('prep').addEventListener('click', () => { if (S.unlock) return; $('pinForm').hidden = false; $('prep').hidden = true; $('pin').focus(); });
$('pinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const pin = $('pin').value; if (!pin) return;
  $('pinGo').disabled = true; show($('pinErr'), '');
  try {
    const r = await api('/api/unlock', { pin, documentId: S.documentId });
    S.unlock = { token: r.token, at: r.unlockedAt, exp: r.expiresAt };
    $('pin').value = ''; applyLock(); recompute();
  } catch (err) { show($('pinErr'), err.message); $('pin').select(); }
  finally { $('pinGo').disabled = false; }
});
function lock(msg) { S.unlock = null; $('pin').value = ''; applyLock(msg); recompute(); }
function applyLock(msg) {
  const on = !!S.unlock, flow = $('flow');
  flow.inert = !on || S.signed; flow.classList.toggle('locked', !on);
  $('lockChip').hidden = !on;
  const line = $('unlockedLine');
  if (on) {
    $('prep').hidden = true; $('pinForm').hidden = true; line.hidden = false;
    line.textContent = 'Approved by Kemal Rahman at ' + new Date(S.unlock.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '. Discount and setup-fee options are now available above.';
    tick();
  } else {
    line.hidden = true; $('prep').hidden = !!msg; $('pinForm').hidden = !msg; show($('pinErr'), msg || '');
  }
}
$('lockNow').addEventListener('click', () => lock());
function tick() {
  if (!S.unlock) return;
  const left = S.unlock.exp - Date.now();
  if (left <= 0) return lock('Kemal’s approval expired. Unlock again to sign.');
  const m = Math.ceil(left / 60000);
  $('lockText').textContent = 'Unlocked · ' + (m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min') + ' left';
}
setInterval(tick, 20000);

/* ---------- email code ---------- */
const emailVal = () => $('cEmail').value.trim();
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
$('sendCode').addEventListener('click', async () => {
  const email = emailVal(); show($('codeErr'), '');
  if (!emailOk(email)) { show($('codeErr'), 'Enter a valid email address first.'); $('cEmail').focus(); return; }
  $('sendCode').disabled = true;
  try {
    const r = await api('/api/send-code', { documentId: S.documentId, unlockToken: S.unlock.token, email });
    S.emailToken = r.token; S.emailFor = email.toLowerCase(); S.skipVerify = false;
    $('cCode').disabled = false; $('cCode').value = ''; $('cCode').focus();
    show($('codeNote'), 'Code sent to ' + email + '. It works for 10 minutes.');
  } catch (err) { if (err.status === 401) lock(err.message); show($('codeErr'), err.message); }
  finally { setTimeout(() => { $('sendCode').disabled = false; }, 15000); }
});
$('cEmail').addEventListener('input', () => {
  if (S.emailToken && emailVal().toLowerCase() !== S.emailFor) { S.emailToken = null; S.emailFor = ''; $('cCode').value = ''; $('cCode').disabled = true; show($('codeNote'), ''); show($('codeErr'), 'Email changed. Send a new code.'); }
});
$('cCode').addEventListener('input', () => { $('cCode').value = $('cCode').value.replace(/\D/g, '').slice(0, 6); });
$('skipCode').addEventListener('click', () => {
  S.skipVerify = !S.skipVerify;
  $('skipCode').textContent = S.skipVerify ? 'Verification skipped (tap to undo)' : 'Continue without verifying (Kemal only)';
  show($('codeNote'), S.skipVerify ? 'Not verified. The agreement will record that the email was not verified.' : ''); show($('codeErr'), '');
});

/* ---------- signature pad ---------- */
const pad = $('pad'), ctx = pad.getContext('2d');
let drawing = false, last = null, strokeBox = null;
ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a0a0a';
const pos = e => { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * pad.width / r.width, y: (e.clientY - r.top) * pad.height / r.height, p: e.pressure > 0 && e.pointerType === 'pen' ? e.pressure : .5 }; };
function seg(a, b) {
  ctx.lineWidth = 4 + (a.p + b.p) * 3; ctx.beginPath(); ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); ctx.lineTo(b.x, b.y); ctx.stroke();
  S.ink += Math.hypot(b.x - a.x, b.y - a.y);
  strokeBox.x0 = Math.min(strokeBox.x0, b.x); strokeBox.x1 = Math.max(strokeBox.x1, b.x); strokeBox.y0 = Math.min(strokeBox.y0, b.y); strokeBox.y1 = Math.max(strokeBox.y1, b.y);
}
pad.addEventListener('pointerdown', e => {
  if (S.signed || !e.isPrimary) return;
  e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e);
  strokeBox ||= { x0: last.x, x1: last.x, y0: last.y, y1: last.y };
  S.strokes++; $('padHint').classList.add('gone');
  seg(last, { x: last.x + .01, y: last.y + .01, p: last.p });
});
pad.addEventListener('pointermove', e => {
  if (!drawing) return; e.preventDefault();
  for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) { const p = pos(ev); seg(last, p); last = p; }
});
const end = e => { if (!drawing) return; drawing = false; try { pad.releasePointerCapture(e.pointerId); } catch { /* already released */ } };
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => pad.addEventListener(n, end));
['touchstart', 'touchmove'].forEach(n => pad.addEventListener(n, e => e.preventDefault(), { passive: false }));
pad.addEventListener('contextmenu', e => e.preventDefault());
function clearPad() { ctx.clearRect(0, 0, pad.width, pad.height); S.strokes = 0; S.ink = 0; strokeBox = null; $('padHint').classList.remove('gone'); }
$('padClear').addEventListener('click', clearPad);
function padPng() {
  const b = strokeBox, m = 14, x = Math.max(0, b.x0 - m), y = Math.max(0, b.y0 - m), w = Math.min(pad.width - x, b.x1 - b.x0 + 2 * m), hh = Math.min(pad.height - y, b.y1 - b.y0 + 2 * m);
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(hh);
  c.getContext('2d').drawImage(pad, x, y, w, hh, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

/* ---------- sign ---------- */
const val = id => $(id).value.trim();
function firstProblem() {
  if (!S.unlock) return ['pin', 'Kemal needs to unlock signing first.'];
  if (!S.quote) return ['pick', S.quoteErr || 'Pick at least one service.'];
  if (!val('cBiz')) return ['cBiz', 'Enter the business name.'];
  if (!val('cName')) return ['cName', 'Enter the contact name.'];
  if (val('cPhone').replace(/\D/g, '').length < 7) return ['cPhone', 'Enter a phone number.'];
  if (!emailOk(val('cEmail'))) return ['cEmail', 'Enter a valid email address.'];
  if (!S.skipVerify) {
    if (!S.emailToken || S.emailFor !== val('cEmail').toLowerCase()) return ['sendCode', 'Tap “Email me a code” and verify the email.'];
    if (!/^\d{6}$/.test($('cCode').value)) return ['cCode', 'Type the 6-digit code from the email.'];
  }
  if (!$('consent').checked) return ['consent', 'Tick the consent box to sign electronically.'];
  if (val('typed').length < 2) return ['typed', 'Type your full name.'];
  if (S.strokes < 1 || S.ink < 120) return ['pad', 'Draw your signature in the box.'];
  return null;
}
$('signBtn').addEventListener('click', async () => {
  if (S.busy || S.signed) return;
  const bad = firstProblem();
  if (bad) { show($('signErr'), bad[1]); $(bad[0] === 'pin' ? 'stepUnlock' : bad[0] === 'pick' ? 'estimate' : bad[0]).scrollIntoView({ block: 'center' }); if (bad[0] !== 'pad' && bad[0] !== 'pick' && bad[0] !== 'pin') $(bad[0]).focus({ preventScroll: true }); return; }
  show($('signErr'), ''); S.busy = true;
  const btn = $('signBtn'); btn.disabled = true; btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true'); $('signLbl').textContent = 'Signing…';
  const q = S.quote;
  try {
    const r = await api('/api/sign', {
      documentId: S.documentId, contractVersion: CONTRACT_VERSION, unlockToken: S.unlock.token,
      selection: selection(),
      expect: { dueNowCents: q.dueNowCents, monthlyCents: q.plan?.monthlyCents ?? 0, oneTimeTotalCents: q.oneTimeTotalCents },
      client: { business: val('cBiz'), contact: val('cName'), address: val('cAddr'), phone: val('cPhone'), email: val('cEmail') },
      skipEmailVerify: S.skipVerify, emailToken: S.emailToken, emailCode: $('cCode').value,
      consent: $('consent').checked, typedName: val('typed'), signature: padPng(), strokes: S.strokes,
    });
    finish(r, val('cEmail'));
  } catch (err) {
    if (err.status === 401) lock(err.message);
    show($('signErr'), err.message);
    btn.disabled = false; btn.classList.remove('busy'); btn.removeAttribute('aria-busy'); $('signLbl').textContent = 'Sign agreement'; S.busy = false;
  }
});

function finish(r, email) {
  S.signed = true; S.busy = false; S.unlock = null; S.pdf = r.pdfBase64;
  $('flow').inert = true; $('flow').hidden = true; $('stepUnlock').hidden = true; $('lockChip').hidden = true; $('discPanel').hidden = true; $('pick').inert = true;
  const mailed = r.mailed || {};
  $('doneMsg').textContent = mailed.client && mailed.kemal ? `A copy was emailed to ${email} and to Kemal.` : mailed.client ? `A copy was emailed to ${email}.` : 'Your signature is saved. Kemal will send you your copy.';
  const pay = $('payBtn');
  if (r.nextStep) { pay.href = r.nextStep; pay.hidden = false; } else pay.hidden = true;
  const list = $('warnList'); list.replaceChildren(...(r.warnings || []).map(w => h('li', {}, w)));
  $('forKemal').hidden = !(r.warnings || []).length;
  const d = $('done'); d.hidden = false; d.focus(); d.scrollIntoView({ block: 'center' });
  window.removeEventListener('beforeunload', warnLeave);
}
$('dlPdf').addEventListener('click', () => {
  if (!S.pdf) return;
  const bytes = Uint8Array.from(atob(S.pdf), c => c.charCodeAt(0));
  const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), download: `Services-Agreement-${S.documentId.slice(0, 8)}.pdf` });
  document.body.append(a); a.click(); a.remove();
});
$('newDoc').addEventListener('click', () => location.reload());

function warnLeave(e) { if (!S.signed && (val('cBiz') || val('cName') || S.strokes)) { e.preventDefault(); e.returnValue = ''; } }
window.addEventListener('beforeunload', warnLeave);

/* a stale error should not outlive the fix */
$('flow').addEventListener('input', () => show($('signErr'), ''));
$('flow').addEventListener('change', () => show($('signErr'), ''));
pad.addEventListener('pointerdown', () => show($('signErr'), ''));

/* ---------- boot ---------- */
renderPicker(); renderTerms();
$('consentText').textContent = CONSENT_TEXT; $('intentText').textContent = INTENT_TEXT;
$('footVer').textContent = 'Version ' + CONTRACT_VERSION;
syncForm(); applyLock(); recompute();
