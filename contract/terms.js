/* Single source of truth for the services agreement.

   The page renders from this module, the server recomputes every amount from
   it, and the PDF builder imports it, so the signed PDF always matches what the
   client saw. Prices live HERE and nowhere else.

   RULE: any change to wording, prices or packages must bump CONTRACT_VERSION.
   The version is stamped into every signed PDF and into the content hash.

   All money is integer cents. Never use floats for money. */

export const CONTRACT_VERSION = '2026-12-10';

/* 2026-12-10  Added "Discounts" and "Saved payment method" terms, Schedule A
               reference, and the discount mechanism. Needs attorney review.
   2026-12-09  First version. */

export const DESIGNER = { business: 'Kemal Rahman Design', name: 'Kemal Rahman', title: 'Owner', place: 'Rockville, Maryland' };

export const HOURLY_CENTS = 8500;
export const SETUP_FEE_CENTS = 35000;
export const GET_FOUND_MIN_MONTHS = 3;

/* Discounts are a Kemal-only control (the server only accepts them with a
   valid unlock token). These are the guard rails against typos. */
export const DISCOUNT_LIMITS = { maxPercent: 100, minMonthlyCents: 100, labelMax: 60, defaultLabel: 'Discount' };

export const SITES = {
  std: {
    name: 'Standard website', cents: 200000, weeks: [2, 3],
    short: 'Up to 6 pages, contact form, local SEO setup',
    includes: [
      'Custom design and build, mobile-friendly',
      'Up to 6 pages, for example Home, About, Services, Contact and two service pages',
      'Contact form to your email, click-to-call and map directions',
      'Basic local SEO: page titles, meta descriptions, headings, local business structured data, sitemap and Google Search Console setup',
      'Your domain connected, with SSL (https)',
      'Two rounds of revisions',
      '30-day post-launch fix period',
    ],
  },
  video: {
    name: 'Video Scroll website', cents: 300000, weeks: [3, 4],
    short: 'Everything in Standard, plus a scroll-driven video hero',
    lead: 'Everything in Standard, plus:',
    includes: [
      'One scroll-driven video hero: video plays as visitors scroll, with text appearing at set points',
      'Footage we make with AI video tools, footage you supply, or both',
      "A fallback image or standard video for devices that can't play scroll video smoothly",
      'Extra tuning so the video section loads well on phones',
    ],
  },
};

export const LOGO = {
  name: 'Logo design', cents: 10000, weeks: [1, 2],
  short: 'Three concepts, two revision rounds, all final files',
  includes: [
    'A short questionnaire about your business, audience and style',
    'Three initial logo concepts',
    'Two rounds of revisions on the concept you choose',
    'Final files: SVG, PDF and transparent PNG, in full color, black and white',
    "A one-page usage sheet with the logo's colors (HEX, RGB, CMYK) and fonts",
  ],
};

export const PLANS = {
  care: {
    name: 'Care', cents: 7500, short: 'Hosting, uptime monitoring, 1 hour of updates a month',
    includes: [
      'Hosting on our hosting account, with SSL',
      'Uptime monitoring',
      "Up to 1 hour a month of small updates, such as text, photos, hours or prices; unused time doesn't roll over",
      'Fixes for problems caused by our code',
    ],
  },
  gf: {
    name: 'Get Found', cents: 25000, minMonths: GET_FOUND_MIN_MONTHS,
    short: 'Care, plus Google Business Profile management; 3-month minimum',
    lead: 'Everything in Care, plus management of your Google Business Profile.',
    setup: [
      'Categories, services, attributes, description, hours and holiday hours reviewed and updated',
      'One on-site photo session of up to 1 hour, with edited photos uploaded',
      'A Google review link and a printable QR counter card',
      'Name, address and phone checked on Apple Maps, Bing, Yelp and Facebook',
    ],
    monthly: [
      'Up to 4 Google profile posts',
      'Replies to new reviews within 2 business days; replies to negative reviews are shared with you first',
      'Up to 10 of your photos uploaded',
      'Hours and holiday hours kept current',
      'Monitoring for unwanted edits to your profile',
      'A one-page monthly report on calls, direction requests, website clicks and reviews',
    ],
  },
};

/* The two sentences the client signs against. Shown verbatim, stored verbatim. */
export const CONSENT_TEXT = 'I agree to sign this agreement electronically and to receive it and related notices by email. I can ask for a paper copy at any time.';
export const INTENT_TEXT = 'By tapping Sign agreement, I agree to this agreement and the services and prices above.';

/* ---------- the terms ---------- */

