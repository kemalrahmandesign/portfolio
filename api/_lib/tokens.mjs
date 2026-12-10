/* Stateless HMAC tokens: unlock token (Kemal's PIN) and email-code token.
   Format: base64url(json) + "." + base64url(hmac). Constant-time verification. */
import { createHmac, createHash, timingSafeEqual, randomInt } from 'node:crypto';
import { signingSecret, signPin } from './env.mjs';

const b64u = b => Buffer.from(b).toString('base64url');
const mac = (data, purpose) => createHmac('sha256', signingSecret()).update(purpose + '\n' + data).digest();

export function safeEqual(a, b) {
  const x = createHash('sha256').update(String(a)).digest();
  const y = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(x, y);
}

export function seal(payload, purpose) {
  const body = b64u(JSON.stringify(payload));
  return body + '.' + b64u(mac(body, purpose));
}

export function open(token, purpose, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2000) return null;
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  let given;
  try { given = Buffer.from(sig, 'base64url'); } catch { return null; }
  const want = mac(body, purpose);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
  if (!payload || typeof payload.exp !== 'number' || payload.exp <= now) return null;
  return payload;
}

/* ---- unlock (Kemal's PIN). Bound to ONE documentId, so a token can't be
   replayed to sign a different agreement. ---- */
export const UNLOCK_TTL_MS = 2 * 60 * 60 * 1000;

export const pinMatches = pin => typeof pin === 'string' && pin.length <= 200 && safeEqual(pin, signPin());

export function makeUnlockToken(documentId, now = Date.now()) {
  return { token: seal({ d: documentId, iat: now, exp: now + UNLOCK_TTL_MS }, 'unlock'), unlockedAt: now, expiresAt: now + UNLOCK_TTL_MS };
}

export function checkUnlockToken(token, documentId, now = Date.now()) {
  const p = open(token, 'unlock', now);
  if (!p || p.d !== documentId || typeof p.iat !== 'number') return null;
  return p;
}

/* ---- email code. HMAC(secret, docId|email|code|exp) so the code can't be
   brute-forced offline from the token. ---- */
export const CODE_TTL_MS = 10 * 60 * 1000;
const codeMac = (documentId, email, code, exp) => b64u(mac([documentId, email, code, exp].join('|'), 'emailcode'));

export function makeEmailCode(documentId, email, now = Date.now()) {
  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const exp = now + CODE_TTL_MS;
  return { code, token: exp + '.' + codeMac(documentId, email.toLowerCase(), code, exp), expiresAt: exp };
}

export function checkEmailCode(documentId, email, code, token, now = Date.now()) {
  if (typeof token !== 'string' || typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
  const [expStr, sig, extra] = token.split('.');
  const exp = Number(expStr);
  if (!sig || extra !== undefined || !Number.isFinite(exp) || exp <= now) return false;
  const want = Buffer.from(codeMac(documentId, email.toLowerCase(), code, exp));
  const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want);
}
