import { env } from './env.mjs';
import { escapeHtml } from './http.mjs';
import { money } from '../../contract/terms.js';

export async function sendMail({ to, subject, html, text, attachments = [] }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env('MAIL_FROM'), to: [to], reply_to: env('KEMAL_EMAIL'), subject, html, text,
      attachments: attachments.map(a => ({ filename: a.filename, content: Buffer.from(a.content).toString('base64') })),
    }),
  });
  if (!r.ok) throw new Error(`Resend failed: ${r.status} ${(await r.text()).slice(0, 300)}`);
}

export function summaryLines(q) {
  const l = [];
  for (const i of q.items) l.push([i.label, money(i.cents)]);
  if (q.setupListCents) l.push(['Get Found setup' + (q.setupWaived ? ' (waived)' : ''), q.setupWaived ? '$0' : money(q.setupCents)]);
  if (q.plan) l.push([q.plan.name + ' plan', money(q.plan.monthlyCents) + '/mo']);
  if (q.oneTimeDiscountCents) l.push([`${q.discountLabel} (website and logo)`, '-' + money(q.oneTimeDiscountCents)]);
  if (q.plan?.discountCents) l.push([`${q.discountLabel} (monthly)`, '-' + money(q.plan.discountCents) + '/mo']);
  l.push(['Due at signing', money(q.dueNowCents)]);
  if (q.finalPaymentCents) l.push([q.finalDueLabel, money(q.finalPaymentCents)]);
  return l;
}

export function emailBodies({ record, quote, payUrl, forKemal, airtableUrl, warnings }) {
  const lines = summaryLines(quote);
  const next = payUrl
    ? `Next step: pay your ${quote.dueNowCents ? money(quote.dueNowCents) + ' due at signing' : 'first monthly payment'} securely through Stripe: ${payUrl}\nThis link works for 24 hours; reply to this email if it expires.`
    : (quote.dueNowCents || quote.plan?.startsOn === 'signing' ? 'Next step: Kemal will send you a secure Stripe payment link shortly.' : 'Nothing is due at signing. Kemal will contact you about next steps.');
  const intro = forKemal
    ? `${record.client.business} (${record.client.contact}, ${record.client.email}) signed the agreement.`
    : `Thanks, ${record.client.contact}. Your signed services agreement is attached as a PDF. Keep it for your records.`;
  const extra = forKemal ? [`Document ID: ${record.documentId}`, `Email verified by code: ${record.emailVerified ? 'yes' : 'NO'}`, airtableUrl ? `Airtable: ${airtableUrl}` : 'Airtable: NOT SAVED, see warnings', ...warnings.map(w => 'WARNING: ' + w)] : [];
  const text = [intro, '', ...lines.map(([a, b]) => `${a}: ${b}`), '', next, '', ...extra].join('\n');
  const html = `<div style="font:15px/1.5 Arial,sans-serif;color:#0a0a0a;max-width:560px"><p>${escapeHtml(intro)}</p><table style="width:100%;border-collapse:collapse">${lines.map(([a, b]) => `<tr><td style="padding:6px 0;border-bottom:1px solid #e5e5e2">${escapeHtml(a)}</td><td style="padding:6px 0;border-bottom:1px solid #e5e5e2;text-align:right;white-space:nowrap"><b>${escapeHtml(b)}</b></td></tr>`).join('')}</table><p>${payUrl ? `Next step: <a href="${escapeHtml(payUrl)}">pay securely through Stripe</a>. The link works for 24 hours; reply to this email if it expires.` : escapeHtml(next.replace(/^Next step: /, 'Next step: '))}</p>${extra.length ? `<p style="color:#555;font-size:13px">${extra.map(escapeHtml).join('<br>')}</p>` : ''}<p style="color:#555;font-size:13px">Kemal Rahman Design · Rockville, Maryland. Reply to this email to reach Kemal.</p></div>`;
  return { text, html };
}
