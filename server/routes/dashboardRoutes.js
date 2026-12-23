import express from 'express';
import { Readable } from 'node:stream';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { del as blobDel, get as blobGet, put as blobPut } from '@vercel/blob';
import { logEvent, query, queryAll, queryOne } from '../db.js';
import { CONFIG } from '../config.js';
import {
  generateAccessToken,
  generateMaskedKey,
  randomSecret,
  randomToken,
  safeCsvCell
} from '../cryptoUtils.js';
import { requireAuth, requireOwnedApp } from '../auth.js';
import { dispatchWebhooks } from '../webhooks.js';

const router = express.Router();
router.use(requireAuth);

// Memory storage feeds directly into Vercel Blob (no ephemeral disk writes)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: CONFIG.MAX_UPLOAD_BYTES }
});

// ================= APPLICATIONS =================
router.get('/apps', async (req, res, next) => {
  try {
    const apps = await queryAll(
      `SELECT a.*,
        (SELECT COUNT(*)::int FROM app_users u WHERE u.app_id = a.id) AS user_count,
        (SELECT COUNT(*)::int FROM licenses l WHERE l.app_id = a.id) AS license_count,
        (SELECT COUNT(*)::int FROM sessions s WHERE s.app_id = a.id AND s.validated = 1 AND s.expires_at > NOW()) AS session_count
       FROM applications a
       WHERE a.account_id = $1
       ORDER BY a.id ASC`,
      [req.account.id]
    );
    res.json({ apps });
  } catch (err) { next(err); }
});

router.post('/apps', async (req, res, next) => {
  try {
    const limits = CONFIG.PLAN_LIMITS[req.account.plan] || CONFIG.PLAN_LIMITS.tester;
    const countRow = await queryOne('SELECT COUNT(*)::int AS c FROM applications WHERE account_id = $1', [req.account.id]);
    if ((countRow?.c || 0) >= limits.maxApps) {
      return res.status(403).json({ error: `Your ${limits.name} plan allows up to ${limits.maxApps} applications.` });
    }

    const name = String(req.body?.name || '').trim();
    const version = String(req.body?.version || '1.0').trim().slice(0, 20);
    if (!name || name.length < 2 || name.length > 64) {
      return res.status(400).json({ error: 'Application name must be between 2 and 64 characters.' });
    }
    const dup = await queryOne('SELECT id FROM applications WHERE owner_id = $1 AND name = $2', [req.account.owner_id, name]);
    if (dup) return res.status(409).json({ error: 'You already have an application with that name.' });

    const app = await queryOne(
      `INSERT INTO applications (account_id, name, owner_id, secret, seller_key, version, hwid_lock)
       VALUES ($1, $2, $3, $4, $5, $6, 1) RETURNING *`,
      [req.account.id, name, req.account.owner_id, randomSecret(), `ac_sell_${randomToken(18)}`, version]
    );
    await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, 1, $3)', [app.id, 'default', 'Default access tier']);
    await query('INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, 3)', [app.id, 'general']);
    await logEvent(app.id, { event: 'app.created', level: 'info', username: req.account.username, message: `Application "${name}" created` });
    return res.status(201).json({ app });
  } catch (err) { return next(err); }
});

router.patch('/apps/:appId', requireOwnedApp, async (req, res, next) => {
  try {
    const b = req.body || {};
    const cur = req.appRecord;
    const name = b.name !== undefined ? String(b.name).trim() : cur.name;
    const version = b.version !== undefined ? String(b.version).trim().slice(0, 20) : cur.version;
    if (!name || name.length < 2 || name.length > 64) {
      return res.status(400).json({ error: 'Invalid application name.' });
    }
    const app = await queryOne(
      `UPDATE applications
       SET name = $1, version = $2, paused = $3, hwid_lock = $4, hash_check = $5, expected_hash = $6,
           force_2fa = $7, token_required = $8, vpn_block = $9, download_url = $10,
           discord_webhook_url = $11, telegram_bot_token = $12, telegram_chat_id = $13, updated_at = NOW()
       WHERE id = $14 RETURNING *`,
      [
        name,
        version,
        b.paused !== undefined ? (b.paused ? 1 : 0) : cur.paused,
        b.hwid_lock !== undefined ? (b.hwid_lock ? 1 : 0) : cur.hwid_lock,
        b.hash_check !== undefined ? (b.hash_check ? 1 : 0) : cur.hash_check,
        b.expected_hash !== undefined ? String(b.expected_hash).trim() : cur.expected_hash,
        b.force_2fa !== undefined ? (b.force_2fa ? 1 : 0) : cur.force_2fa,
        b.token_required !== undefined ? (b.token_required ? 1 : 0) : cur.token_required,
        b.vpn_block !== undefined ? (b.vpn_block ? 1 : 0) : cur.vpn_block,
        b.download_url !== undefined ? String(b.download_url).trim() : cur.download_url,
        b.discord_webhook_url !== undefined ? String(b.discord_webhook_url).trim() : cur.discord_webhook_url,
        b.telegram_bot_token !== undefined ? String(b.telegram_bot_token).trim() : cur.telegram_bot_token,
        b.telegram_chat_id !== undefined ? String(b.telegram_chat_id).trim() : cur.telegram_chat_id,
        cur.id
      ]
    );
    return res.json({ app });
  } catch (err) { return next(err); }
});

