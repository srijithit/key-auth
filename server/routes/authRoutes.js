import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import { query, queryOne } from '../db.js';
import { CONFIG, getJwtSecret } from '../config.js';
import { randomOwnerId, randomSecret, randomToken } from '../cryptoUtils.js';
import { buildOtpAuthUrl, formatTotpAccountLabel, generateBase32Secret, verifyTotpCode } from '../totp.js';
import { createRateLimiter, requireAuth, signAccountToken, signChallengeToken } from '../auth.js';

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30, message: 'Too many authentication attempts. Please wait a minute.' });

function publicAccount(record) {
  return {
    id: record.id,
    email: record.email,
    username: record.username,
    full_name: record.full_name || '',
    avatar_url: record.avatar_url || '',
    role: record.role,
    plan: record.plan,
    billing_cycle: record.billing_cycle,
    owner_id: record.owner_id,
    totp_enabled: Boolean(record.totp_enabled),
    created_at: record.created_at
  };
}

async function buildTwoFactorChallenge(record) {
  let secret = record.totp_secret || '';
  const setupRequired = !record.totp_enabled || !secret;
  if (!secret) {
    secret = generateBase32Secret(20);
    await query('UPDATE accounts SET totp_secret = $1, updated_at = NOW() WHERE id = $2', [secret, record.id]);
  }
  const challengeToken = signChallengeToken(record);
  const accountLabel = formatTotpAccountLabel(record);

  if (setupRequired) {
    const otpauthUrl = buildOtpAuthUrl({
      issuer: accountLabel,
      accountLabel,
      secret
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
      width: 184,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' }
    });
    return {
      requires2fa: true,
      setupRequired: true,
      challengeToken,
      accountLabel,
      manualSecret: secret,
      otpauthUrl,
      qrDataUrl
    };
  }

  return {
    requires2fa: true,
    setupRequired: false,
    challengeToken,
    accountLabel
  };
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!username || username.length < 3 || username.length > 32) {
      return res.status(400).json({ error: 'Username must be between 3 and 32 characters.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const existing = await queryOne('SELECT id FROM accounts WHERE LOWER(email) = $1', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    let ownerId = randomOwnerId(10);
    while (await queryOne('SELECT id FROM accounts WHERE owner_id = $1', [ownerId])) {
      ownerId = randomOwnerId(10);
    }

    const totpSecret = generateBase32Secret(20);
    const account = await queryOne(
      `INSERT INTO accounts (email, username, full_name, password_hash, role, plan, billing_cycle, owner_id, totp_secret, totp_enabled)
       VALUES ($1, $2, $3, $4, 'owner', 'tester', 'yearly', $5, $6, 0)
       RETURNING id, email, username, full_name, role, plan, billing_cycle, owner_id, totp_secret, totp_enabled, created_at`,
      [email, username, username, passwordHash, ownerId, totpSecret]
    );

    const starterApp = await queryOne(
      `INSERT INTO applications (account_id, name, owner_id, secret, seller_key, version, hwid_lock)
       VALUES ($1, $2, $3, $4, $5, '1.0', 1)
       RETURNING id`,
      [account.id, `${username}-app`, ownerId, randomSecret(), `ac_sell_${randomToken(18)}`]
    );
    await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, 1, $3)', [
      starterApp.id,
      'default',
      'Default access tier'
    ]);
    await query('INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, 3)', [starterApp.id, 'general']);

    const challenge = await buildTwoFactorChallenge(account);
    return res.status(201).json(challenge);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body?.email || req.body?.identifier || req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email or username and password are required.' });
    }

    const record = await queryOne(
      'SELECT * FROM accounts WHERE LOWER(email) = $1 OR LOWER(username) = $1',
      [identifier]
    );
    if (!record || !bcrypt.compareSync(password, record.password_hash)) {
      return res.status(401).json({ error: 'Invalid email, username, or password.' });
    }
    if (record.disabled) {
      return res.status(403).json({ error: 'This account has been disabled by the administrator.' });
    }

    const challenge = await buildTwoFactorChallenge(record);
    return res.json(challenge);
  } catch (err) {
    return next(err);
  }
});

