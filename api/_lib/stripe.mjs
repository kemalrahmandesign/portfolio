import Stripe from 'stripe';
import { env, siteUrl } from './env.mjs';
import { PLANS, SETUP_FEE_CENTS, money } from '../../contract/terms.js';

export const stripeClient = () => new Stripe(env('STRIPE_SECRET_KEY'), { httpClient: Stripe.createFetchHttpClient() });

/* Guard against a Stripe Price drifting from the contract: abort rather than
   charge an amount the contract doesn't say. */
async function checkedPrice(stripe, id, cents, recurring) {
  const p = await stripe.prices.retrieve(id);
  if (!p.active || p.currency !== 'usd' || p.unit_amount !== cents || (recurring ? p.recurring?.interval !== 'month' || p.recurring?.interval_count !== 1 : !!p.recurring)) {
    throw new Error(`Stripe price ${id} does not match the contract (${money(cents)}${recurring ? '/mo' : ''}). Fix it in Stripe.`);
  }
  return p;
}

export async function createCheckout({ record, quote }) {
  const stripe = stripeClient();
  const id = record.documentId, base = siteUrl();
  const common = {
    client_reference_id: id,
    customer_email: record.client.email,
    payment_method_types: ['card', 'us_bank_account'],
    billing_address_collection: 'auto',
    metadata: { documentId: id, contentHash: record.contentHash, contractVersion: record.contractVersion },
    success_url: `${base}/contract/thanks?d=${id}`,
    cancel_url: `${base}/contract/thanks?d=${id}&canceled=1`,
  };
  const label = quote.items.map(i => i.label).join(' + ');
  const depositLine = quote.depositCents > 0 ? {
    quantity: 1,
    price_data: { currency: 'usd', unit_amount: quote.depositCents, product_data: { name: `${label}: 50% deposit`, description: quote.oneTimeDiscountCents ? `Includes ${quote.discountLabel.toLowerCase()} of ${money(quote.oneTimeDiscountCents)}. Agreement ${id.slice(0, 8)}.` : `Agreement ${id.slice(0, 8)}.` } },
  } : null;

  // A website is part of the agreement: deposit now (saving the payment method),
  // monthly plan starts at launch and is started from the Stripe dashboard.
  if (quote.selection.site !== 'none') {
    const line_items = [depositLine].filter(Boolean);
    if (!line_items.length) return null;
    return (await stripe.checkout.sessions.create({
      ...common, mode: 'payment', line_items,
      customer_creation: 'always',
      payment_intent_data: { setup_future_usage: 'off_session', metadata: common.metadata },
    })).url;
  }

  // No website: the plan starts at signing. One-time items ride on the first invoice.
  if (quote.plan) {
    const plan = PLANS[quote.plan.key];
    const priceId = env(quote.plan.key === 'gf' ? 'STRIPE_PRICE_GETFOUND' : 'STRIPE_PRICE_CARE');
    const price = await checkedPrice(stripe, priceId, plan.cents, true);
    const line_items = [{ price: priceId, quantity: 1 }];
    if (depositLine) line_items.push(depositLine);
    if (quote.setupCents) {
      const sid = env('STRIPE_PRICE_GF_SETUP');
      await checkedPrice(stripe, sid, SETUP_FEE_CENTS, false);
      line_items.push({ price: sid, quantity: 1 });
    }
    const discounts = [];
    if (quote.plan.discountCents) {
      const coupon = await stripe.coupons.create({
        duration: 'forever', max_redemptions: 1, currency: 'usd', amount_off: quote.plan.discountCents,
        name: `${quote.discountLabel}`.slice(0, 40), applies_to: { products: [typeof price.product === 'string' ? price.product : price.product.id] },
        metadata: { documentId: id },
      });
      discounts.push({ coupon: coupon.id });
    }
    return (await stripe.checkout.sessions.create({
      ...common, mode: 'subscription', line_items, ...(discounts.length ? { discounts } : {}),
      subscription_data: { metadata: common.metadata },
    })).url;
  }

  // Logo only: deposit as a one-time payment.
  if (!depositLine) return null;
  return (await stripe.checkout.sessions.create({
    ...common, mode: 'payment', line_items: [depositLine],
    customer_creation: 'always', payment_intent_data: { setup_future_usage: 'off_session', metadata: common.metadata },
  })).url;
}
