import { env } from './env.mjs';

/* Field names expected in the Airtable "Contracts" table (create them once):
   Document ID, Client, Business, Email, Phone, Selections, Discount, Due at signing,
   Due later, Monthly, One-time total, Content Hash, PDF SHA-256, Signed At, Blob URL,
   Email Verified, Status */
const base = () => `https://api.airtable.com/v0/${encodeURIComponent(env('AIRTABLE_BASE_ID'))}/${encodeURIComponent(env('AIRTABLE_TABLE'))}`;
const headers = () => ({ Authorization: `Bearer ${env('AIRTABLE_TOKEN')}`, 'Content-Type': 'application/json' });
const usd = c => (c / 100).toFixed(2);

export function describeSelection(q) {
  const parts = [];
  for (const i of q.items) parts.push(i.label);
  if (q.plan) parts.push(q.plan.name + ' plan');
  return parts.join(' + ');
}

export async function createContractRow({ record, quote, pdfSha, blobUrl }) {
  const disc = [];
  if (quote.oneTimeDiscountCents) disc.push(`one-time -$${usd(quote.oneTimeDiscountCents)}`);
  if (quote.setupWaived) disc.push('setup waived');
  if (quote.plan?.discountCents) disc.push(`monthly -$${usd(quote.plan.discountCents)}`);
  const fields = {
    'Document ID': record.documentId,
    'Client': record.client.contact,
    'Business': record.client.business,
    'Email': record.client.email,
    'Phone': record.client.phone,
    'Selections': describeSelection(quote),
    'Discount': disc.length ? `${quote.discountLabel}: ${disc.join(', ')}` : '',
    'Due at signing': Number(usd(quote.dueNowCents)),
    'Due later': Number(usd(quote.finalPaymentCents)),
    'Monthly': quote.plan ? Number(usd(quote.plan.monthlyCents)) : 0,
    'One-time total': Number(usd(quote.oneTimeTotalCents)),
    'Content Hash': record.contentHash,
    'PDF SHA-256': pdfSha,
    'Signed At': record.signedAtUtc,
    'Blob URL': blobUrl,
    'Email Verified': record.emailVerified,
    'Status': 'Signed',
  };
  const r = await fetch(base(), { method: 'POST', headers: headers(), body: JSON.stringify({ fields, typecast: true }) });
  if (!r.ok) throw new Error(`Airtable create failed: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  return { id: j.id, url: `https://airtable.com/${encodeURIComponent(env('AIRTABLE_BASE_ID'))}/${encodeURIComponent(env('AIRTABLE_TABLE'))}/${j.id}` };
}

/* The only edit ever made to a row after signing: its Status. */
export async function setStatus(documentId, status) {
  const f = encodeURIComponent(`{Document ID}="${documentId}"`);
  const r = await fetch(`${base()}?filterByFormula=${f}&maxRecords=1`, { headers: headers() });
  if (!r.ok) throw new Error(`Airtable lookup failed: ${r.status}`);
  const rec = (await r.json()).records?.[0];
  if (!rec) throw new Error('No Airtable row for ' + documentId);
  if (rec.fields.Status === status) return { changed: false, id: rec.id };
  const u = await fetch(`${base()}/${rec.id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ fields: { Status: status }, typecast: true }) });
  if (!u.ok) throw new Error(`Airtable update failed: ${u.status}`);
  return { changed: true, id: rec.id };
}