router.post('/apps/:appId/rotate-secret', requireOwnedApp, async (req, res, next) => {
  try {
    const newSecret = randomSecret();
    await query('UPDATE applications SET secret = $1, updated_at = NOW() WHERE id = $2', [newSecret, req.appRecord.id]);
    await logEvent(req.appRecord.id, { event: 'app.secret_rotated', level: 'security', username: req.account.username, message: 'Application secret rotated' });
    res.json({ secret: newSecret });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/rotate-seller-key', requireOwnedApp, async (req, res, next) => {
  try {
    const newKey = `ac_sell_${randomToken(18)}`;
    await query('UPDATE applications SET seller_key = $1, updated_at = NOW() WHERE id = $2', [newKey, req.appRecord.id]);
    await logEvent(req.appRecord.id, { event: 'app.seller_key_rotated', level: 'security', username: req.account.username, message: 'Seller API key rotated' });
    res.json({ seller_key: newKey });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId', requireOwnedApp, async (req, res, next) => {
  try {
    // Clean up any private blobs associated with this app before cascading delete
    const files = await queryAll("SELECT storage_name FROM files WHERE app_id = $1 AND storage_name <> ''", [req.appRecord.id]);
    for (const f of files) {
      blobDel(f.storage_name).catch(() => {});
    }
    await query('DELETE FROM applications WHERE id = $1', [req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= OVERVIEW =================
router.get('/apps/:appId/overview', requireOwnedApp, async (req, res, next) => {
  try {
    const appId = req.appRecord.id;
    const [
      totalUsers,
      bannedUsers,
      totalLicenses,
      unusedLicenses,
      activeSessionsCount,
      requests24h,
      webhooksCount,
      filesCount,
      recentLogs,
      activeSessions,
      rawDaily
    ] = await Promise.all([
      queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1', [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1 AND banned = 1', [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1', [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1 AND status = 'unused'", [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM sessions WHERE app_id = $1 AND validated = 1 AND expires_at > NOW()', [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM api_requests WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '1 day'", [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM webhooks WHERE app_id = $1 AND active = 1', [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM files WHERE app_id = $1', [appId]),
      queryAll('SELECT id, event, level, username, ip, message, created_at FROM logs WHERE app_id = $1 ORDER BY id DESC LIMIT 8', [appId]),
      queryAll('SELECT id, session_id, username, ip, hwid, client_version, last_seen, expires_at FROM sessions WHERE app_id = $1 AND validated = 1 AND expires_at > NOW() ORDER BY id DESC LIMIT 6', [appId]),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total,
                SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END)::int AS ok
         FROM api_requests
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '7 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      )
    ]);

    const dailyRequests = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
      const hit = rawDaily.find((r) => r.day === d);
      dailyRequests.push({
        day: d.slice(5),
        total: hit ? Number(hit.total) : 0,
        ok: hit ? Number(hit.ok) : 0
      });
    }

    res.json({
      app: req.appRecord,
      stats: {
        totalUsers: totalUsers?.c || 0,
        bannedUsers: bannedUsers?.c || 0,
        totalLicenses: totalLicenses?.c || 0,
        unusedLicenses: unusedLicenses?.c || 0,
        activeSessions: activeSessionsCount?.c || 0,
        requests24h: requests24h?.c || 0,
        webhooksCount: webhooksCount?.c || 0,
        filesCount: filesCount?.c || 0
      },
      recentLogs,
      activeSessions,
      dailyRequests
    });
  } catch (err) { next(err); }
});

// ================= LICENSES =================
router.get('/apps/:appId/licenses', requireOwnedApp, async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    let rows = await queryAll('SELECT * FROM licenses WHERE app_id = $1 ORDER BY id DESC LIMIT 500', [req.appRecord.id]);
    if (status && status !== 'all') rows = rows.filter((r) => r.status === status);
    if (q) rows = rows.filter((r) => r.key_value.toLowerCase().includes(q) || (r.note || '').toLowerCase().includes(q) || (r.used_by || '').toLowerCase().includes(q));
    res.json({ licenses: rows });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/licenses', requireOwnedApp, async (req, res, next) => {
  try {
    const amount = Math.min(Math.max(Number(req.body?.amount || 1), 1), 100);
    const mask = String(req.body?.mask || 'ADAM-****-****-****').trim();
    const subscription = String(req.body?.subscription || 'default').trim();
    const level = Math.max(Number(req.body?.level || 1), 1);
    const durationDays = Math.max(Number(req.body?.durationDays ?? 30), 0);
    const note = String(req.body?.note || '').slice(0, 140);

    const limits = CONFIG.PLAN_LIMITS[req.account.plan] || CONFIG.PLAN_LIMITS.tester;
    const totalRow = await queryOne('SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1', [req.appRecord.id]);
    if ((totalRow?.c || 0) + amount > limits.maxLicenses) {
      return res.status(403).json({ error: `Your ${limits.name} plan allows up to ${limits.maxLicenses} licenses per app.` });
    }

    const created = [];
    for (let i = 0; i < amount; i++) {
      let keyVal = generateMaskedKey(mask);
      let tries = 0;
      while ((await queryOne('SELECT id FROM licenses WHERE app_id = $1 AND key_value = $2', [req.appRecord.id, keyVal])) && tries < 5) {
        keyVal = generateMaskedKey(mask);
        tries++;
      }
      const row = await queryOne(
        `INSERT INTO licenses (app_id, key_value, subscription, level, duration_seconds, status, note, created_by)
         VALUES ($1, $2, $3, $4, $5, 'unused', $6, $7) RETURNING *`,
        [req.appRecord.id, keyVal, subscription, level, Math.round(durationDays * 86400), note, req.account.username]
      );
      created.push(row);
    }

    await logEvent(req.appRecord.id, {
      event: 'license.generated',
      level: 'info',
      username: req.account.username,
      message: `Generated ${created.length} key(s) for tier "${subscription}"`
    });
    res.status(201).json({ licenses: created });
  } catch (err) { next(err); }
});

router.patch('/apps/:appId/licenses/:licenseId', requireOwnedApp, async (req, res, next) => {
  try {
    const id = Number(req.params.licenseId);
    const lic = await queryOne('SELECT * FROM licenses WHERE id = $1 AND app_id = $2', [id, req.appRecord.id]);
    if (!lic) return res.status(404).json({ error: 'License not found' });

    const action = String(req.body?.action || '').trim();
    if (action === 'ban') {
      await query("UPDATE licenses SET status = 'banned' WHERE id = $1", [id]);
    } else if (action === 'unban') {
      await query('UPDATE licenses SET status = $1 WHERE id = $2', [lic.used_by ? 'used' : 'unused', id]);
    } else if (action === 'extend') {
      const days = Math.max(Number(req.body?.days || 30), 1);
      if (lic.status === 'unused') {
        await query('UPDATE licenses SET duration_seconds = duration_seconds + $1 WHERE id = $2', [days * 86400, id]);
      } else {
        const base = lic.expires_at ? Math.max(new Date(lic.expires_at).getTime(), Date.now()) : Date.now();
        const nextIso = new Date(base + days * 86400 * 1000).toISOString();
        await query("UPDATE licenses SET expires_at = $1, status = 'used' WHERE id = $2", [nextIso, id]);
      }
    }
    res.json({ license: await queryOne('SELECT * FROM licenses WHERE id = $1', [id]) });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/licenses/:licenseId', requireOwnedApp, async (req, res, next) => {
  try {
    const info = await query('DELETE FROM licenses WHERE id = $1 AND app_id = $2', [Number(req.params.licenseId), req.appRecord.id]);
    if (info.rowCount === 0) return res.status(404).json({ error: 'License not found' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/apps/:appId/licenses-export', requireOwnedApp, async (req, res, next) => {
  try {
    const rows = await queryAll(
      'SELECT key_value, subscription, level, duration_seconds, status, used_by, expires_at, note, created_at FROM licenses WHERE app_id = $1 ORDER BY id DESC',
      [req.appRecord.id]
    );
    const header = ['key_value', 'subscription', 'level', 'duration_days', 'status', 'used_by', 'expires_at', 'note', 'created_at'].join(',');
    const lines = rows.map((r) =>
      [r.key_value, r.subscription, r.level, Math.round(r.duration_seconds / 86400), r.status, r.used_by || '', r.expires_at || '', r.note || '', r.created_at]
        .map(safeCsvCell)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="licenses-app-${req.appRecord.id}.csv"`);
    res.send([header, ...lines].join('\n'));
  } catch (err) { next(err); }
});

// ================= USERS =================
router.get('/apps/:appId/users', requireOwnedApp, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    let users = await queryAll(
      'SELECT id, app_id, username, email, hwid, ip, subscription, level, expires_at, banned, ban_reason, two_fa_enabled, last_login, created_at FROM app_users WHERE app_id = $1 ORDER BY id DESC',
      [req.appRecord.id]
    );
    if (q) {
      users = users.filter((u) => u.username.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || (u.hwid || '').toLowerCase().includes(q));
    }
    res.json({ users });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/users', requireOwnedApp, async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '');
    const subscription = String(req.body?.subscription || 'default').trim();
    const level = Math.max(Number(req.body?.level || 1), 1);
    const durationDays = Number(req.body?.durationDays ?? 30);

    if (!username || username.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const limits = CONFIG.PLAN_LIMITS[req.account.plan] || CONFIG.PLAN_LIMITS.tester;
    const countRow = await queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1', [req.appRecord.id]);
    if ((countRow?.c || 0) >= limits.maxUsers) {
      return res.status(403).json({ error: `Your ${limits.name} plan allows up to ${limits.maxUsers} users per app.` });
    }
    if (await queryOne('SELECT id FROM app_users WHERE app_id = $1 AND username = $2', [req.appRecord.id, username])) {
      return res.status(409).json({ error: 'Username already exists in this application.' });
    }

    const expiresAt = durationDays > 0 ? new Date(Date.now() + durationDays * 86400 * 1000).toISOString() : null;
    const hash = bcrypt.hashSync(password, 10);
    const user = await queryOne(
      `INSERT INTO app_users (app_id, username, email, password_hash, subscription, level, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, app_id, username, email, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login, created_at`,
      [req.appRecord.id, username, email, hash, subscription, level, expiresAt]
    );
    await logEvent(req.appRecord.id, { event: 'user.created', level: 'info', username, message: `Created user via dashboard (${subscription})` });
    res.status(201).json({ user });
  } catch (err) { next(err); }
});

router.patch('/apps/:appId/users/:userId', requireOwnedApp, async (req, res, next) => {
  try {
    const id = Number(req.params.userId);
    const user = await queryOne('SELECT * FROM app_users WHERE id = $1 AND app_id = $2', [id, req.appRecord.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const action = String(req.body?.action || '').trim();
    if (action === 'reset_hwid') {
      await query("UPDATE app_users SET hwid = '' WHERE id = $1", [id]);
      await logEvent(req.appRecord.id, { event: 'user.hwid_reset', level: 'info', username: user.username, message: 'Hardware ID reset' });
    } else if (action === 'ban') {
      const reason = String(req.body?.reason || 'Banned by owner').slice(0, 200);
      await query('UPDATE app_users SET banned = 1, ban_reason = $1 WHERE id = $2', [reason, id]);
      await query('DELETE FROM sessions WHERE user_id = $1', [id]);
      await logEvent(req.appRecord.id, { event: 'security.ban', level: 'security', username: user.username, message: reason });
      dispatchWebhooks(req.appRecord.id, 'ban', { username: user.username, reason }).catch(() => {});
    } else if (action === 'unban') {
      await query("UPDATE app_users SET banned = 0, ban_reason = '' WHERE id = $1", [id]);
      await logEvent(req.appRecord.id, { event: 'user.unbanned', level: 'info', username: user.username, message: 'User ban lifted' });
    } else if (action === 'extend') {
      const days = Math.max(Number(req.body?.days || 30), 1);
      const base = user.expires_at ? Math.max(new Date(user.expires_at).getTime(), Date.now()) : Date.now();
      await query('UPDATE app_users SET expires_at = $1 WHERE id = $2', [new Date(base + days * 86400 * 1000).toISOString(), id]);
    } else if (action === 'subscription') {
      const sub = String(req.body?.subscription || user.subscription).trim();
      const level = Math.max(Number(req.body?.level || user.level), 1);
      await query('UPDATE app_users SET subscription = $1, level = $2 WHERE id = $3', [sub, level, id]);
    }

    const updated = await queryOne(
      'SELECT id, app_id, username, email, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login, created_at FROM app_users WHERE id = $1',
      [id]
    );
    res.json({ user: updated });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/users/:userId', requireOwnedApp, async (req, res, next) => {
  try {
    const info = await query('DELETE FROM app_users WHERE id = $1 AND app_id = $2', [Number(req.params.userId), req.appRecord.id]);
    if (info.rowCount === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= SUBSCRIPTIONS =================
router.get('/apps/:appId/subscriptions', requireOwnedApp, async (req, res, next) => {
  try {
    const subscriptions = await queryAll('SELECT * FROM subscriptions WHERE app_id = $1 ORDER BY level ASC, id ASC', [req.appRecord.id]);
    res.json({ subscriptions });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/subscriptions', requireOwnedApp, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const level = Math.max(Number(req.body?.level || 1), 1);
    const description = String(req.body?.description || '').trim().slice(0, 180);
    if (!name) return res.status(400).json({ error: 'Subscription name is required.' });
    const sub = await queryOne(
      'INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, $3, $4) RETURNING *',
      [req.appRecord.id, name, level, description]
    );
    return res.status(201).json({ subscription: sub });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Subscription name already exists.' });
    return next(err);
  }
});

router.delete('/apps/:appId/subscriptions/:subId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM subscriptions WHERE id = $1 AND app_id = $2', [Number(req.params.subId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= SESSIONS =================
router.get('/apps/:appId/sessions', requireOwnedApp, async (req, res, next) => {
  try {
    const sessions = await queryAll(
      'SELECT * FROM sessions WHERE app_id = $1 AND expires_at > NOW() ORDER BY id DESC LIMIT 200',
      [req.appRecord.id]
    );
    res.json({ sessions });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/sessions/:sessionDbId', requireOwnedApp, async (req, res, next) => {
  try {
    const id = Number(req.params.sessionDbId);
    const s = await queryOne('SELECT * FROM sessions WHERE id = $1 AND app_id = $2', [id, req.appRecord.id]);
    if (!s) return res.status(404).json({ error: 'Session not found' });
    await query('DELETE FROM sessions WHERE id = $1', [id]);
    await logEvent(req.appRecord.id, { event: 'session.revoked', level: 'warn', username: s.username || 'client', ip: s.ip, message: `Revoked session ${s.session_id.slice(0, 12)}…` });
    dispatchWebhooks(req.appRecord.id, 'session_revoke', { username: s.username, ip: s.ip, session_id: s.session_id }).catch(() => {});
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/sessions', requireOwnedApp, async (req, res, next) => {
  try {
    const info = await query('DELETE FROM sessions WHERE app_id = $1', [req.appRecord.id]);
    await logEvent(req.appRecord.id, { event: 'session.kill_all', level: 'warn', username: req.account.username, message: `Terminated ${info.rowCount} active session(s)` });
    res.json({ ok: true, deleted: info.rowCount });
  } catch (err) { next(err); }
});

// ================= TOKENS =================
router.get('/apps/:appId/tokens', requireOwnedApp, async (req, res, next) => {
  try {
    const tokens = await queryAll('SELECT * FROM tokens WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ tokens });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/tokens', requireOwnedApp, async (req, res, next) => {
  try {
    const label = String(req.body?.label || 'Client Access Token').trim().slice(0, 80);
    const username = String(req.body?.username || '').trim();
    let userId = null;
    if (username) {
      const u = await queryOne('SELECT id FROM app_users WHERE app_id = $1 AND username = $2', [req.appRecord.id, username]);
      if (u) userId = u.id;
    }
    const tokenValue = generateAccessToken();
    const token = await queryOne(
      'INSERT INTO tokens (app_id, user_id, username, token_value, label) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.appRecord.id, userId, username, tokenValue, label]
    );
    res.status(201).json({ token });
  } catch (err) { next(err); }
});

router.patch('/apps/:appId/tokens/:tokenId', requireOwnedApp, async (req, res, next) => {
  try {
    const id = Number(req.params.tokenId);
    const revoked = req.body?.revoked ? 1 : 0;
    const token = await queryOne('UPDATE tokens SET revoked = $1 WHERE id = $2 AND app_id = $3 RETURNING *', [revoked, id, req.appRecord.id]);
    res.json({ token });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/tokens/:tokenId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM tokens WHERE id = $1 AND app_id = $2', [Number(req.params.tokenId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= VARIABLES =================
router.get('/apps/:appId/variables', requireOwnedApp, async (req, res, next) => {
  try {
    const [globalVars, userVars] = await Promise.all([
      queryAll('SELECT * FROM global_vars WHERE app_id = $1 ORDER BY var_key ASC', [req.appRecord.id]),
      queryAll('SELECT * FROM user_vars WHERE app_id = $1 ORDER BY updated_at DESC LIMIT 200', [req.appRecord.id])
    ]);
    res.json({ globalVars, userVars });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/variables', requireOwnedApp, async (req, res, next) => {
  try {
    const varKey = String(req.body?.var_key || '').trim().slice(0, 80);
    const varValue = String(req.body?.var_value ?? '').slice(0, 4000);
    const authenticated = req.body?.authenticated ? 1 : 0;
    if (!varKey) return res.status(400).json({ error: 'Variable key is required.' });
    const variable = await queryOne(
      `INSERT INTO global_vars (app_id, var_key, var_value, authenticated, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (app_id, var_key) DO UPDATE SET var_value = EXCLUDED.var_value, authenticated = EXCLUDED.authenticated, updated_at = NOW()
       RETURNING *`,
      [req.appRecord.id, varKey, varValue, authenticated]
    );
    res.status(201).json({ variable });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/variables/:varId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM global_vars WHERE id = $1 AND app_id = $2', [Number(req.params.varId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/user-variables', requireOwnedApp, async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim();
    const varKey = String(req.body?.var_key || '').trim().slice(0, 80);
    const varValue = String(req.body?.var_value ?? '').slice(0, 2000);
    const user = await queryOne('SELECT id, username FROM app_users WHERE app_id = $1 AND username = $2', [req.appRecord.id, username]);
    if (!user) return res.status(404).json({ error: 'User not found in this application.' });
    if (!varKey) return res.status(400).json({ error: 'Variable key is required.' });
    await query(
      `INSERT INTO user_vars (app_id, user_id, username, var_key, var_value, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (app_id, user_id, var_key) DO UPDATE SET var_value = EXCLUDED.var_value, updated_at = NOW()`,
      [req.appRecord.id, user.id, user.username, varKey, varValue]
    );
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/user-variables/:varId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM user_vars WHERE id = $1 AND app_id = $2', [Number(req.params.varId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= FILES (Vercel Blob Private Storage) =================
router.get('/apps/:appId/files', requireOwnedApp, async (req, res, next) => {
  try {
    const files = await queryAll('SELECT * FROM files WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ files });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/files', requireOwnedApp, upload.single('file'), async (req, res, next) => {
  try {
    const fileId = `FILE-${randomToken(4).toUpperCase()}`;
    const authenticated = req.body?.authenticated === 'false' || req.body?.authenticated === false ? 0 : 1;

    if (req.file) {
      const safeName = path.basename(req.file.originalname || 'file.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
      const pathname = `apps/${req.appRecord.id}/${fileId}-${safeName}`;
      const blob = await blobPut(pathname, req.file.buffer, {
        access: 'private',
        contentType: req.file.mimetype || 'application/octet-stream',
        addRandomSuffix: true
      });
      const file = await queryOne(
        `INSERT INTO files (file_id, app_id, name, storage_name, mime_type, size_bytes, authenticated)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [fileId, req.appRecord.id, safeName, blob.pathname, req.file.mimetype || 'application/octet-stream', req.file.size, authenticated]
      );
      return res.status(201).json({ file });
    }

    const name = String(req.body?.name || '').trim();
    const externalUrl = String(req.body?.external_url || '').trim();
    if (!name || !externalUrl || !/^https?:\/\//i.test(externalUrl)) {
      return res.status(400).json({ error: 'Upload a file or provide a valid name and https:// URL.' });
    }
    const file = await queryOne(
      `INSERT INTO files (file_id, app_id, name, external_url, mime_type, size_bytes, authenticated)
       VALUES ($1, $2, $3, $4, 'application/octet-stream', 0, $5) RETURNING *`,
      [fileId, req.appRecord.id, name, externalUrl, authenticated]
    );
    return res.status(201).json({ file });
  } catch (err) { return next(err); }
});

router.get('/apps/:appId/files/:id/download', requireOwnedApp, async (req, res, next) => {
  try {
    const f = await queryOne('SELECT * FROM files WHERE id = $1 AND app_id = $2', [Number(req.params.id), req.appRecord.id]);
    if (!f) return res.status(404).json({ error: 'File not found' });
    if (f.storage_name) {
      const result = await blobGet(f.storage_name, { access: 'private' });
      if (!result || result.statusCode !== 200 || !result.stream) {
        return res.status(404).json({ error: 'File not found in Vercel Blob' });
      }
      res.setHeader('Content-Type', f.mime_type || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${f.name.replace(/"/g, '')}"`);
      return Readable.fromWeb(result.stream).pipe(res);
    }
    return res.redirect(f.external_url);
  } catch (err) { return next(err); }
});

router.delete('/apps/:appId/files/:id', requireOwnedApp, async (req, res, next) => {
  try {
    const f = await queryOne('SELECT * FROM files WHERE id = $1 AND app_id = $2', [Number(req.params.id), req.appRecord.id]);
    if (!f) return res.status(404).json({ error: 'File not found' });
    if (f.storage_name) {
      await blobDel(f.storage_name).catch(() => {});
    }
    await query('DELETE FROM files WHERE id = $1', [f.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= WEBHOOKS =================
router.get('/apps/:appId/webhooks', requireOwnedApp, async (req, res, next) => {
  try {
    const [hooksRaw, deliveries] = await Promise.all([
      queryAll('SELECT * FROM webhooks WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]),
      queryAll(
        'SELECT d.*, w.name AS webhook_name FROM webhook_deliveries d JOIN webhooks w ON w.id = d.webhook_id WHERE d.app_id = $1 ORDER BY d.id DESC LIMIT 20',
        [req.appRecord.id]
      )
    ]);
    const webhooks = hooksRaw.map((w) => ({ ...w, events: JSON.parse(w.events || '[]') }));
    res.json({ webhooks, deliveries });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/webhooks', requireOwnedApp, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const url = String(req.body?.url || '').trim();
    const events = Array.isArray(req.body?.events) ? req.body.events : ['login', 'register', 'license_redeem', 'ban'];
    const secret = String(req.body?.secret || `whsec_${randomToken(12)}`).trim();
    if (!name || !/^https?:\/\//i.test(url)) {
      return res.status(400).json({ error: 'Webhook name and valid http(s) URL are required.' });
    }
    const created = await queryOne(
      'INSERT INTO webhooks (app_id, name, url, events, secret, active) VALUES ($1, $2, $3, $4, $5, 1) RETURNING *',
      [req.appRecord.id, name, url, JSON.stringify(events), secret]
    );
    res.status(201).json({ webhook: { ...created, events: JSON.parse(created.events || '[]') } });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/webhooks/:webhookId/test', requireOwnedApp, async (req, res, next) => {
  try {
    const hookId = Number(req.params.webhookId);
    const results = await dispatchWebhooks(
      req.appRecord.id,
      'test.ping',
      { message: 'Test event from ADAM CORP KEY AUTH dashboard', owner: req.account.username },
      { forceWebhookId: hookId }
    );
    if (results.length === 0) return res.status(404).json({ error: 'Webhook not found' });
    return res.json({ result: results[0] });
  } catch (err) { return next(err); }
});

router.delete('/apps/:appId/webhooks/:webhookId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM webhooks WHERE id = $1 AND app_id = $2', [Number(req.params.webhookId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= ACCESS RULES =================
router.get('/apps/:appId/rules', requireOwnedApp, async (req, res, next) => {
  try {
    const rules = await queryAll('SELECT * FROM access_rules WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ rules });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/rules', requireOwnedApp, async (req, res, next) => {
  try {
    const ruleType = req.body?.rule_type === 'whitelist' ? 'whitelist' : 'blacklist';
    const matchKind = ['ip', 'hwid', 'asn', 'country'].includes(req.body?.match_kind) ? req.body.match_kind : 'ip';
    const value = String(req.body?.value || '').trim().slice(0, 128);
    const reason = String(req.body?.reason || '').trim().slice(0, 200);
    if (!value) return res.status(400).json({ error: 'Rule value is required.' });
    const rule = await queryOne(
      'INSERT INTO access_rules (app_id, rule_type, match_kind, value, reason) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.appRecord.id, ruleType, matchKind, value, reason]
    );
    await logEvent(req.appRecord.id, { event: `rule.${ruleType}`, level: 'security', username: req.account.username, message: `Added ${matchKind} ${ruleType}: ${value}` });
    return res.status(201).json({ rule });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'That rule already exists.' });
    return next(err);
  }
});

router.delete('/apps/:appId/rules/:ruleId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM access_rules WHERE id = $1 AND app_id = $2', [Number(req.params.ruleId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= CHATROOMS =================
router.get('/apps/:appId/chat', requireOwnedApp, async (req, res, next) => {
  try {
    const channels = await queryAll('SELECT * FROM chatrooms WHERE app_id = $1 ORDER BY id ASC', [req.appRecord.id]);
    const activeChannel = String(req.query.channel || channels[0]?.name || 'general');
    const messages = await queryAll(
      'SELECT * FROM chat_messages WHERE app_id = $1 AND channel = $2 ORDER BY id ASC LIMIT 200',
      [req.appRecord.id, activeChannel]
    );
    res.json({ channels, activeChannel, messages });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/chat/channels', requireOwnedApp, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const delaySeconds = Math.max(Number(req.body?.delay_seconds || 3), 0);
    if (!name) return res.status(400).json({ error: 'Channel name is required.' });
    const channel = await queryOne(
      'INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, $3) RETURNING *',
      [req.appRecord.id, name, delaySeconds]
    );
    return res.status(201).json({ channel });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Channel already exists.' });
    return next(err);
  }
});

router.post('/apps/:appId/chat/messages', requireOwnedApp, async (req, res, next) => {
  try {
    const channel = String(req.body?.channel || 'general').trim();
    const message = String(req.body?.message || '').trim().slice(0, 500);
    if (!message) return res.status(400).json({ error: 'Message cannot be empty.' });
    const row = await queryOne(
      'INSERT INTO chat_messages (app_id, channel, author, message, is_admin) VALUES ($1, $2, $3, $4, 1) RETURNING *',
      [req.appRecord.id, channel, req.account.username, message]
    );
    res.status(201).json({ message: row });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/chat/messages/:msgId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM chat_messages WHERE id = $1 AND app_id = $2', [Number(req.params.msgId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= LOGS =================
router.get('/apps/:appId/logs', requireOwnedApp, async (req, res, next) => {
  try {
    const level = String(req.query.level || 'all');
    const q = String(req.query.q || '').trim().toLowerCase();
    let logs = await queryAll('SELECT * FROM logs WHERE app_id = $1 ORDER BY id DESC LIMIT 300', [req.appRecord.id]);
    if (level !== 'all') logs = logs.filter((l) => l.level === level);
    if (q) logs = logs.filter((l) => l.message.toLowerCase().includes(q) || l.event.toLowerCase().includes(q) || (l.username || '').toLowerCase().includes(q));
    res.json({ logs });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/logs', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM logs WHERE app_id = $1', [req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= TEAM =================
router.get('/apps/:appId/team', requireOwnedApp, async (req, res, next) => {
  try {
    const members = await queryAll('SELECT * FROM team_members WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ members });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/team', requireOwnedApp, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const displayName = String(req.body?.display_name || '').trim().slice(0, 80);
    const role = req.body?.role === 'manager' ? 'manager' : 'reseller';
    const keyQuota = Math.max(Number(req.body?.key_quota || 100), 0);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName) {
      return res.status(400).json({ error: 'Valid email and display name are required.' });
    }
    const member = await queryOne(
      'INSERT INTO team_members (app_id, email, display_name, role, key_quota, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [req.appRecord.id, email, displayName, role, keyQuota, 'invited']
    );
    return res.status(201).json({ member });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Team member with that email already exists.' });
    return next(err);
  }
});

router.delete('/apps/:appId/team/:memberId', requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM team_members WHERE id = $1 AND app_id = $2', [Number(req.params.memberId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
