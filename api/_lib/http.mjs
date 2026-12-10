/* Small shared HTTP helpers for the /api functions. */
import { ConfigError } from './env.mjs';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function clientIp(req) {
  const h = req.headers || {};
  const first = v => (Array.isArray(v) ? v[0] : String(v || '')).split(',')[0].trim();
  return first(h['x-vercel-forwarded-for']) || first(h['x-real-ip']) || first(h['x-forwarded-for']) || 'unknown';
}

/* Best-effort limiter. Serverless instances don't share memory, so this slows
   a casual attacker but is NOT a hard guarantee. Pair it with a Vercel
   Firewall rate-limit rule on /api/* and a long SIGN_PIN. */
const buckets = new Map();
export function rateLimit(key, max, windowMs, now = Date.now()) {
  const hits = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= max) { buckets.set(key, hits); return false; }
  hits.push(now); buckets.set(key, hits);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k);
  return true;
}
export const resetRateLimits = () => buckets.clear();

export function readJson(req, maxBytes = 1_000_000) {
  const len = Number(req.headers?.['content-length'] || 0);
  if (len > maxBytes) throw new HttpError(413, 'Request too large.');
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  if (typeof b === 'string' && b.length <= maxBytes) { try { return JSON.parse(b); } catch { /* fallthrough */ } }
  throw new HttpError(400, 'Send JSON.');
}

export function readRaw(req, maxBytes = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > maxBytes) { reject(new HttpError(413, 'Too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export const isUuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

/* Wrap a handler: POST only, never cached, errors become clean JSON. Internal
   details are logged server-side and never sent to the browser. */
export function route(handler, { methods = ['POST'] } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const send = (status, body) => { res.status(status).json(body); };
    try {
      if (!methods.includes(req.method)) { res.setHeader('Allow', methods.join(', ')); return send(405, { ok: false, error: 'Method not allowed.' }); }
      await handler(req, res, send);
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { ok: false, error: e.message });
      if (e instanceof ConfigError) { console.error('[config]', e.message); return send(500, { ok: false, error: 'The server is not set up yet. Tell Kemal.' }); }
      console.error('[api]', e && e.stack || e);
      return send(500, { ok: false, error: 'Something went wrong on our side. Nothing was submitted. Try again.' });
    }
  };
}

const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
export const validEmail = e => typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);

export const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
