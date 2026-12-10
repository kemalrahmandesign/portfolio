import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { setEnv, mockReq, mockRes } from './helpers.mjs';
setEnv();
import http from 'node:http';
let stored0 = null; // set by reset()
const blobServer = http.createServer((rq, rs) => {
  const chunks = []; rq.on('data', c => chunks.push(c)); rq.on('end', () => {
    const p = new URL(rq.url, 'http://x').searchParams.get('pathname') || '';
    const send = (code, o) => { rs.writeHead(code, { 'content-type': 'application/json' }); rs.end(JSON.stringify(o)); };
    if (stored0.blobs.has(p)) return send(409, { error: { code: 'bad_request', message: 'This blob already exists, use allowOverwrite to overwrite it' } });
    stored0.blobs.set(p, Buffer.concat(chunks)); send(200, { url: 'https://store.private.blob.vercel-storage.com/' + p, downloadUrl: 'x', pathname: p, contentType: 'application/pdf', contentDisposition: 'inline' });
  });
});
await new Promise(r => blobServer.listen(0, '127.0.0.1', r));
process.env.VERCEL_BLOB_API_URL = 'http://127.0.0.1:' + blobServer.address().port;
const T = await import('../../api/_lib/tokens.mjs');
const H = await import('../../api/_lib/http.mjs');
const { default: unlock } = await import('../../api/unlock.mjs');
const { default: sendCode } = await import('../../api/send-code.mjs');
const { default: sign } = await import('../../api/sign.mjs');
const { default: webhook } = await import('../../api/stripe-webhook.mjs');
const { CONTRACT_VERSION, computeQuote } = await import('../../contract/terms.js');

// 1x1 transparent-ish PNG padded past the minimum size via a text chunk is overkill; build a real PNG with pdf-lib's own deps instead
import zlib from 'node:zlib';
function png(w = 200, h = 60) {
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * (w * 4 + 1) + 1 + x * 4; if (Math.abs(y - 30 - 15 * Math.sin(x / 12)) < 3) { raw[i] = 10; raw[i + 1] = 10; raw[i + 2] = 10; raw[i + 3] = 255; } else { raw[i] = (x * 7) & 255; raw[i + 3] = (x + y) % 5 === 0 ? 3 : 0; } }
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

