/* POST /api/unlock  { pin, documentId } -> { token, unlockedAt, expiresAt }
   Kemal entering the PIN is his approval and countersignature. The token is
   bound to the one documentId and lasts 2 hours. */
import { route, HttpError, readJson, clientIp, rateLimit, isUuid } from './_lib/http.mjs';
import { pinMatches, makeUnlockToken } from './_lib/tokens.mjs';

export default route(async (req, res, send) => {
  const ip = clientIp(req);
  if (!rateLimit('pin:' + ip, 6, 15 * 60 * 1000)) throw new HttpError(429, 'Too many attempts. Wait 15 minutes.');
  const { pin, documentId } = readJson(req, 4000);
  if (!isUuid(documentId)) throw new HttpError(400, 'Reload the page and try again.');
  if (!pinMatches(pin)) {
    await new Promise(r => setTimeout(r, 700)); // slows guessing
    console.warn('[unlock] bad PIN from', ip);
    throw new HttpError(401, 'That PIN is not right.');
  }
  send(200, { ok: true, ...makeUnlockToken(documentId) });
});
