# Contract page setup (`/contract`)

Hidden e-sign page: `contract/` (page), `api/` (Vercel functions), `vercel.json`
(route, headers), `robots.txt`. **It needs Vercel.** GitHub Pages can't run
`/api`, and `pages.yml` now strips the contract files from the Pages build.

Wording, prices and packages live only in `contract/terms.js`. Change any of
them and bump `CONTRACT_VERSION`. Run `npm run test:contract` before deploying.

## 1. Vercel env vars (Project > Settings > Environment Variables)
Names are in `.env.example`. Notes:
- `SIGN_PIN`: 8+ characters (the server refuses under 6). The limiter is
  best-effort on serverless, so also add a **Vercel Firewall rate-limit rule**
  on `/api/*` (e.g. 20 requests / minute / IP).
- `HMAC_SECRET`: 32+ random characters (`openssl rand -hex 32`).
- `SITE_URL` optional, defaults to `https://kemalrahman.com`.

## 2. Stripe (test mode first)
- Products/Prices: Care $75/month, Get Found $250/month, Get Found setup $350
  one-time. Put the `price_...` IDs in `STRIPE_PRICE_*`. The server checks each
  Price against `terms.js` before charging and refuses on a mismatch.
- Enable card + ACH (US bank account).
- Webhook endpoint `https://kemalrahman.com/api/stripe-webhook`, events
  `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`. Copy the signing secret to
  `STRIPE_WEBHOOK_SECRET`.
- Sites: the deposit is charged and the payment method saved; start the monthly
  subscription from the dashboard on launch day using the amount in the
  Airtable row / Kemal's email (it already includes any discount).

## 3. Email (Resend) without touching existing email
Verify a **subdomain** such as `send.kemalrahman.com` and add only the DNS
records Resend lists for it. Do not change nameservers, MX or any existing
record on the root domain. `MAIL_FROM` = `Kemal Rahman <hello@send.kemalrahman.com>`.

## 4. Airtable table `Contracts`
Fields (exact names): Document ID, Client, Business, Email, Phone, Selections,
Discount (text); Due at signing, Due later, Monthly, One-time total (number);
Content Hash, PDF SHA-256, Blob URL (text); Signed At (text or date);
Email Verified (checkbox); Status (single select or text: Signed, Deposit paid,
Plan active, Payment failed). Token scopes: `data.records:read/write`.

## 5. Vercel Blob
Create a **private** store and connect it (sets `BLOB_READ_WRITE_TOKEN`). Each
signing writes `contracts/{year}/{documentId}.pdf` and a matching `.json`
(full record + signature image + PDF SHA-256) that is never overwritten.

## Discounts
After Kemal unlocks, a Kemal-only Discount panel appears (percent or dollars off
the website/logo total and/or the monthly plan, waive setup fee, label shown on
the agreement). Discounts are validated and applied server-side only with a valid
unlock token, appear in Schedule A and the PDF, and are part of the content hash.
The browser also sends the totals it displayed; if they differ from the server's
computation the signing is refused.

## Before real clients
Maryland attorney review of the terms and the flow. The 2026-12-10 additions
(Schedule A, Saved payment method, Discounts) are new wording that was not in
the original agreement and especially need that review.
