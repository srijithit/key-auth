import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(byteLength = 20) {
  const bytes = crypto.randomBytes(byteLength);
  let bits = '';
  for (const byte of bytes) {
    bits += byte.toString(2).padStart(8, '0');
  }
  let out = '';
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5);
    if (chunk.length === 5) {
      out += BASE32_ALPHABET[parseInt(chunk, 2)];
    }
  }
  return out;
}

export function base32Decode(input) {
  const clean = String(input || '')
    .toUpperCase()
    .replace(/[\s=-]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret, timestampMs = Date.now(), stepSeconds = 30, digits = 6) {
  const key = base32Decode(secret);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = binCode % 10 ** digits;
  return String(otp).padStart(digits, '0');
}

export function verifyTotpCode(secret, code, { window = 1, stepSeconds = 30, digits = 6 } = {}) {
  const cleaned = String(code || '').replace(/\s+/g, '');
  if (!secret || !/^\d{6}$/.test(cleaned)) return false;

  const now = Date.now();
  const supplied = Buffer.from(cleaned, 'utf8');
  for (let drift = -window; drift <= window; drift++) {
    const candidate = generateTotpCode(secret, now + drift * stepSeconds * 1000, stepSeconds, digits);
    const expected = Buffer.from(candidate, 'utf8');
    if (supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected)) {
      return true;
    }
  }
  return false;
}

export function formatTotpAccountLabel(record) {
  return buildTotpParams(record).accountLabel;
}

export function buildTotpParams(record) {
  if (record?.role === 'client') {
    const email = String(record?.email || record?.username || 'client').trim();
    return {
      issuer: 'ADAM Auth',
      accountLabel: `ADAM Auth: ${email}`
    };
  }
  const name = String(record?.full_name || record?.name || record?.username || record?.email || 'ADAM Auth').trim();
  const label = /key\s*auth$/i.test(name) ? name : `${name} Key Auth`;
  return {
    issuer: label,
    accountLabel: label
  };
}

export function buildOtpAuthUrl({ issuer, accountLabel = 'ADAM Auth Key Auth', secret }) {
  const label = String(accountLabel || issuer || 'ADAM Auth Key Auth').trim();
  const finalIssuer = String(issuer || label).trim();
  const encIssuer = encodeURIComponent(finalIssuer);
  const encLabel = encodeURIComponent(label);
  return `otpauth://totp/${encLabel}?secret=${encodeURIComponent(secret)}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
}