export const SECTIONS = [
  {
    id: 'services', number: '2', title: 'Services and prices',
    lead: 'The services you pick, and what each costs, are listed in Schedule A. Schedule A is part of this agreement.',
    items: [
      { term: 'Schedule A', text: 'Schedule A lists the services you selected, the price of each, any discount, what is due when you sign, what is due before launch or delivery, and your monthly amount. It is generated when you sign and attached to this agreement.' },
      { term: 'Anything not listed', text: 'Services and prices not shown in Schedule A are not part of this agreement.' },
    ],
  },
  {
    id: 'included', number: '3', title: "What's included",
    lead: "Each service covers only what's listed here. Anything else is $85/hour, and only after you approve it in writing.",
    items: [
      { term: 'Standard website, $2,000', text: '', bullets: SITES.std.includes },
      { term: 'Video Scroll website, $3,000', text: SITES.video.lead, bullets: SITES.video.includes },
      { term: 'Logo design, $100', text: '', bullets: LOGO.includes },
      { term: 'Care, $75 a month', text: '', bullets: PLANS.care.includes },
      { term: 'Get Found, $250 a month', text: PLANS.gf.lead, bullets: [...PLANS.gf.setup.map(t => 'First month (setup): ' + t), ...PLANS.gf.monthly.map(t => 'Every month: ' + t)] },
      { term: 'Get Found setup, $350 one-time', text: 'Only for businesses without a site built by Kemal Rahman Design. Paid before work starts.' },
      { term: 'Work outside scope, $85/hour', text: 'Invoiced after the work, and only with your written approval first.' },
    ],
  },
  {
    id: 'payment', number: '4', title: 'Payment',
    lead: 'One-time services are paid half upfront and half before launch or delivery. Monthly plans are paid in advance through Stripe.',
    items: [
      { term: 'Deposit', text: "50% of each one-time service is due when you sign. Work starts once it's received. The deposit is non-refundable once work has started." },
      { term: 'Final payment', text: 'The remaining 50% is due before your site goes live or your final logo files are delivered. We launch or send the files once it\'s received.' },
      { term: 'Monthly plans', text: "Care and Get Found are paid only through Stripe. You save a card or bank account in Stripe when the plan starts, and it's charged automatically on the same date each month, in advance. Plans start on launch day, or on signing day for Get Found clients without a site we built." },
      { term: 'Saved payment method', text: "When you pay your deposit, Stripe saves your payment method. You authorize us to use it to charge your monthly plan on launch day and each month after, and to charge invoices for hourly work you approved in writing. You can withdraw this authorization with 30 days' written notice, which also ends the monthly plan." },
      { term: 'Discounts', text: 'Any discount is shown in Schedule A and applies only to the services and amounts listed there. It does not carry over to extra work, extra revision rounds or other services. A monthly discount applies for as long as that plan stays active; if the plan is cancelled and later restarted, regular pricing applies unless we agree otherwise in writing.' },
      { term: 'Hourly work', text: 'Out-of-scope work is invoiced after it\'s done and is due within 7 days.' },
      { term: 'Late payment', text: 'If a payment is more than 15 days late, we may pause work and suspend monthly services, including hosting, after giving you written notice. Everything resumes once the account is paid up.' },
      { term: 'Payment methods', text: 'Monthly plans: Stripe only. One-time payments: card or bank transfer through Stripe, or another method we accept in writing.' },
      { term: 'Not included in prices', text: 'Third-party costs such as your domain and email hosting (see Hosting and email).' },
    ],
  },
  {
    id: 'timeline', number: '5', title: 'Timeline',
    lead: "Timelines start once we have your deposit and all your content. They're estimates, not guarantees.",
    items: [
      { term: 'Estimated build time', text: 'Standard website: 2 to 3 weeks. Video Scroll website: 3 to 4 weeks. Logo design: 1 to 2 weeks.' },
      { term: 'You agree to', text: '', bullets: [
        'Send all content (text, photos, services and prices, existing logo files) within 10 business days of signing',
        'Give us access to your domain registrar or DNS settings, and for Get Found, manager access to your Google Business Profile',
        'Reply to each review or approval request within 5 business days',
        "Approve the finished site before launch; approval means it's accepted as complete",
      ] },
      { term: 'If you go quiet', text: 'If you stop responding for 30 days, the project pauses. After 60 days with no response, we may close it and keep the deposit. Restarting may need a new schedule and updated pricing.' },
    ],
  },
  {
    id: 'revisions', number: '6', title: 'Revisions',
    lead: 'Each website and logo includes two rounds of revisions. Extra rounds and new work are $85/hour.',
    items: [
      { term: 'What a round is', text: 'One list of all your changes, sent together. Changes sent in pieces count as the same round only if they arrive within 2 business days of each other.' },
      { term: 'What counts as a revision', text: 'Adjustments within the approved scope, such as layout tweaks, color changes or text edits.' },
      { term: 'What counts as a change request', text: 'New pages or features, a new design direction after you approved the design, or a different logo concept after one was chosen.' },
      { term: 'How change requests work', text: 'We send a written estimate. Work starts only after you approve it in writing; an email counts. Change requests may extend the timeline.' },
    ],
  },
  {
    id: 'ownership', number: '7', title: 'Ownership',
    lead: "Once you've paid in full, you own the final website design, the final logo and the content we wrote for you.",
    items: [
      { term: 'Before full payment', text: "All work stays ours, and you can't use it until it's paid for." },
      { term: 'Your materials', text: 'You keep ownership of everything you provide, such as photos, text and existing logos, and you confirm you have the right to use them.' },
      { term: 'Our tools', text: 'We keep our code templates, components and tools, including ones we reuse across projects. You get a permanent, non-exclusive license to use them as part of your site.' },
      { term: 'Logo', text: "On final payment, we transfer all rights we hold in the final logo. Concepts you didn't choose stay ours. Trademark searches and registration are your responsibility." },
      { term: 'Third-party assets', text: 'Fonts, stock photos and other licensed items stay under their own licenses, which you agree to follow.' },
      { term: 'Portfolio and credit', text: 'We may show the work in our portfolio and marketing, and add a small "Site by Kemal Rahman Design" link in your site\'s footer. You can opt out of either in writing at any time.' },
    ],
  },
  {
    id: 'hosting', number: '8', title: 'Hosting and email',
    lead: 'You own your domain and pay third-party costs. We host your site only while a monthly plan is active.',
    items: [
      { term: 'Domain', text: 'Registered in your name and account; you pay the renewals. If we register it for you, we transfer it to you on request.' },
      { term: 'Hosting', text: 'With Care or Get Found, we host your site on our account. Without a plan, you host it on your own account; we deliver the files and give up to 1 hour of help moving it, then $85/hour.' },
      { term: 'Email', text: "Email hosting isn't included. Changing DNS settings can affect existing email. We keep your existing email records in place and take reasonable care, but we aren't responsible for problems caused by your email provider or by settings we weren't told about. Paid mailboxes are your cost." },
      { term: 'Outside services', text: "Your site and plan may rely on services such as Google, hosting providers, form services and AI tools. We aren't responsible for their outages, price changes or policy changes." },
      { term: 'Third-party costs', text: 'You pay for your domain, email hosting, paid fonts, stock media, paid plugins and printing.' },
    ],
  },
  {
    id: 'plans', number: '9', title: 'Monthly plans',
    lead: "Care runs month to month. Get Found has a 3-month minimum, then runs month to month. Cancel either with 30 days' written notice; email counts.",
    items: [
      { term: 'Get Found minimum', text: 'If you cancel Get Found within the first 3 months, the rest of the minimum is still due.' },
      { term: 'No partial refunds', text: "Fees already paid for a month aren't refunded." },
      { term: 'After cancelling', text: 'You can keep Care when you end Get Found. If both end, hosting follows the Hosting section.' },
      { term: 'Price changes', text: "We may change monthly prices with 30 days' written notice." },
      { term: 'Google profile access', text: 'You stay the owner of your profile and add us as a manager, so you never share a password. When the plan ends, we remove our own access.' },
      { term: 'Posting', text: 'We may publish posts and photos without separate approval, unless you ask in writing to approve them first.' },
      { term: 'Review rules', text: 'We never write or buy reviews, offer rewards for reviews, or ask only happy customers for them. You agree to the same while on the plan. We may end the plan immediately if this rule is broken.' },
      { term: 'Profile suspensions', text: "Google can suspend profiles that break its rules. We aren't responsible for suspensions caused by your actions or by Google's own decisions." },
    ],
  },
  {
    id: 'results', number: '10', title: 'Results and fixes',
    lead: "We don't guarantee business results, but we fix our own website errors free for 30 days after launch.",
    items: [
      { term: 'No guaranteed results', text: "Rankings, reviews, calls, traffic and sales depend on things we don't control, including Google, competitors and your location. We don't guarantee any ranking, number of reviews or amount of business." },
      { term: '30-day fix period', text: "For 30 days after launch, we fix errors in our own work at no charge, such as broken links, layout problems or a form that doesn't send." },
      { term: "What it doesn't cover", text: 'Changes you or others make, new requests, problems with third-party services, or browser and device updates released after launch. These are $85/hour, or covered by Care where Care applies.' },
    ],
  },
  {
    id: 'liability', number: '11', title: 'Liability and ending',
    lead: 'Our total liability is capped at what you paid in the 12 months before a claim, and either side can end the agreement in writing.',
    items: [
      { term: 'Liability cap', text: 'Our total liability under this agreement is limited to the fees you paid us in the 12 months before the claim.' },
      { term: 'No indirect damages', text: 'Neither side is liable to the other for lost profits, lost business, lost data or other indirect damages.' },
      { term: 'Your indemnity', text: 'You cover our costs, including reasonable legal fees, for claims arising from materials you provided or from your own business practices, such as your prices, offers or advertising claims.' },
      { term: 'Ending for a breach', text: "Either side may end this agreement in writing if the other breaks it and doesn't fix the problem within 10 days of being told." },
      { term: 'Ending for any reason', text: "Either side may end a one-time project in writing. You then pay for work done to that date at $85/hour; the deposit counts toward that and isn't refunded. We deliver the work you've paid for. Monthly plans end as described in Monthly plans." },
    ],
  },
  {
    id: 'general', number: '12', title: 'General terms',
    lead: "Maryland law governs this agreement, and it's the whole agreement between us.",
    items: [
      { term: 'Independent contractor', text: "We're an independent contractor, not your employee. We may use subcontractors and stay responsible for their work." },
      { term: 'Confidentiality', text: "Each side keeps the other's non-public business information private, except where needed to do the work or required by law." },
      { term: 'Disputes', text: "We'll both first try to resolve any dispute in good faith for 30 days. After that, disputes go to the courts of Montgomery County, Maryland, under Maryland law." },
      { term: 'Notices', text: 'Notices may be sent by email to the addresses in the signature section.' },
      { term: 'Whole agreement', text: "This agreement, your service selections and any signed change orders replace all earlier discussions. Changes must be in writing and accepted by both sides; an email exchange counts." },
      { term: 'Transfer', text: "Neither side may transfer this agreement to someone else without the other's written consent." },
      { term: 'Severability', text: 'If a court finds any part unenforceable, the rest still applies.' },
      { term: 'Signatures', text: 'Electronic signatures count as originals, and each side may sign a separate copy.' },
    ],
  },
];

