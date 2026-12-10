/* POST /api/send-code { documentId, unlockToken, email } -> { token, expiresAt }
   Emails a 6-digit code. Stateless: the token is an HMAC of document + email +
   code + expiry. Needs the unlock token so strangers can't use this to send
   mail from our domain. */
import { route, HttpError, readJson, clientIp, rateLimit, isUuid, validEmail } from './_lib/http.mjs';
import { checkUnlockToken, makeEmailCode } from './_lib/tokens.mjs';
import { sendMail } from './_lib/mail.mjs';

export default route(async (req, res, send) => {
  const ip = clientIp(req);
  const b = readJson(req, 4000);
  if (!isUuid(b.documentId) || !checkUnlockToken(b.unlockToken, b.documentId)) throw new HttpError(401, 'Kemal needs to unlock this first.');
  const email = String(b.email || '').trim();
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (!rateLimit('code-ip:' + ip, 8, 10 * 60 * 1000) || !rateLimit('code-to:' + email.toLowerCase(), 4, 10 * 60 * 1000)) throw new HttpError(429, 'Too many codes requested. Wait a few minutes.');
  const { code, token, expiresAt } = makeEmailCode(b.documentId, email);
  await sendMail({
    to: email, subject: `Your code is ${code}`,
    text: `Your Kemal Rahman Design signing code is ${code}. It works for 10 minutes. If you didn't expect this, ignore this email.`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#0a0a0a"><p>Your signing code:</p><p style="font-size:32px;letter-spacing:6px;font-weight:700;margin:8px 0">${code}</p><p style="color:#555;font-size:13px">It works for 10 minutes. If you didn't expect this, ignore this email.</p></div>`,
  });
  send(200, { ok: true, token, expiresAt });
});
