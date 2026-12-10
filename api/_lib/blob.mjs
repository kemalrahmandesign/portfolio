import { put } from '@vercel/blob';

/* Private, never overwritten. A repeat of the same documentId fails with a
   conflict instead of replacing a signed record. */
export async function storeBytes(pathname, bytes, contentType) {
  try {
    const r = await put(pathname, bytes, { access: 'private', contentType, addRandomSuffix: false, allowOverwrite: false });
    return { url: r.url, pathname: r.pathname };
  } catch (e) {
    if (/already exists|exists/i.test(String(e && e.message))) { const err = new Error('exists'); err.code = 'EXISTS'; throw err; }
    throw e;
  }
}
