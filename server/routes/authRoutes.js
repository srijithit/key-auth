import express from 'express';
import bcrypt from 'bcryptjs';
import { query, queryAll, queryOne } from '../db.js';
import { CONFIG } from '../config.js';
import { randomOwnerId, randomSecret, randomToken } from '../cryptoUtils.js';
import { createRateLimiter, requireAuth, requireOwnerAccount, signAccountToken } from '../auth.js';

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 25, message: 'Too many authentication attempts. Please wait a minute.' });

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

    const account = await queryOne(
      `INSERT INTO accounts (email, username, password_hash, role, plan, billing_cycle, owner_id, parent_account_id)
       VALUES ($1, $2, $3, 'owner', 'tester', 'yearly', $4, NULL)
       RETURNING id, email, username, role, plan, billing_cycle, owner_id, parent_account_id, created_at`,
      [email, username, passwordHash, ownerId]
    );
    account.workspace_owner_id = account.owner_id;
    account.workspace_plan = account.plan;
    account.is_team_member = false;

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

    const token = signAccountToken(account);
    return res.status(201).json({
      token,
      account,
      planLimits: CONFIG.PLAN_LIMITS[account.plan]
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const record = await queryOne(
      `SELECT a.*, COALESCE(p.owner_id, a.owner_id) AS workspace_owner_id,
              COALESCE(p.plan, a.plan) AS workspace_plan
       FROM accounts a
       LEFT JOIN accounts p ON p.id = a.parent_account_id
       WHERE LOWER(a.email) = $1`,
      [email]
    );
    if (!record || !bcrypt.compareSync(password, record.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Check suspended status for team members
    if (record.parent_account_id) {
      const memberships = await queryAll(
        'SELECT status FROM team_members WHERE member_account_id = $1',
        [record.id]
      );
      if (memberships.length > 0 && !memberships.some((m) => m.status === 'active')) {
        return res.status(403).json({
          error: 'Your team account is suspended on all assigned applications. Contact the workspace owner.'
        });
      }
      if (memberships.length === 0) {
        return res.status(403).json({
          error: 'No applications are currently assigned to your team account.'
        });
      }
    }

    const account = {
      id: record.id,
      email: record.email,
      username: record.username,
      role: record.role,
      plan: record.plan,
      billing_cycle: record.billing_cycle,
      owner_id: record.owner_id,
      parent_account_id: record.parent_account_id,
      workspace_owner_id: record.workspace_owner_id,
      workspace_plan: record.workspace_plan,
      is_team_member: Boolean(record.parent_account_id),
      created_at: record.created_at
    };
    const token = signAccountToken(account);
    return res.json({
      token,
      account,
      planLimits: CONFIG.PLAN_LIMITS[account.workspace_plan] || CONFIG.PLAN_LIMITS.tester
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    account: req.account,
    planLimits: CONFIG.PLAN_LIMITS[req.account.workspace_plan || req.account.plan] || CONFIG.PLAN_LIMITS.tester,
    plans: req.account.is_team_member ? null : CONFIG.PLAN_LIMITS
  });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim();
    if (!username || username.length < 3 || username.length > 32) {
      return res.status(400).json({ error: 'Username must be between 3 and 32 characters.' });
    }
    const updated = await queryOne(
      `UPDATE accounts SET username = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, email, username, role, plan, billing_cycle, owner_id, parent_account_id, created_at`,
      [username, req.account.id]
    );
    updated.workspace_owner_id = req.account.workspace_owner_id;
    updated.workspace_plan = req.account.workspace_plan;
    updated.is_team_member = req.account.is_team_member;
    return res.json({ account: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/password', requireAuth, async (req, res, next) => {
  try {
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

router.patch('/plan', requireAuth, requireOwnerAccount, async (req, res, next) => {
  try {
    const plan = String(req.body?.plan || '').toLowerCase();
    const billingCycle = String(req.body?.billingCycle || 'yearly').toLowerCase() === 'monthly' ? 'monthly' : 'yearly';
    if (!Object.prototype.hasOwnProperty.call(CONFIG.PLAN_LIMITS, plan)) {
      return res.status(400).json({ error: 'Invalid plan selected.' });
    }
    const updated = await queryOne(
      `UPDATE accounts SET plan = $1, billing_cycle = $2, updated_at = NOW() WHERE id = $3
       RETURNING id, email, username, role, plan, billing_cycle, owner_id, parent_account_id, created_at`,
      [plan, billingCycle, req.account.id]
    );
    updated.workspace_owner_id = updated.owner_id;
    updated.workspace_plan = updated.plan;
    updated.is_team_member = false;
    return res.json({
      account: updated,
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
