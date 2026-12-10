/* Environment access. Fails closed: a missing or weak secret is a 500, never a bypass. */
export class ConfigError extends Error {}

export function env(name, { required = true } = {}) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    if (required) throw new ConfigError(`Server is missing ${name}.`);
    return '';
  }
  return v;
}

export function signingSecret() {
  const s = env('HMAC_SECRET');
  if (s.length < 32) throw new ConfigError('HMAC_SECRET must be at least 32 characters.');
  return s;
}

export function signPin() {
  const p = env('SIGN_PIN');
  if (p.length < 6) throw new ConfigError('SIGN_PIN must be at least 6 characters.');
  return p;
}

export const siteUrl = () => (env('SITE_URL', { required: false }) || 'https://kemalrahman.com').replace(/\/+$/, '');
