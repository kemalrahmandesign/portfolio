import test from 'node:test';
import assert from 'node:assert/strict';
import { computeQuote, QuoteError, SITES, LOGO, PLANS, SETUP_FEE_CENTS, HOURLY_CENTS, SECTIONS, canonicalJson, money } from '../../contract/terms.js';

const q = o => computeQuote({ site: 'none', plan: 'none', logo: false, ...o });

test('list prices and 50% deposits', () => {
  const a = q({ site: 'std' });
  assert.equal(a.dueNowCents, 100000); assert.equal(a.finalPaymentCents, 100000);
  const b = q({ site: 'video', logo: true, plan: 'care' });
  assert.equal(b.dueNowCents, 155000); assert.equal(b.finalPaymentCents, 155000); assert.equal(b.plan.monthlyCents, 7500); assert.equal(b.plan.startsOn, 'launch');
});
test('Get Found with no site: setup due in full at signing, unless the site is ours', () => {
  const a = q({ plan: 'gf' }); assert.equal(a.setupCents, SETUP_FEE_CENTS); assert.equal(a.dueNowCents, 35000); assert.equal(a.plan.startsOn, 'signing'); assert.equal(a.plan.minTotalCents, 75000);
  assert.equal(q({ plan: 'gf', hasSite: true }).dueNowCents, 0);
  assert.equal(q({ site: 'std', plan: 'gf' }).setupCents, 0);
  assert.equal(q({ site: 'std', plan: 'gf', hasSite: true }).setupCents, 0);
});
test('discounts: percent, fixed, monthly, setup waiver', () => {
  const a = q({ site: 'std', discount: { oneTime: { type: 'percent', value: 10 } } });
  assert.equal(a.oneTimeDiscountCents, 20000); assert.equal(a.dueNowCents, 90000); assert.equal(a.finalPaymentCents, 90000); assert.equal(a.discountLabel, 'Discount');
  const b = q({ site: 'std', discount: { oneTime: { type: 'fixed', value: 333.33 } } });
  assert.equal(b.oneTimeDiscountCents, 33333); assert.equal(b.depositCents + b.finalPaymentCents, b.netOneTimeCents);
  const c = q({ plan: 'gf', discount: { monthly: { type: 'percent', value: 20 }, waiveSetup: true, label: 'Friends & family' } });
  assert.equal(c.plan.monthlyCents, 20000); assert.equal(c.setupCents, 0); assert.equal(c.setupWaived, true); assert.equal(c.discountLabel, 'Friends & family'); assert.equal(c.dueNowCents, 0);
});
test('odd cents split without losing a penny', () => {
  const a = q({ site: 'std', discount: { oneTime: { type: 'fixed', value: 0.01 } } });
  assert.equal(a.depositCents + a.finalPaymentCents, 199999);
});
test('bad input fails loudly', () => {
  assert.throws(() => q({}), QuoteError);
  assert.throws(() => q({ site: 'gold' }), QuoteError);
  assert.throws(() => q({ plan: 'platinum', site: 'std' }), QuoteError);
  assert.throws(() => q({ site: 'std', discount: { oneTime: { type: 'percent', value: 101 } } }), QuoteError);
  assert.throws(() => q({ site: 'std', discount: { oneTime: { type: 'fixed', value: 2001 } } }), QuoteError);
  assert.throws(() => q({ plan: 'care', discount: { monthly: { type: 'percent', value: 100 } } }), /at least/);
  assert.throws(() => q({ plan: 'care', discount: { monthly: { type: 'fixed', value: 80 } } }), QuoteError);
  assert.throws(() => q({ site: 'std', discount: { oneTime: { type: 'bogus', value: 5 } } }), QuoteError);
  assert.throws(() => computeQuote(null), QuoteError);
});
test('client-claimable flags are ignored where they do not apply', () => {
  assert.equal(q({ site: 'std', hasSite: true, discount: { waiveSetup: true } }).selection.hasSite, false);
  assert.equal(q({ plan: 'care', discount: { waiveSetup: true } }).selection.discount.waiveSetup, false);
  assert.equal(q({ plan: 'care', discount: { oneTime: { type: 'percent', value: 50 } } }).oneTimeDiscountCents, 0);
});
test('label is sanitized', () => {
  const l = q({ site: 'std', discount: { label: '<b>Hi</b>\n\n  there' } }).discountLabel; assert.ok(!/[<>\n]/.test(l) && l.includes('Hi') && !/  /.test(l));
});
test('dollar amounts written in the prose match the price constants', () => {
  const text = JSON.stringify(SECTIONS);
  for (const c of [SITES.std.cents, SITES.video.cents, LOGO.cents, PLANS.care.cents, PLANS.gf.cents, SETUP_FEE_CENTS, HOURLY_CENTS]) assert.ok(text.includes(money(c)), 'prose is missing ' + money(c));
  const found = new Set([...text.matchAll(/\$[\d,]+/g)].map(m => m[0]));
  const known = new Set([SITES.std.cents, SITES.video.cents, LOGO.cents, PLANS.care.cents, PLANS.gf.cents, SETUP_FEE_CENTS, HOURLY_CENTS].map(money));
  for (const f of found) assert.ok(known.has(f), 'unknown price in prose: ' + f);
});
test('canonicalJson is key-order independent', () => assert.equal(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] }), canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 })));
