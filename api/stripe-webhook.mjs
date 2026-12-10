/* POST /api/stripe-webhook. Verified with STRIPE_WEBHOOK_SECRET.
   Updates the Airtable status and tells Kemal. Idempotent: Stripe retries. */
import { route, HttpError, readRaw } from './_lib/http.mjs';
import { env } from './_lib/env.mjs';
import { stripeClient } from './_lib/stripe.mjs';
import { setStatus } from './_lib/airtable.mjs';
import { sendMail } from './_lib/mail.mjs';
import { escapeHtml } from './_lib/http.mjs';

export const config = { api: { bodyParser: false } };

async function notify(subject, line) {
  await sendMail({ to: env('KEMAL_EMAIL'), subject, text: line, html: `<p style="font:15px Arial,sans-serif">${escapeHtml(line)}</p>` });
}

export default route(async (req, res, send) => {
  const raw = await readRaw(req);
  let event;
  try { event = stripeClient().webhooks.constructEvent(raw, req.headers['stripe-signature'], env('STRIPE_WEBHOOK_SECRET')); }
  catch { throw new HttpError(400, 'Bad signature.'); }

  const s = event.data.object;
  const id = s.client_reference_id || s.metadata?.documentId;
  const handled = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed'];
  if (!handled.includes(event.type) || !id) return send(200, { ok: true, ignored: true });

  let status, line;
  if (event.type === 'checkout.session.async_payment_failed') { status = 'Payment failed'; line = `Payment FAILED for agreement ${id}. Contact the client.`; }
  else if (s.payment_status === 'paid' || s.payment_status === 'no_payment_required') {
    status = s.mode === 'subscription' ? 'Plan active' : 'Deposit paid';
    line = `${status}: agreement ${id}${s.amount_total != null ? ` ($${(s.amount_total / 100).toFixed(2)})` : ''}, ${s.customer_details?.email || ''}.`;
  } else return send(200, { ok: true, pending: true }); // bank debit still clearing; the async event follows

  const r = await setStatus(id, status);
  if (r.changed) await notify(status + ': ' + (s.customer_details?.email || id), line);
  send(200, { ok: true });
});