/* ---- fake the outside world: Resend, Airtable, Vercel Blob, Stripe ---- */
let calls, stored, fail;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  url = String(url); const body = opts.body && typeof opts.body === 'string' ? opts.body : '';
  calls.push({ url, method: opts.method || 'GET', body });
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  if (url.includes('resend.com')) return fail.resend ? json({ message: 'no' }, 500) : json({ id: 'em_1' });
  if (url.includes('airtable.com')) { if (fail.airtable) return json({}, 422); if ((opts.method || 'GET') === 'GET') return json({ records: stored.airtable ? [{ id: 'recA', fields: { Status: stored.status } }] : [] }); if (opts.method === 'PATCH') { stored.status = JSON.parse(body).fields.Status; return json({ id: 'recA' }); } stored.airtable = JSON.parse(body).fields; stored.status = 'Signed'; return json({ id: 'recA' }); }
  if (url.includes('api.stripe.com')) {
    if (url.includes('/v1/prices/')) { const id = url.split('/').pop(); const m = { price_care: [7500, 'month'], price_gf: [25000, 'month'], price_setup: [35000, null] }[id]; return json({ id, active: true, currency: 'usd', unit_amount: fail.badPrice ? 1 : m[0], recurring: m[1] ? { interval: m[1], interval_count: 1 } : null, product: 'prod_' + id }); }
    if (url.includes('/v1/coupons')) { stored.coupon = body; return json({ id: 'cpn_1' }); }
    if (url.includes('/v1/checkout/sessions')) { stored.checkout = new URLSearchParams(body); return json({ id: 'cs_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }); }
  }
  throw new Error('unexpected fetch ' + url);
};
const reset = () => { calls = []; stored = stored0 = { blobs: new Map() }; fail = {}; H.resetRateLimits(); };

const D = () => crypto.randomUUID();
async function payload(over = {}, sel = { site: 'std', plan: 'care' }) {
  const documentId = over.documentId || D();
  const { token } = T.makeUnlockToken(documentId, Date.now() - 60_000);
  const email = 'jose@example.com';
  const { code, token: emailToken } = T.makeEmailCode(documentId, email);
  const q = computeQuote(sel);
  return { documentId, contractVersion: CONTRACT_VERSION, unlockToken: token, selection: sel, expect: { dueNowCents: q.dueNowCents, monthlyCents: q.plan?.monthlyCents ?? 0, oneTimeTotalCents: q.oneTimeTotalCents },
    client: { business: 'Peña & Sons Plumbing', contact: 'José Peña', address: '1 Main St', phone: '301-555-0100', email }, skipEmailVerify: false, emailToken, emailCode: code,
    consent: true, typedName: 'José Peña', signature: png(), strokes: 2, ...over };
}
const post = async (fn, body, headers) => { const res = mockRes(); await fn(mockReq(body, headers), res); return res; };

test('unlock: wrong PIN rejected, right PIN gives a document-bound token, brute force is throttled', async () => {
  reset(); const documentId = D();
  assert.equal((await post(unlock, { pin: 'nope', documentId })).code, 401);
  const ok = await post(unlock, { pin: 'correct-horse-9', documentId }); assert.equal(ok.code, 200);
  assert.ok(T.checkUnlockToken(ok.body.token, documentId)); assert.equal(T.checkUnlockToken(ok.body.token, D()), null);
  assert.equal((await post(unlock, { pin: 'x', documentId: 'not-a-uuid' })).code, 400);
  reset(); let last; for (let i = 0; i < 7; i++) last = await post(unlock, { pin: 'bad' + i, documentId }); assert.equal(last.code, 429);
});

test('send-code needs the unlock token (no open mail relay)', async () => {
  reset(); const documentId = D();
  assert.equal((await post(sendCode, { documentId, email: 'a@b.co' })).code, 401);
  assert.equal(calls.length, 0);
  const { token } = T.makeUnlockToken(documentId);
  const r = await post(sendCode, { documentId, unlockToken: token, email: 'a@b.co' }); assert.equal(r.code, 200); assert.ok(r.body.token);
  assert.equal((await post(sendCode, { documentId, unlockToken: token, email: 'a@b.co\r\nBcc: evil@x.com' })).code, 400);
});

test('happy path: PDF with full terms, both emails, Airtable, Stripe deposit session, private blob', async () => {
  reset(); const body = await payload(); const r = await post(sign, body);
  assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.ok, true); assert.deepEqual(r.body.warnings, []); assert.ok(r.body.nextStep.startsWith('https://checkout.stripe.com'));
  const pdf = await PDFDocument.load(Buffer.from(r.body.pdfBase64, 'base64')); assert.ok(pdf.getPageCount() >= 5);
  assert.ok([...stored.blobs.keys()].some(k => k.endsWith(body.documentId + '.pdf')) && [...stored.blobs.keys()].some(k => k.endsWith('.json')));
  const mails = calls.filter(c => c.url.includes('resend')); assert.equal(mails.length, 2);
  const m0 = JSON.parse(mails[0].body); assert.equal(m0.reply_to, 'kemal@example.com'); assert.equal(m0.to[0], 'jose@example.com'); assert.ok(m0.attachments[0].content.length > 1000);
  assert.equal(JSON.parse(mails[1].body).to[0], 'kemal@example.com');
  assert.equal(stored.airtable['Due at signing'], 1000); assert.equal(stored.airtable.Status, 'Signed'); assert.match(stored.airtable['Content Hash'], /^[0-9a-f]{64}$/); assert.equal(stored.airtable['Email Verified'], true);
  const c = stored.checkout; assert.equal(c.get('mode'), 'payment'); assert.equal(c.get('line_items[0][price_data][unit_amount]'), '100000'); assert.equal(c.get('client_reference_id'), body.documentId);
  assert.equal(c.get('payment_intent_data[setup_future_usage]'), 'off_session'); assert.equal(c.get('customer_creation'), 'always');
});

test('browser-sent totals can not change what is signed or charged', async () => {
  reset(); const body = await payload(); body.expect.dueNowCents = 100; body.totals = { dueNowCents: 100 }; body.selection.price = 1;
  const r = await post(sign, body); assert.equal(r.code, 409); assert.equal(stored.blobs.size, 0); assert.equal(calls.length, 0);
  reset(); const b2 = await payload(); b2.selection.discount = { oneTime: { type: 'percent', value: 90 } }; // sneaky discount, but amounts still "expected" at list
  assert.equal((await post(sign, b2)).code, 409);
});

test('discount is applied identically in PDF record, Airtable, Stripe', async () => {
  reset(); const sel = { site: 'std', plan: 'care', discount: { label: 'Friends and family', oneTime: { type: 'percent', value: 25 }, monthly: { type: 'fixed', value: 25 } } };
  const r = await post(sign, await payload({}, sel)); assert.equal(r.code, 200);
  assert.equal(stored.airtable['Due at signing'], 750); assert.equal(stored.airtable.Monthly, 50); assert.match(stored.airtable.Discount, /Friends and family/);
  assert.equal(stored.checkout.get('line_items[0][price_data][unit_amount]'), '75000');
});

test('plan-only is a subscription, with the setup fee and a monthly coupon scoped to the plan', async () => {
  reset(); const sel = { plan: 'gf', discount: { monthly: { type: 'percent', value: 20 } } };
  const r = await post(sign, await payload({}, sel)); assert.equal(r.code, 200, JSON.stringify(r.body));
  const c = stored.checkout; assert.equal(c.get('mode'), 'subscription'); assert.equal(c.get('line_items[0][price]'), 'price_gf'); assert.equal(c.get('line_items[1][price]'), 'price_setup'); assert.equal(c.get('discounts[0][coupon]'), 'cpn_1');
  assert.match(stored.coupon, /amount_off=5000/); assert.match(stored.coupon, /applies_to\[products\]\[0\]=prod_price_gf/);
});

test('a Stripe price that drifted from the contract aborts checkout but the signing still stands', async () => {
  reset(); fail.badPrice = true; const r = await post(sign, await payload({}, { plan: 'care' }));
  assert.equal(r.code, 200); assert.equal(r.body.nextStep, null); assert.ok(r.body.warnings.some(w => /Stripe/.test(w)));
});

test('rejects: no/expired/foreign unlock token, bad email code, no consent, empty signature, old version', async () => {
  reset(); const run = async (mut, code) => { const b = await payload(); mut(b); const r = await post(sign, b); assert.equal(r.code, code, JSON.stringify(r.body)); assert.equal(stored.blobs.size, 0, 'nothing may be stored'); H.resetRateLimits(); };
  await run(b => { delete b.unlockToken; }, 401);
  await run(b => { b.unlockToken = T.makeUnlockToken(D()).token; }, 401);
  await run(b => { b.unlockToken = T.makeUnlockToken(b.documentId, Date.now() - T.UNLOCK_TTL_MS - 5000).token; }, 401);
  await run(b => { b.emailCode = b.emailCode === '123456' ? '654321' : '123456'; }, 400);
  await run(b => { b.client.email = 'someone-else@example.com'; }, 400);
  await run(b => { b.consent = false; }, 400);
  await run(b => { b.typedName = ' '; }, 400);
  await run(b => { b.signature = 'data:image/png;base64,AAAA'; }, 400);
  await run(b => { b.signature = 'data:text/html;base64,PHNjcmlwdD4='; }, 400);
  await run(b => { b.strokes = 0; }, 400);
  await run(b => { b.contractVersion = '2020-01-01'; }, 409);
  await run(b => { b.documentId = 'nope'; }, 400);
});

test('skipping email verification is allowed only explicitly, and is recorded', async () => {
  reset(); const b = await payload(); b.skipEmailVerify = true; delete b.emailCode; delete b.emailToken;
  const r = await post(sign, b); assert.equal(r.code, 200); assert.equal(stored.airtable['Email Verified'], false);
});

test('double submit can not create two agreements', async () => {
  reset(); const b = await payload(); assert.equal((await post(sign, b)).code, 200); const again = await post(sign, b); assert.equal(again.code, 409); assert.equal(calls.filter(c => c.url.includes('resend')).length, 2);
});

test('failures after signing are reported, never hidden or fatal', async () => {
  reset(); fail.airtable = true; fail.resend = true; const r = await post(sign, await payload());
  assert.equal(r.code, 200); assert.equal(r.body.mailed.client, false); assert.ok(r.body.warnings.length >= 3); assert.ok(r.body.pdfBase64.length > 1000);
});

test('names outside the PDF font do not crash the build and are flagged', async () => {
  reset(); const r = await post(sign, await payload({ typedName: 'Nguyễn 王 Minh', client: { business: 'Phở 王', contact: 'Nguyễn Minh', address: '', phone: '3015550100', email: 'jose@example.com' } }));
  assert.equal(r.code, 200, JSON.stringify(r.body)); const j = [...stored.blobs.entries()].find(([k]) => k.endsWith('.json'))[1]; assert.ok(String(j).includes('王'), 'exact text kept in the JSON record');
});

test('HTML in client fields is escaped in emails', async () => {
  reset(); await post(sign, await payload({ client: { business: '<img src=x onerror=alert(1)>', contact: 'A "B"', address: '', phone: '3015550100', email: 'jose@example.com' } }));
  const html = JSON.parse(calls.filter(c => c.url.includes('resend'))[1].body).html; assert.ok(!html.includes('<img src=x')); 
});

test('stripe webhook: bad signature rejected; good one flips status once and emails Kemal once', async () => {
  reset(); const Stripe = (await import('stripe')).default; const s = new Stripe('sk_test_123');
  const id = D(); stored.airtable = {}; stored.status = 'Signed';
  const evt = JSON.stringify({ id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: { object: 'checkout.session', mode: 'payment', payment_status: 'paid', client_reference_id: id, amount_total: 100000, customer_details: { email: 'jose@example.com' } } } });
  const sig = s.webhooks.generateTestHeaderString({ payload: evt, secret: 'whsec_test' });
  const mk = (sg) => { const { Readable } = require_stream(); const rq = Readable.from([Buffer.from(evt)]); rq.method = 'POST'; rq.headers = { 'stripe-signature': sg }; return rq; };
  let res = mockRes(); await webhook(mk('t=1,v1=bad'), res); assert.equal(res.code, 400);
  res = mockRes(); await webhook(mk(sig), res); assert.equal(res.code, 200); assert.equal(stored.status, 'Deposit paid');
  assert.equal(calls.filter(c => c.url.includes('resend')).length, 1);
  res = mockRes(); await webhook(mk(sig), res); assert.equal(res.code, 200); assert.equal(calls.filter(c => c.url.includes('resend')).length, 1, 'retry must not email again');
});
import { Readable } from 'node:stream';
const require_stream = () => ({ Readable });

test.after(() => blobServer.close());
