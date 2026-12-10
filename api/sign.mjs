/* POST /api/sign: the signing endpoint. Order of work:
   1 verify tokens, rate limit   2 recompute every amount server-side
   3 build record + content hash 4 build PDF
   5 store PDF (the commit point) + JSON record   6 Airtable
   7 Stripe Checkout             8 emails
   After step 5 the agreement IS signed; anything that fails later is reported
   as a warning instead of undoing or hiding the signing. */
import { route, HttpError, readJson, clientIp, rateLimit, isUuid, validEmail, clean } from './_lib/http.mjs';
import { checkUnlockToken, checkEmailCode } from './_lib/tokens.mjs';
import { CONTRACT_VERSION, computeQuote, QuoteError, canonicalJson } from '../contract/terms.js';
import { buildRecord, sha256 } from './_lib/record.mjs';
import { buildPdf } from './_lib/pdf.mjs';
import { storeBytes } from './_lib/blob.mjs';
import { createContractRow } from './_lib/airtable.mjs';
import { createCheckout } from './_lib/stripe.mjs';
import { sendMail, emailBodies } from './_lib/mail.mjs';
import { env } from './_lib/env.mjs';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export default route(async (req, res, send) => {
  const ip = clientIp(req);
  if (!rateLimit('sign:' + ip, 10, 60 * 60 * 1000)) throw new HttpError(429, 'Too many attempts. Try again later.');
  const b = readJson(req, 1_500_000);

  if (!isUuid(b.documentId)) throw new HttpError(400, 'Reload the page and try again.');
  const unlock = checkUnlockToken(b.unlockToken, b.documentId);
  if (!unlock) throw new HttpError(401, "Kemal's approval is missing or expired. Unlock again, then sign.");
  if (b.contractVersion !== CONTRACT_VERSION) throw new HttpError(409, 'The agreement was updated. Reload the page and start again.');

  let quote;
  try { quote = computeQuote(b.selection); } catch (e) { if (e instanceof QuoteError) throw new HttpError(400, e.message); throw e; }
  // The browser may tell us what it showed, but never what to charge. If it differs, stop.
  const ex = b.expect || {};
  if (ex.dueNowCents !== quote.dueNowCents || ex.monthlyCents !== (quote.plan?.monthlyCents ?? 0) || ex.oneTimeTotalCents !== quote.oneTimeTotalCents) {
    throw new HttpError(409, 'The prices on your screen are out of date. Reload and check the summary before signing.');
  }

  const c = b.client || {};
  const client = { business: clean(c.business, 120), contact: clean(c.contact, 100), address: clean(c.address, 240), phone: clean(c.phone, 40), email: clean(c.email, 254) };
  if (!client.business || !client.contact || !client.phone) throw new HttpError(400, 'Business, contact and phone are required.');
  if (!validEmail(client.email)) throw new HttpError(400, 'Enter a valid email address.');
  if (client.phone.replace(/\D/g, '').length < 7) throw new HttpError(400, 'Enter a valid phone number.');

  const typedName = clean(b.typedName, 100);
  if (typedName.length < 2) throw new HttpError(400, 'Type your full name.');
  if (b.consent !== true) throw new HttpError(400, 'Tick the electronic-signing consent box.');

  let emailVerified = false;
  if (b.skipEmailVerify === true) emailVerified = false;
  else {
    if (!rateLimit('codefail-gate:' + ip, 12, 10 * 60 * 1000)) throw new HttpError(429, 'Too many code attempts. Wait a few minutes.');
    if (!checkEmailCode(b.documentId, client.email, String(b.emailCode || ''), String(b.emailToken || ''))) throw new HttpError(400, 'That email code is wrong or expired. Request a new one.');
    emailVerified = true;
  }

  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.signature || ''));
  if (!m || m[1].length > 600_000) throw new HttpError(400, 'Draw your signature.');
  const signaturePng = Buffer.from(m[1], 'base64');
  const strokes = Number(b.strokes);
  if (!signaturePng.subarray(0, 8).equals(PNG_MAGIC) || !Number.isInteger(strokes) || strokes < 1 || strokes > 500 || signaturePng.length < 300) throw new HttpError(400, 'Draw your signature.');

  const signedAt = Date.now();
  const warnings = [];
  const designerEmail = env('KEMAL_EMAIL');
  const record = { ...buildRecord({ documentId: b.documentId, quote, client, typedName, signaturePng, strokes, unlockedAt: unlock.iat, signedAt, ip, userAgent: clean(req.headers['user-agent'] || 'unknown', 400), emailVerified }), designerEmail };
  if (!emailVerified) record.notes.push('Client email was not verified by code.');
  if (!record.nameMatchesContact) record.notes.push('Typed name differs from the contact name.');

  let pdf;
  try { pdf = await buildPdf({ record, quote, signaturePng }); }
  catch (e) { if (/PNG|png/.test(String(e.message))) throw new HttpError(400, 'Draw your signature again.'); throw e; }
  const pdfSha = sha256(pdf);
  const year = new Date(signedAt).getUTCFullYear();

  // ---- commit point ----
  let blobUrl;
  try { blobUrl = (await storeBytes(`contracts/${year}/${record.documentId}.pdf`, pdf, 'application/pdf')).url; }
  catch (e) { if (e.code === 'EXISTS') throw new HttpError(409, 'This agreement was already signed. Check your email for the copy.'); throw e; }

  try {
    await storeBytes(`contracts/${year}/${record.documentId}.json`, Buffer.from(canonicalJson({ record, signature: m[0], pdfSha256: pdfSha, amounts: record.amounts }), 'utf8'), 'application/json');
  } catch (e) { console.error('[sign] json record', e); warnings.push('The JSON record was not stored.'); }

  let airtableUrl = '';
  try { airtableUrl = (await createContractRow({ record, quote, pdfSha, blobUrl })).url; }
  catch (e) { console.error('[sign] airtable', e); warnings.push('Airtable row was NOT created. Add it by hand using the PDF.'); }

  let payUrl = null;
  try { payUrl = await createCheckout({ record, quote }); }
  catch (e) { console.error('[sign] stripe', e); warnings.push('Stripe checkout was NOT created. Send the client a payment link by hand.'); }

  const attach = [{ filename: `Services-Agreement-${record.documentId.slice(0, 8)}.pdf`, content: pdf }];
  const mailed = { client: false, kemal: false };
  try {
    const t = emailBodies({ record, quote, payUrl, forKemal: false, warnings: [] });
    await sendMail({ to: client.email, subject: 'Your signed services agreement, Kemal Rahman Design', text: t.text, html: t.html, attachments: attach });
    mailed.client = true;
  } catch (e) { console.error('[sign] mail client', e); warnings.push(`Email to ${client.email} FAILED. Send the PDF by hand.`); }
  try {
    const t = emailBodies({ record, quote, payUrl, forKemal: true, airtableUrl, warnings });
    await sendMail({ to: designerEmail, subject: `Signed: ${client.business}`, text: t.text, html: t.html, attachments: attach });
    mailed.kemal = true;
  } catch (e) { console.error('[sign] mail kemal', e); warnings.push('Email to Kemal failed. Download the PDF from this screen.'); }

  send(200, { ok: true, documentId: record.documentId, nextStep: payUrl, mailed, warnings, pdfBase64: pdf.toString('base64') });
});

export const config = { maxDuration: 30 };
