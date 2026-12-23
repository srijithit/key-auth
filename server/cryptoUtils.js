import crypto from 'node:crypto';

const ALPHANUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function randomOwnerId(len = 10) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHANUM[bytes[i] % ALPHANUM.length];
  }
  return out;
}

export function randomSecret() {
  return crypto.randomBytes(32).toString('hex');
}

export function generateMaskedKey(mask = 'ADAM-****-****-****') {
  const normalized = String(mask || 'ADAM-****-****-****').slice(0, 64);
  let out = '';
  for (const ch of normalized) {
    if (ch === '*') {
      out += ALPHANUM[crypto.randomInt(0, ALPHANUM.length)];
    } else if (ch === 'X') {
      out += 'ABCDEF0123456789'[crypto.randomInt(0, 16)];
    } else if (ch === '#') {
      out += String(crypto.randomInt(0, 10));
    } else {
      out += ch;
    }
  }
  return out;
}

export function generateAccessToken() {
  const part = () => crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ACTK-${part()}-${part()}-${part()}`;
}

export function signPayload(payloadString, secret) {
  return crypto.createHmac('sha256', String(secret)).update(payloadString).digest('hex');
}

export function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function safeCsvCell(val) {
  const s = String(val ?? '');
  const escaped = s.replace(/"/g, '""');
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(escaped);
  return `"${needsFormulaGuard ? "'" : ''}${escaped}"`;
}
