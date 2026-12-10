import test from 'node:test';
import assert from 'node:assert/strict';
import { setEnv } from './helpers.mjs';
setEnv();
const T = await import('../../api/_lib/tokens.mjs');
const D = '11111111-1111-4111-8111-111111111111', D2 = '22222222-2222-4222-8222-222222222222';

test('PIN check', () => { assert.ok(T.pinMatches('correct-horse-9')); assert.ok(!T.pinMatches('correct-horse-8')); assert.ok(!T.pinMatches('')); assert.ok(!T.pinMatches(undefined)); assert.ok(!T.pinMatches({})); });
test('unlock token: valid, bound to document, expires, tamper-proof', () => {
  const now = 1_000_000, { token } = T.makeUnlockToken(D, now);
  assert.ok(T.checkUnlockToken(token, D, now + 1000));
  assert.equal(T.checkUnlockToken(token, D2, now + 1000), null);
  assert.equal(T.checkUnlockToken(token, D, now + T.UNLOCK_TTL_MS + 1), null);
  const [b, s] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ d: D, iat: now, exp: now + 9e12 })).toString('base64url');
  assert.equal(T.checkUnlockToken(forged + '.' + s, D, now + 1000), null);
  assert.equal(T.checkUnlockToken(b + '.' + s.slice(0, -2) + 'AA', D, now + 1000), null);
  for (const bad of ['', 'abc', null, undefined, 5, b, b + '.' + s + '.x']) assert.equal(T.checkUnlockToken(bad, D, now), null);
});
test('email code: right code passes; wrong email/code/doc/expiry fail', () => {
  const now = 5_000_000, { code, token } = T.makeEmailCode(D, 'Client@Example.com', now);
  assert.ok(T.checkEmailCode(D, 'client@example.com', code, token, now + 1000));
  assert.ok(!T.checkEmailCode(D, 'other@example.com', code, token, now + 1000));
  assert.ok(!T.checkEmailCode(D2, 'client@example.com', code, token, now + 1000));
  assert.ok(!T.checkEmailCode(D, 'client@example.com', code === '000000' ? '000001' : '000000', token, now + 1000));
  assert.ok(!T.checkEmailCode(D, 'client@example.com', code, token, now + T.CODE_TTL_MS + 1));
  assert.ok(!T.checkEmailCode(D, 'client@example.com', 'abcdef', token, now));
  assert.ok(!T.checkEmailCode(D, 'client@example.com', code, token.replace(/^\d+/, String(now + 9e9)), now));
});
test('a short secret or PIN is refused, not accepted', async () => {
  const keep = process.env.HMAC_SECRET; process.env.HMAC_SECRET = 'short';
  assert.throws(() => T.makeUnlockToken(D)); process.env.HMAC_SECRET = keep;
  const p = process.env.SIGN_PIN; process.env.SIGN_PIN = '1234'; assert.throws(() => T.pinMatches('1234')); process.env.SIGN_PIN = p;
});