/* Page-only visuals keyed to a section id. The PDF carries the same facts as text. */
export const TIMELINE = [
  { name: SITES.std.name, weeks: SITES.std.weeks },
  { name: SITES.video.name, weeks: SITES.video.weeks },
  { name: LOGO.name, weeks: LOGO.weeks },
];
export const PAYMENT_STEPS = [
  { title: 'Sign', text: '50% deposit, plus the $350 Get Found setup if it applies' },
  { title: 'Build', text: 'We design and build; you review' },
  { title: 'Approve', text: 'The other 50% before launch or final logo files' },
  { title: 'Launch', text: 'Monthly plan billing starts in Stripe' },
];

/* ---------- money ---------- */

export function money(cents) {
  const neg = cents < 0, n = Math.abs(cents);
  const dollars = Math.floor(n / 100), c = n % 100;
  const d = dollars.toLocaleString('en-US');
  return (neg ? '-' : '') + '$' + d + (c ? '.' + String(c).padStart(2, '0') : '');
}

/* ---------- selection and quote ----------
   normalizeSelection() is strict: anything unexpected throws QuoteError, so a
   tampered request fails loudly instead of quietly pricing something odd. */

export class QuoteError extends Error {}

const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function normDiscount(raw, what) {
  if (raw == null || raw === '' || raw.type === 'none' || raw.type == null) return null;
  const type = raw.type;
  if (type !== 'percent' && type !== 'fixed') throw new QuoteError(`Unknown ${what} discount type.`);
  const v = Number(raw.value);
  if (!Number.isFinite(v) || v <= 0) return null;
  if (type === 'percent') {
    if (v > DISCOUNT_LIMITS.maxPercent) throw new QuoteError(`A ${what} discount can't be more than ${DISCOUNT_LIMITS.maxPercent}%.`);
    return { type, value: Math.round(v * 100) / 100 };
  }
  if (v > 1000000) throw new QuoteError(`That ${what} discount is too large.`);
  return { type, value: Math.round(v * 100) / 100 };
}