router.post('/verify-2fa', authLimiter, async (req, res, next) => {
  try {
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const code = String(req.body?.code || '').replace(/\s+/g, '');

    if (!challengeToken) {
      return res.status(400).json({ error: 'Verification session missing. Please sign in again.' });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Enter a valid 6-digit authenticator code.' });
    }

    let payload;
    try {
      payload = jwt.verify(challengeToken, getJwtSecret());
    } catch {
      return res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
    }
    if (payload.purpose !== '2fa') {
      return res.status(401).json({ error: 'Invalid verification token.' });
    }

    const record = await queryOne('SELECT * FROM accounts WHERE id = $1', [payload.sub]);
    if (!record) {
      return res.status(401).json({ error: 'Account no longer exists.' });
    }
    if (record.disabled) {
      return res.status(403).json({ error: 'This account has been disabled.' });
    }
    if (!record.totp_secret || !verifyTotpCode(record.totp_secret, code, { window: 1 })) {
      return res.status(401).json({ error: 'Invalid authenticator code. Please check your app and try again.' });
    }

    if (!record.totp_enabled) {
      await query('UPDATE accounts SET totp_enabled = 1, updated_at = NOW() WHERE id = $1', [record.id]);
      record.totp_enabled = 1;
    }

    const account = publicAccount(record);
    const token = signAccountToken(account);
    return res.json({
      token,
      account,
      planLimits: CONFIG.PLAN_LIMITS[account.plan] || CONFIG.PLAN_LIMITS.tester
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    account: publicAccount(req.account),
    planLimits: CONFIG.PLAN_LIMITS[req.account.plan] || CONFIG.PLAN_LIMITS.tester,
    plans: CONFIG.PLAN_LIMITS
  });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const rawName = req.body?.display_name ?? req.body?.full_name ?? req.body?.username;
    const displayName = rawName !== undefined ? String(rawName).trim().slice(0, 64) : (req.account.full_name || req.account.username);
    if (!displayName || displayName.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }

    let avatarUrl = req.account.avatar_url || '';
    if (req.body?.avatar_url !== undefined) {
      const candidate = String(req.body.avatar_url || '');
      if (candidate === '') {
        avatarUrl = '';
      } else {
        if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(candidate)) {
          return res.status(400).json({ error: 'Avatar must be a PNG, JPG, WEBP, or GIF image.' });
        }
        if (candidate.length > 3 * 1024 * 1024) {
          return res.status(400).json({ error: 'Avatar image exceeds the 2 MB limit.' });
        }
        avatarUrl = candidate;
      }
    }

    const updated = await queryOne(
      `UPDATE accounts SET full_name = $1, avatar_url = $2, updated_at = NOW() WHERE id = $3
       RETURNING id, email, username, full_name, avatar_url, role, plan, billing_cycle, owner_id, totp_enabled, created_at`,
      [displayName, avatarUrl, req.account.id]
    );
    return res.json({ account: publicAccount(updated) });
  } catch (err) {
    return next(err);
  }
});

router.post('/password', requireAuth, async (req, res, next) => {
  try {
    if (req.account.role === 'client') {
      return res.status(403).json({ error: 'Only administrators can change account passwords.' });
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const row = await queryOne('SELECT password_hash FROM accounts WHERE id = $1', [req.account.id]);
    if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const newHash = bcrypt.hashSync(newPassword, 10);
    await query('UPDATE accounts SET password_hash = $1, updated_at = NOW() WHERE id = $2', [newHash, req.account.id]);
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/plan', requireAuth, async (req, res, next) => {
  try {
    if (req.account.role === 'client') {
      return res.status(403).json({ error: 'Only administrators can change subscription plans.' });
    }
    const plan = String(req.body?.plan || '').toLowerCase();
    const billingCycle = String(req.body?.billingCycle || 'yearly').toLowerCase() === 'monthly' ? 'monthly' : 'yearly';
    if (!Object.prototype.hasOwnProperty.call(CONFIG.PLAN_LIMITS, plan)) {
      return res.status(400).json({ error: 'Invalid plan selected.' });
    }
    const updated = await queryOne(
      `UPDATE accounts SET plan = $1, billing_cycle = $2, updated_at = NOW() WHERE id = $3
       RETURNING id, email, username, full_name, avatar_url, role, plan, billing_cycle, owner_id, totp_enabled, created_at`,
      [plan, billingCycle, req.account.id]
    );
    return res.json({
      account: publicAccount(updated),
      planLimits: CONFIG.PLAN_LIMITS[plan],
      message: `Switched to ${CONFIG.PLAN_LIMITS[plan].name} (${billingCycle}) plan.`
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  return res.json({ ok: true });
});

export default router;
