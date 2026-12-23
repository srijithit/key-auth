import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

// Load .env.local first (populated by `vercel env pull`), then .env
dotenv.config({ path: '.env.local' });
dotenv.config();

const IS_VERCEL = Boolean(process.env.VERCEL);

function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET !== 'change-me-to-a-long-random-secret') {
    return process.env.JWT_SECRET;
  }
  if (IS_VERCEL) {
    throw new Error('JWT_SECRET environment variable must be set on Vercel.');
  }
  const dataDir = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = path.join(dataDir, '.jwt_secret');
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(secretPath, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

let cachedJwtSecret = null;

export function getJwtSecret() {
  if (!cachedJwtSecret) {
    cachedJwtSecret = resolveJwtSecret();
  }
  return cachedJwtSecret;
}

export function getDatabaseUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
}

export const CONFIG = {
  IS_VERCEL,
  PORT: Number(process.env.PORT || 4100),
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5174',
  JWT_EXPIRES_IN: '7d',
  BRAND_NAME: 'ADAM CORP KEY AUTH',
  API_VERSION: '1.3',
  MAX_UPLOAD_BYTES: 4 * 1024 * 1024, // Safe under Vercel Function 4.5 MB payload cap
  PLAN_LIMITS: {
    tester: { name: 'Tester', maxApps: 2, maxUsers: 10, maxLicenses: 50, priceMonthly: 0, priceYearly: 0 },
    developer: { name: 'Developer', maxApps: 10, maxUsers: 10000, maxLicenses: 25000, priceMonthly: 2.99, priceYearly: 14.99 },
    seller: { name: 'Seller', maxApps: 50, maxUsers: 100000, maxLicenses: 250000, priceMonthly: 4.99, priceYearly: 24.99 }
  }
};