export function normalizeSelection(raw) {
  if (!raw || typeof raw !== 'object') throw new QuoteError('Missing selections.');
  const site = raw.site ?? 'none', plan = raw.plan ?? 'none';
  if (site !== 'none' && !SITES[site]) throw new QuoteError('Unknown website option.');
  if (plan !== 'none' && !PLANS[plan]) throw new QuoteError('Unknown plan.');
  const logo = raw.logo === true;
  if (site === 'none' && !logo && plan === 'none') throw new QuoteError('Pick at least one service.');
  const d = raw.discount && typeof raw.discount === 'object' ? raw.discount : {};
  const oneTime = normDiscount(d.oneTime, 'one-time');
  const monthly = plan === 'none' ? null : normDiscount(d.monthly, 'monthly');
  const gfNoSite = plan === 'gf' && site === 'none';
  const out = {
    site, logo, plan,
    hasSite: gfNoSite && raw.hasSite === true,
    discount: {
      label: cleanText(d.label, DISCOUNT_LIMITS.labelMax) || DISCOUNT_LIMITS.defaultLabel,
      oneTime: site === 'none' && !logo ? null : oneTime,
      monthly,
      waiveSetup: gfNoSite && d.waiveSetup === true,
    },
  };
  return out;
}

function discountCents(d, base) {
  if (!d) return 0;
  const raw = d.type === 'percent' ? Math.round(base * Math.round(d.value * 100) / 10000) : Math.round(d.value * 100);
  return Math.min(raw, base);
}

