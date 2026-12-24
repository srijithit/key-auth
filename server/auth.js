import jwt from 'jsonwebtoken';
import { CONFIG, getJwtSecret } from './config.js';
import { queryOne } from './db.js';

export function signAccountToken(account) {
  return jwt.sign(
    { sub: account.id, email: account.email, role: account.role, purpose: 'auth' },
    getJwtSecret(),
    { expiresIn: CONFIG.JWT_EXPIRES_IN }
  );
}

export function signChallengeToken(account) {
  return jwt.sign(
    { sub: account.id, purpose: '2fa' },
    getJwtSecret(),
    { expiresIn: '10m' }
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  let token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token && req.cookies?.ac_token) {
    token = req.cookies.ac_token;
  }
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, getJwtSecret());
    if (payload.purpose === '2fa') {
      return res.status(401).json({ error: 'Two-factor verification required' });
    }
    const account = await queryOne(
      'SELECT id, email, username, full_name, avatar_url, role, plan, billing_cycle, owner_id, totp_enabled, disabled, parent_account_id, created_at FROM accounts WHERE id = $1',
      [payload.sub]
    );
    if (!account) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    if (account.disabled) {
      return res.status(403).json({ error: 'This account has been disabled.' });
    }
    req.account = account;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export async function requireOwnedApp(req, res, next) {
  const appId = Number(req.params.appId || req.body?.appId || req.query?.appId);
  if (!Number.isInteger(appId) || appId <= 0) {
    return res.status(400).json({ error: 'Valid application ID is required' });
  }
  try {
    let app = null;
    if (req.account.role === 'client') {
      app = await queryOne(
        `SELECT a.* FROM applications a
         JOIN client_app_access c ON c.app_id = a.id
         WHERE a.id = $1 AND c.account_id = $2`,
        [appId, req.account.id]
      );
    } else {
      app = await queryOne(
        'SELECT * FROM applications WHERE id = $1 AND account_id = $2',
        [appId, req.account.id]
      );
    }
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    req.appRecord = app;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function createRateLimiter({ windowMs = 60_000, max = 60, message = 'Too many requests' } = {}) {
  const hits = new Map();
  if (!CONFIG.IS_VERCEL) {
    setInterval(() => {
      const cutoff = Date.now() - windowMs;
      for (const [key, list] of hits.entries()) {
        const active = list.filter((ts) => ts > cutoff);
        if (active.length === 0) hits.delete(key);
        else hits.set(key, active);
      }
    }, Math.max(windowMs, 30_000)).unref();
  }

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const list = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (list.length >= max) {
      return res.status(429).json({ success: false, message, error: message });
    }
    list.push(now);
    hits.set(key, list);
    return next();
  };
}

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const raw = req.socket?.remoteAddress || req.ip || '127.0.0.1';
  return raw.replace(/^::ffff:/, '');
}
