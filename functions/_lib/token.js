// Entitlement tokens for Cloudflare Pages Functions (Web Crypto, no Node APIs).
// Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256 signature).
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes) {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function getSecret(env) {
  if (!env.ENTITLEMENT_SECRET) throw new Error('ENTITLEMENT_SECRET is not configured');
  return env.ENTITLEMENT_SECRET;
}

function importKey(env, usage) {
  return crypto.subtle.importKey('raw', encoder.encode(getSecret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

export async function signToken(env, payload) {
  const payloadBase64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importKey(env, 'sign');
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadBase64));
  return `${payloadBase64}.${toBase64Url(new Uint8Array(signature))}`;
}

// Returns the payload object when the signature is valid, otherwise false.
export async function verifyToken(env, token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payloadBase64, signatureBase64] = token.split('.');
  if (!payloadBase64 || !signatureBase64) return false;
  try {
    const key = await importKey(env, 'verify');
    const ok = await crypto.subtle.verify('HMAC', key, fromBase64Url(signatureBase64), encoder.encode(payloadBase64));
    if (!ok) return false;
    return JSON.parse(decoder.decode(fromBase64Url(payloadBase64)));
  } catch {
    return false;
  }
}

// Compare two strings without leaking where they differ: hash both, then XOR the digests.
async function safeEqual(a, b) {
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const x = new Uint8Array(da);
  const y = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// OWNER_RESTORE_CODE may hold one code or several separated by commas (for past buyers
// you hand a code to). Each code must be at least 16 characters.
export async function isOwnerCode(env, token) {
  if (typeof token !== 'string' || !env.OWNER_RESTORE_CODE) return false;
  const codes = env.OWNER_RESTORE_CODE.split(',').map((c) => c.trim()).filter((c) => c.length >= 16);
  let match = false;
  for (const code of codes) {
    if (await safeEqual(token, code)) match = true;
  }
  return match;
}