export function computeQuote(rawSelection) {
  const s = normalizeSelection(rawSelection);
  const items = [];
  if (s.site !== 'none') items.push({ key: 'site', label: SITES[s.site].name, cents: SITES[s.site].cents });
  if (s.logo) items.push({ key: 'logo', label: LOGO.name, cents: LOGO.cents });
  const subtotal = items.reduce((a, i) => a + i.cents, 0);

  const oneTimeDiscount = discountCents(s.discount.oneTime, subtotal);
  if (s.discount.oneTime && s.discount.oneTime.type === 'fixed' && Math.round(s.discount.oneTime.value * 100) > subtotal) {
    throw new QuoteError("The one-time discount can't be more than the website and logo total.");
  }
  const net = subtotal - oneTimeDiscount;
  const deposit = Math.round(net / 2);
  const finalPayment = net - deposit;

  const gfNoSite = s.plan === 'gf' && s.site === 'none';
  const setupApplies = gfNoSite && !s.hasSite;
  const setupWaived = setupApplies && s.discount.waiveSetup;
  const setup = setupApplies && !setupWaived ? SETUP_FEE_CENTS : 0;

  let plan = null;
  if (s.plan !== 'none') {
    const p = PLANS[s.plan];
    const mDisc = discountCents(s.discount.monthly, p.cents);
    if (s.discount.monthly && s.discount.monthly.type === 'fixed' && Math.round(s.discount.monthly.value * 100) > p.cents) {
      throw new QuoteError("The monthly discount can't be more than the plan price.");
    }
    const monthly = p.cents - mDisc;
    if (monthly < DISCOUNT_LIMITS.minMonthlyCents) throw new QuoteError('The monthly price after discount must be at least ' + money(DISCOUNT_LIMITS.minMonthlyCents) + '.');
    plan = {
      key: s.plan, name: p.name, listCents: p.cents, discountCents: mDisc, monthlyCents: monthly,
      startsOn: s.site === 'none' ? 'signing' : 'launch',
      minMonths: p.minMonths || 0, minTotalCents: (p.minMonths || 0) * monthly,
    };
  }

  const dueNow = deposit + setup;
  return {
    selection: s, items, subtotalCents: subtotal,
    oneTimeDiscountCents: oneTimeDiscount, netOneTimeCents: net,
    depositCents: deposit, finalPaymentCents: finalPayment,
    setupCents: setup, setupWaived, setupListCents: setupApplies ? SETUP_FEE_CENTS : 0,
    dueNowCents: dueNow, oneTimeTotalCents: net + setup,
    plan, hasDiscount: oneTimeDiscount > 0 || (plan?.discountCents ?? 0) > 0 || setupWaived,
    discountLabel: s.discount.label,
    finalDueLabel: s.site !== 'none' && s.logo ? 'Due before launch and logo delivery' : s.site !== 'none' ? 'Due before launch' : 'Due at final logo delivery',
  };
}

/* ---------- canonical JSON (for the content hash) ---------- */

export function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(v[k])).join(',') + '}';
}

/* Everything the content hash covers besides the selections and amounts. */
export const TERMS_SNAPSHOT = {
  version: CONTRACT_VERSION, designer: DESIGNER, sections: SECTIONS,
  sites: SITES, logo: LOGO, plans: PLANS, setupFeeCents: SETUP_FEE_CENTS, hourlyCents: HOURLY_CENTS,
  consentText: CONSENT_TEXT, intentText: INTENT_TEXT,
};
