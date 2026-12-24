import jwt from 'jsonwebtoken';
import { CONFIG, getJwtSecret } from './config.js';
import { queryOne } from './db.js';

export function buildAppPermissions(role, teamMember = null) {
  const isOwner = role === 'owner';
  const isManager = role === 'manager';
  const isReseller = role === 'reseller';
  return {
    role,
    canViewSecrets: isOwner,
    canManageApps: isOwner,
    canManageTeam: isOwner,
    canManageWebhooks: isOwner,
    canManageSubscriptions: isOwner,
    canClearLogs: isOwner,
    canManageBilling: isOwner,
    canManageUsers: isOwner || isManager,
    canResetUserHwid: isOwner || isManager || isReseller,
    canManageSessions: isOwner || isManager,
    canManageTokens: isOwner || isManager,
    canManageToolkit: isOwner || isManager,
    canViewLogs: isOwner || isManager,
    canUseSandbox: isOwner || isManager,
    canGenerateLicenses: isOwner || isManager || isReseller,
    canExtendLicenses: isOwner || isManager,
    canDeleteLicenses: isOwner || isManager,
    onlyOwnLicenses: isReseller,
    onlyOwnUsers: isReseller,
    key_quota: teamMember ? Number(teamMember.key_quota) : null,
    keys_used: teamMember ? Number(teamMember.keys_used) : null,
    member_status: teamMember ? teamMember.status : 'active'
  };
}

export function sanitizeAppForRole(app, role, teamMember = null) {
  const permissions = buildAppPermissions(role, teamMember);
  const base = {
    ...app,
    access_role: role,
    permissions
  };
  if (role !== 'owner') {
    base.secret = null;
    base.seller_key = null;
    base.discord_webhook_url = '';
    base.telegram_bot_token = '';
    base.telegram_chat_id = '';
  }
  return base;
}

export function signAccountToken(account) {
  return jwt.sign(
    { sub: account.id, email: account.email, role: account.role },
    getJwtSecret(),
    { expiresIn: CONFIG.JWT_EXPIRES_IN }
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
    const account = await queryOne(
      `SELECT a.id, a.email, a.username, a.role, a.plan, a.billing_cycle, a.owner_id,
              a.parent_account_id, a.created_at,
              COALESCE(p.owner_id, a.owner_id) AS workspace_owner_id,
              COALESCE(p.plan, a.plan) AS workspace_plan
       FROM accounts a
       LEFT JOIN accounts p ON p.id = a.parent_account_id
       WHERE a.id = $1`,
      [payload.sub]
    );
    if (!account) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    account.is_team_member = Boolean(account.parent_account_id);
    req.account = account;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireOwnerAccount(req, res, next) {
  if (req.account?.role !== 'owner' || req.account?.parent_account_id) {
    return res.status(403).json({ error: 'Only workspace owners can perform this action.' });
  }
  return next();
}

export async function requireAppAccess(req, res, next) {
  const appId = Number(req.params.appId || req.body?.appId || req.query?.appId);
  if (!Number.isInteger(appId) || appId <= 0) {
    return res.status(400).json({ error: 'Valid application ID is required' });
  }
  try {
    // 1. Check direct ownership
    if (req.account.role === 'owner' && !req.account.parent_account_id) {
      const owned = await queryOne(
        'SELECT * FROM applications WHERE id = $1 AND account_id = $2',
        [appId, req.account.id]
      );
      if (!owned) {
        return res.status(404).json({ error: 'Application not found' });
      }
      req.appRecord = owned;
      req.accessRole = 'owner';
      req.teamMember = null;
      req.appPermissions = buildAppPermissions('owner', null);
      return next();
    }

    // 2. Otherwise require an active team_members assignment for this account + app
    const membership = await queryOne(
      `SELECT tm.*, a.account_id AS app_owner_account_id
       FROM team_members tm
       JOIN applications a ON a.id = tm.app_id
       WHERE tm.app_id = $1 AND tm.member_account_id = $2`,
      [appId, req.account.id]
    );
    if (!membership) {
      return res.status(404).json({ error: 'Application not found or not assigned to your account.' });
    }
    if (membership.status !== 'active') {
      return res.status(403).json({ error: 'Your access to this application is suspended.' });
    }
    // Safety guard: ensure member belongs to the same owning workspace
    if (req.account.parent_account_id && membership.app_owner_account_id !== req.account.parent_account_id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const app = await queryOne('SELECT * FROM applications WHERE id = $1', [appId]);
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    req.appRecord = app;
    req.accessRole = membership.role;
    req.teamMember = membership;
    req.appPermissions = buildAppPermissions(membership.role, membership);
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAppRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.accessRole)) {
      return res.status(403).json({
        error: `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}.`
      });
    }
    return next();
  };
}

// Backwards-compatible alias for owner-only routes
export const requireOwnedApp = [requireAppAccess, requireAppRole('owner')];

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