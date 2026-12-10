export function setEnv() {
  Object.assign(process.env, {
    SIGN_PIN: 'correct-horse-9', HMAC_SECRET: 'x'.repeat(40), KEMAL_EMAIL: 'kemal@example.com', MAIL_FROM: 'Kemal <hello@send.example.com>',
    RESEND_API_KEY: 're_test', STRIPE_SECRET_KEY: 'sk_test_123', STRIPE_WEBHOOK_SECRET: 'whsec_test',
    STRIPE_PRICE_CARE: 'price_care', STRIPE_PRICE_GETFOUND: 'price_gf', STRIPE_PRICE_GF_SETUP: 'price_setup',
    BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test_abc', AIRTABLE_TOKEN: 'pat_test', AIRTABLE_BASE_ID: 'appTEST', AIRTABLE_TABLE: 'Contracts',
  });
}
export const mockRes = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
export const mockReq = (body, headers = {}) => ({ method: 'POST', body, headers: { 'x-real-ip': '203.0.113.9', 'user-agent': 'TestUA/1.0', ...headers } });
