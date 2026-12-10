/* The signing record and its content hash. */
import { createHash } from 'node:crypto';
import { canonicalJson, TERMS_SNAPSHOT, CONTRACT_VERSION, CONSENT_TEXT } from '../../contract/terms.js';

export const sha256 = data => createHash('sha256').update(data).digest('hex');

/* SHA-256 of the canonical JSON of: the terms module, the selections and the computed amounts. */
export function contentHash(quote) {
  return sha256(canonicalJson({ terms: TERMS_SNAPSHOT, selection: quote.selection, amounts: amountsOf(quote) }));
}

/* Plain-number view of a quote, for hashing, storage and Stripe. */
export function amountsOf(q) {
  return {
    subtotalCents: q.subtotalCents, oneTimeDiscountCents: q.oneTimeDiscountCents, netOneTimeCents: q.netOneTimeCents,
    depositCents: q.depositCents, finalPaymentCents: q.finalPaymentCents, setupCents: q.setupCents, setupWaived: q.setupWaived,
    dueNowCents: q.dueNowCents, oneTimeTotalCents: q.oneTimeTotalCents,
    plan: q.plan ? { key: q.plan.key, listCents: q.plan.listCents, discountCents: q.plan.discountCents, monthlyCents: q.plan.monthlyCents, startsOn: q.plan.startsOn, minMonths: q.plan.minMonths, minTotalCents: q.plan.minTotalCents } : null,
  };
}

export const NY = 'America/New_York';
export function nyTime(ms) {
  return new Intl.DateTimeFormat('en-US', { timeZone: NY, dateStyle: 'long', timeStyle: 'long' }).format(new Date(ms));
}
export function nyDate(ms) {
  return new Intl.DateTimeFormat('en-US', { timeZone: NY, dateStyle: 'long' }).format(new Date(ms));
}

export function buildRecord({ documentId, quote, client, typedName, signaturePng, strokes, unlockedAt, signedAt, ip, userAgent, emailVerified, warnings = [] }) {
  return {
    documentId,
    contractVersion: CONTRACT_VERSION,
    contentHash: contentHash(quote),
    client, typedName,
    nameMatchesContact: typedName.trim().toLowerCase().replace(/\s+/g, ' ') === client.contact.trim().toLowerCase().replace(/\s+/g, ' '),
    selection: quote.selection,
    amounts: amountsOf(quote),
    consentText: CONSENT_TEXT,
    consentAccepted: true,
    designerApprovedAtUtc: new Date(unlockedAt).toISOString(),
    designerApprovedAtLocal: nyTime(unlockedAt),
    signedAtUtc: new Date(signedAt).toISOString(),
    signedAtLocal: nyTime(signedAt),
    ip, userAgent, emailVerified, strokes,
    notes: warnings,
    signaturePngBytes: signaturePng.length,
  };
}
