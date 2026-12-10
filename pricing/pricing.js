/* Display-only price list. Reads the same terms module as the contract, so
   the prices here can never drift from what the agreement says. */
import { SITES, LOGO, PLANS, SETUP_FEE_CENTS, HOURLY_CENTS, PAYMENT_STEPS, TIMELINE, money } from '../contract/terms.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const ul = a => h('ul', {}, a.map(x => h('li', {}, x)));
const card = (title, price, lead, ...body) => h('article', { class: 'card' }, h('header', {}, h('h3', {}, title), h('span', { class: 'price num' }, price)), lead ? h('p', {}, lead) : null, ...body);
const weeks = w => `Typically ${w[0]}–${w[1]} weeks`;

document.getElementById('p-sites').append(
  h('h2', { class: 'pr-h' }, 'One-time services'),
  h('div', { class: 'cards' },
    card(SITES.std.name, money(SITES.std.cents), weeks(SITES.std.weeks), ul(SITES.std.includes)),
    card(SITES.video.name, money(SITES.video.cents), weeks(SITES.video.weeks) + '. ' + SITES.video.lead, ul(SITES.video.includes)),
    card(LOGO.name, money(LOGO.cents), weeks(LOGO.weeks), ul(LOGO.includes)),
  ),
  h('h2', { class: 'pr-h' }, 'Monthly plans'),
  h('div', { class: 'cards' },
    card(PLANS.care.name, money(PLANS.care.cents) + '/mo', 'Month to month. Cancel with 30 days’ notice.', ul(PLANS.care.includes)),
    card(PLANS.gf.name, money(PLANS.gf.cents) + '/mo', PLANS.gf.lead + ` ${PLANS.gf.minMonths}-month minimum, then month to month.`,
      h('h4', {}, 'First month (setup)'), ul(PLANS.gf.setup), h('h4', {}, 'Every month'), ul(PLANS.gf.monthly),
      h('p', { class: 'note' }, `Setup fee: ${money(SETUP_FEE_CENTS)} one-time, only if I didn’t build your site.`)),
  ),
);

document.getElementById('p-pay').append(
  h('h2', { class: 'pr-h' }, 'How payment works'),
  h('ol', { class: 'steps' }, PAYMENT_STEPS.map(p => h('li', {}, h('b', {}, p.title), p.text))),
  h('p', { class: 'hint' }, `Anything outside what's listed is ${money(HOURLY_CENTS)}/hour, and only after you approve it in writing.`),
);
