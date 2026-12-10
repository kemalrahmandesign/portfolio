/* Builds the signed agreement PDF with pdf-lib.
   Order: header, parties, Schedule A, full terms, signature block, audit page.
   Client-supplied text is drawn with embedded Inter (Latin). A character the
   font lacks is drawn as "?" and the audit page says so; the exact original
   text is always kept in the JSON record. */
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SECTIONS, DESIGNER, CONSENT_TEXT, INTENT_TEXT, money, CONTRACT_VERSION } from '../../contract/terms.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const W = 612, H = 792, M = 54, CW = W - 2 * M;
const INK = rgb(0.04, 0.04, 0.04), GREY = rgb(0.38, 0.38, 0.38), RULE = rgb(0.82, 0.82, 0.8);

export async function buildPdf({ record, quote, signaturePng }) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const reg = await doc.embedFont(readFileSync(path.join(dir, 'fonts/inter-latin-400.woff')), { subset: true });
  const bold = await doc.embedFont(readFileSync(path.join(dir, 'fonts/inter-latin-700.woff')), { subset: true });
  const have = new Set(reg.getCharacterSet());
  let lossy = false;

  const fix = s => {
    let out = '';
    for (const ch of String(s).normalize('NFC').replace(/ /g, ' ').replace(/[\r\n\t]+/g, ' ')) {
      const cp = ch.codePointAt(0);
      if (have.has(cp)) { out += ch; continue; }
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (base !== ch && [...base].every(c => have.has(c.codePointAt(0)))) { out += base; lossy = true; continue; }
      out += '?'; lossy = true;
    }
    return out;
  };

  doc.setTitle(`Services agreement ${record.documentId}`);
  doc.setAuthor(DESIGNER.business);
  doc.setSubject(`Signed ${record.signedAtUtc}, contract version ${CONTRACT_VERSION}`);
  doc.setCreationDate(new Date(record.signedAtUtc));
  doc.setModificationDate(new Date(record.signedAtUtc));

  let page, y;
  const newPage = () => { page = doc.addPage([W, H]); y = H - M; };
  const need = h => { if (y - h < M + 24) newPage(); };
  newPage();

  const wrap = (text, font, size, width) => {
    const out = []; let line = '';
    for (const word of fix(text).split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (font.widthOfTextAtSize(t, size) <= width) { line = t; continue; }
      if (line) out.push(line);
      if (font.widthOfTextAtSize(word, size) <= width) { line = word; continue; }
      // a single unbreakable string (long email, user agent): hard-split it
      let chunk = '';
      for (const ch of word) { if (font.widthOfTextAtSize(chunk + ch, size) > width) { out.push(chunk); chunk = ch; } else chunk += ch; }
      line = chunk;
    }
    if (line) out.push(line);
    return out.length ? out : [''];
  };

  const para = (text, { font = reg, size = 10, color = INK, indent = 0, gap = 4, lh = 1.4, width = CW - indent } = {}) => {
    for (const l of wrap(text, font, size, width)) { need(size * lh); page.drawText(l, { x: M + indent, y: y - size, size, font, color }); y -= size * lh; }
    y -= gap;
  };
  const rule = () => { need(10); page.drawLine({ start: { x: M, y: y - 3 }, end: { x: W - M, y: y - 3 }, thickness: 0.6, color: RULE }); y -= 10; };
  const heading = (text, size = 13) => { need(size + 24); y -= 8; para(text, { font: bold, size, gap: 2 }); rule(); };
  const row = (label, value, { boldValue = false, strike = false } = {}) => {
    const vf = boldValue ? bold : reg, vs = fix(value), vw = vf.widthOfTextAtSize(vs, 10);
    const lines = wrap(label, reg, 10, CW - vw - 20);
    need(lines.length * 14);
    lines.forEach((l, i) => page.drawText(l, { x: M, y: y - 10 - i * 14, size: 10, font: reg, color: INK }));
    page.drawText(vs, { x: W - M - vw, y: y - 10, size: 10, font: vf, color: strike ? GREY : INK });
    if (strike) page.drawLine({ start: { x: W - M - vw, y: y - 6 }, end: { x: W - M, y: y - 6 }, thickness: 0.7, color: GREY });
    y -= lines.length * 14 + 2;
  };
  const kv = (k, v) => {
    const lines = wrap(v || '-', reg, 9, CW - 130);
    need(lines.length * 12.5 + 3);
    page.drawText(fix(k), { x: M, y: y - 9, size: 8.5, font: bold, color: GREY });
    lines.forEach((l, i) => page.drawText(l, { x: M + 130, y: y - 9 - i * 12.5, size: 9, font: reg, color: INK }));
    y -= lines.length * 12.5 + 3;
  };

  /* header */
  page.drawText(DESIGNER.business, { x: M, y: y - 12, size: 12, font: bold, color: INK });
  const loc = DESIGNER.place; page.drawText(loc, { x: W - M - reg.widthOfTextAtSize(loc, 9), y: y - 11, size: 9, font: reg, color: GREY });
  y -= 22; rule(); y -= 6;
  para('Services agreement', { font: bold, size: 26, gap: 4, lh: 1.15 });
  para(`Agreement ${record.documentId}  ·  Contract version ${record.contractVersion}  ·  Signed ${record.signedAtLocal}`, { size: 8.5, color: GREY, gap: 10 });
  para('"You" means the client named below; "we" means Kemal Rahman Design. This agreement takes effect on the date both sides sign.', { size: 9.5, color: GREY, gap: 8 });

  /* 1 parties */
  heading('1. Parties');
  kv('Client business', record.client.business); kv('Contact', record.client.contact);
  kv('Address', record.client.address || 'Not provided'); kv('Phone', record.client.phone); kv('Email', record.client.email);
  y -= 4;
  kv('Designer', `${DESIGNER.business}, ${DESIGNER.place}`); kv('Name and title', `${DESIGNER.name}, ${DESIGNER.title}`); kv('Email', record.designerEmail);

  /* Schedule A */
  heading('Schedule A. Services and prices');
  for (const it of quote.items) row(it.label, money(it.cents));
  if (quote.setupListCents) row('Get Found setup, one-time', money(quote.setupListCents), { strike: quote.setupWaived });
  if (quote.plan) row(`${quote.plan.name}, monthly plan`, money(quote.plan.listCents) + '/mo');
  if (quote.hasDiscount) {
    y -= 2;
    para(`Discount: ${quote.discountLabel}`, { font: bold, size: 9.5, gap: 2 });
    if (quote.oneTimeDiscountCents) row('Off the website and logo total', '-' + money(quote.oneTimeDiscountCents));
    if (quote.setupWaived) row('Get Found setup fee waived', '-' + money(quote.setupListCents));
    if (quote.plan?.discountCents) row('Off the monthly plan, for as long as the plan stays active', '-' + money(quote.plan.discountCents) + '/mo');
  }
  y -= 4; rule();
  const sel = quote.selection;
  if (quote.netOneTimeCents) { row('Website and logo total' + (quote.oneTimeDiscountCents ? ' after discount' : ''), money(quote.netOneTimeCents)); }
  if (quote.setupCents) row('Get Found setup, due in full at signing', money(quote.setupCents));
  row('Due at signing', money(quote.dueNowCents), { boldValue: true });
  if (quote.finalPaymentCents) row(quote.finalDueLabel, money(quote.finalPaymentCents), { boldValue: true });
  if (quote.plan) {
    row(`Monthly through Stripe, starting on ${quote.plan.startsOn === 'launch' ? 'launch day' : 'signing day'}`, money(quote.plan.monthlyCents) + '/mo', { boldValue: true });
    if (quote.plan.minMonths) para(`${quote.plan.name} has a ${quote.plan.minMonths}-month minimum (${money(quote.plan.minTotalCents)}), then runs month to month.`, { size: 9, color: GREY });
    else para('Care runs month to month. Cancel with 30 days\' written notice.', { size: 9, color: GREY });
  }
  if (sel.hasSite) para('Get Found setup does not apply: the existing website was built by Kemal Rahman Design.', { size: 9, color: GREY });
  para('Amounts are in US dollars and exclude third-party costs such as your domain and email hosting.', { size: 9, color: GREY });

  /* terms, full text */
  for (const s of SECTIONS) {
    heading(`${s.number}. ${s.title}`);
    para(s.lead, { size: 10, color: GREY, gap: 6 });
    for (const it of s.items) {
      need(30);
      para(it.term, { font: bold, size: 10, gap: 1 });
      if (it.text) para(it.text, { size: 10, gap: 2, indent: 0 });
      for (const b of it.bullets || []) {
        need(14);
        const lines = wrap(b, reg, 10, CW - 18);
        lines.forEach((l, i) => { need(14); if (i === 0) page.drawText('•', { x: M + 4, y: y - 10, size: 10, font: reg, color: INK }); page.drawText(l, { x: M + 16, y: y - 10, size: 10, font: reg, color: INK }); y -= 14; });
      }
      y -= 5;
    }
  }

  /* 13 signatures */
  need(280);
  heading('13. Signatures');
  para(INTENT_TEXT, { size: 9.5, color: GREY, gap: 8 });
  const colW = (CW - 24) / 2, top = y;
  page.drawText('Client', { x: M, y: top - 10, size: 9, font: bold, color: GREY });
  page.drawText('Designer', { x: M + colW + 24, y: top - 10, size: 9, font: bold, color: GREY });
  const png = await doc.embedPng(signaturePng);
  const sh = 64, sw = Math.min(colW, png.width * (sh / png.height)), sc = Math.min(sw / png.width, sh / png.height);
  page.drawImage(png, { x: M, y: top - 18 - png.height * sc, width: png.width * sc, height: png.height * sc });
  const baseY = top - 18 - sh - 4;
  page.drawLine({ start: { x: M, y: baseY }, end: { x: M + colW, y: baseY }, thickness: 0.8, color: INK });
  page.drawLine({ start: { x: M + colW + 24, y: baseY }, end: { x: W - M, y: baseY }, thickness: 0.8, color: INK });
  const cl = wrap(record.typedName, bold, 11, colW); page.drawText(cl[0], { x: M, y: baseY - 14, size: 11, font: bold, color: INK });
  page.drawText(fix('Signed ' + record.signedAtLocal), { x: M, y: baseY - 27, size: 8, font: reg, color: GREY });
  page.drawText(fix(record.client.business).slice(0, 60), { x: M, y: baseY - 38, size: 8, font: reg, color: GREY });
  const dx = M + colW + 24;
  page.drawText('Approved by PIN', { x: dx, y: baseY + 8, size: 9, font: reg, color: GREY });
  page.drawText(fix(`${DESIGNER.name}, ${DESIGNER.title}`), { x: dx, y: baseY - 14, size: 11, font: bold, color: INK });
  const apw = wrap(`Approved by PIN at ${record.designerApprovedAtLocal}`, reg, 8, colW);
  apw.forEach((l, i) => page.drawText(l, { x: dx, y: baseY - 27 - i * 10, size: 8, font: reg, color: GREY }));
  y = baseY - 52;

  /* audit trail */
  newPage();
  para('Audit trail', { font: bold, size: 20, gap: 2, lh: 1.15 });
  para('Everything below was recorded by the server at the moment of signing. It is not editable after signing; changes need a new agreement.', { size: 9, color: GREY, gap: 6 });
  rule();
  kv('Document ID', record.documentId);
  kv('Contract version', record.contractVersion);
  kv('Content hash (SHA-256)', record.contentHash);
  para('The content hash covers the full contract terms, the selections and the computed amounts, so any change to any of them changes the hash. The SHA-256 of this PDF file itself is stored in the signing database and in the JSON record; it cannot be printed inside the file it describes.', { size: 8, color: GREY, gap: 6 });
  kv('Designer approved (UTC)', record.designerApprovedAtUtc);
  kv('Designer approved (local)', record.designerApprovedAtLocal);
  kv('Client signed (UTC)', record.signedAtUtc);
  kv('Client signed (local)', record.signedAtLocal);
  kv('Client IP address', record.ip);
  kv('Client user agent', record.userAgent);
  kv('Email verified by code', record.emailVerified ? `Yes (${record.client.email})` : 'No. The client\'s email address was not verified by a code.');
  kv('Typed name', record.typedName);
  kv('Typed name matches contact', record.nameMatchesContact ? 'Yes' : 'No. The typed name differs from the contact name above.');
  kv('Drawn signature', `Captured (${record.strokes} stroke${record.strokes === 1 ? '' : 's'}), shown on the signature page`);
  kv('Consent text, as shown', CONSENT_TEXT);
  kv('Consent given', 'Yes, box ticked separately before signing');
  kv('Intent text, as shown', INTENT_TEXT);
  kv('Selections', JSON.stringify(record.selection));
  kv('Amounts', JSON.stringify(record.amounts));
  if (lossy) kv('Rendering note', 'Some client-entered characters are outside this PDF\'s font and were drawn as plain letters or "?". The exact text is in the JSON record.');
  for (const n of record.notes || []) kv('Note', n);

  /* footers */
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const t = fix(`Agreement ${record.documentId}  ·  v${record.contractVersion}  ·  Page ${i + 1} of ${pages.length}`);
    p.drawText(t, { x: M, y: 28, size: 7.5, font: reg, color: GREY });
  });

  return Buffer.from(await doc.save());
}
