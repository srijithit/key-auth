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
  randomOwnerId,
  randomSecret,
  randomToken,
  safeCsvCell
} from '../cryptoUtils.js';
import { buildOtpAuthUrl, buildTotpParams, generateBase32Secret, generateTotpCode } from '../totp.js';
import QRCode from 'qrcode';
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
    let apps;
    if (req.account.role === 'client') {
      apps = await queryAll(
        `SELECT a.*,
          (SELECT COUNT(*)::int FROM app_users u WHERE u.app_id = a.id) AS user_count,
          (SELECT COUNT(*)::int FROM licenses l WHERE l.app_id = a.id) AS license_count,
          (SELECT COUNT(*)::int FROM sessions s WHERE s.app_id = a.id AND s.validated = 1 AND s.expires_at > NOW()) AS session_count
         FROM applications a
         JOIN client_app_access c ON c.app_id = a.id
         WHERE c.account_id = $1
         ORDER BY a.id ASC`,
        [req.account.id]
      );
    } else {
      apps = await queryAll(
        `SELECT a.*,
          (SELECT COUNT(*)::int FROM app_users u WHERE u.app_id = a.id) AS user_count,
          (SELECT COUNT(*)::int FROM licenses l WHERE l.app_id = a.id) AS license_count,
          (SELECT COUNT(*)::int FROM sessions s WHERE s.app_id = a.id AND s.validated = 1 AND s.expires_at > NOW()) AS session_count
         FROM applications a
         WHERE a.account_id = $1
         ORDER BY a.id ASC`,
        [req.account.id]
      );
    }
    res.json({ apps });
  } catch (err) { next(err); }
});

router.post('/apps', requireOwnerRole, async (req, res, next) => {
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

    let appUid = `APP-${randomOwnerId(10)}`;
    while (await queryOne('SELECT id FROM applications WHERE app_uid = $1', [appUid])) {
      appUid = `APP-${randomOwnerId(10)}`;
    }

    const app = await queryOne(
      `INSERT INTO applications (account_id, app_uid, name, owner_id, secret, seller_key, version, hwid_lock)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1) RETURNING *`,
      [req.account.id, appUid, name, req.account.owner_id, randomSecret(), `ac_sell_${randomToken(18)}`, version]
    );
    await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, 1, $3)', [app.id, 'default', 'Default access tier']);
    await query('INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, 3)', [app.id, 'general']);
    await logEvent(app.id, { event: 'app.created', level: 'info', username: req.account.username, message: `Application "${name}" created` });
    return res.status(201).json({ app });
  } catch (err) { return next(err); }
});

router.patch('/apps/:appId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.post('/apps/:appId/rotate-secret', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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
      usedLicenses,
      pausedLicenses,
      bannedLicenses,
      activeSessionsCount,
      requests24h,
      webhooksCount,
      filesCount,
      recentLogs,
      activeSessions,
      rawApiDaily,
      rawLogsDaily,
      rawThreatsDaily,
      rawUsersDaily,
      rawKeysDaily,
      rawSessionsDaily
    ] = await Promise.all([
      queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1', [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1 AND banned = 1', [appId]),
      queryOne('SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1', [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1 AND status = 'unused'", [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1 AND status = 'used'", [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1 AND status IN ('paused','expired')", [appId]),
      queryOne("SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1 AND status = 'banned'", [appId]),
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
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      ),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total
         FROM logs
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      ),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total
         FROM logs
         WHERE app_id = $1 AND level IN ('security', 'error', 'warn') AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      ),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total
         FROM app_users
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      ),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total
         FROM licenses
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      ),
      queryAll(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total
         FROM sessions
         WHERE app_id = $1 AND created_at >= NOW() - INTERVAL '14 days'
         GROUP BY day ORDER BY day ASC`,
        [appId]
      )
    ]);

    const toMap = (rows) => new Map((rows || []).map((r) => [String(r.day).slice(0, 10), r]));
    const apiMap = toMap(rawApiDaily);
    const logsMap = toMap(rawLogsDaily);
    const threatsMap = toMap(rawThreatsDaily);
    const usersMap = toMap(rawUsersDaily);
    const keysMap = toMap(rawKeysDaily);
    const sessionsMap = toMap(rawSessionsDaily);

    const series14 = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      const isoDay = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const apiRow = apiMap.get(isoDay);
      const apiTotal = apiRow ? Number(apiRow.total) : 0;
      const apiOk = apiRow ? Number(apiRow.ok) : 0;
      const logTotal = Number(logsMap.get(isoDay)?.total || 0);
      const threatLogs = Number(threatsMap.get(isoDay)?.total || 0);
      series14.push({
        day: isoDay,
        label,
        events: apiTotal + logTotal,
        threats: Math.max(0, apiTotal - apiOk) + threatLogs,
        sessions: Number(sessionsMap.get(isoDay)?.total || 0),
        users: Number(usersMap.get(isoDay)?.total || 0),
        keys: Number(keysMap.get(isoDay)?.total || 0)
      });
    }

    const dailyRequests = series14.slice(-7).map((d) => ({
      day: d.day.slice(5),
      total: d.events,
      ok: Math.max(0, d.events - d.threats)
    }));

    const todayRow = series14[series14.length - 1] || { events: 0, threats: 0, sessions: 0, users: 0, keys: 0 };
    const yesterdayRow = series14[series14.length - 2] || { events: 0, threats: 0, sessions: 0, users: 0, keys: 0 };
    const calcDelta = (today, prev) => {
      if (prev === 0) return today > 0 ? `+${today * 100}%` : '0%';
      const pct = Math.round(((today - prev) / prev) * 100);
      return `${pct > 0 ? '+' : ''}${pct}%`;
    };

    res.json({
      app: req.appRecord,
      stats: {
        totalUsers: totalUsers?.c || 0,
        bannedUsers: bannedUsers?.c || 0,
        totalLicenses: totalLicenses?.c || 0,
        unusedLicenses: unusedLicenses?.c || 0,
        usedLicenses: usedLicenses?.c || 0,
        pausedLicenses: pausedLicenses?.c || 0,
        bannedLicenses: bannedLicenses?.c || 0,
        activeSessions: activeSessionsCount?.c || 0,
        requests24h: requests24h?.c || 0,
        webhooksCount: webhooksCount?.c || 0,
        filesCount: filesCount?.c || 0,
        eventsToday: todayRow.events,
        threatsToday: todayRow.threats,
        usersToday: todayRow.users,
        keysToday: todayRow.keys,
        deltas: {
          events: calcDelta(todayRow.events, yesterdayRow.events),
          threats: calcDelta(todayRow.threats, yesterdayRow.threats),
          sessions: (activeSessionsCount?.c || 0) > 0 ? `+${Math.min(100, (activeSessionsCount?.c || 0) * 100)}%` : '0%',
          users: calcDelta(todayRow.users, yesterdayRow.users),
          keys: calcDelta(todayRow.keys, yesterdayRow.keys)
        }
      },
      series14,
      recentLogs,
      activeSessions,
      dailyRequests,
      updatedAt: new Date().toISOString()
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
    let mask = String(req.body?.mask || 'ADAM-****-****-****').trim();
    if (!mask) mask = 'ADAM-****-****-****';
    if (amount > 1 && !mask.includes('*')) {
      mask = `${mask}-****-****`;
    }
    const subscription = String(req.body?.subscription || 'default').trim();
    const level = Math.max(Number(req.body?.level || 1), 1);
    const durationSeconds = req.body?.durationSeconds !== undefined
      ? Math.max(Math.round(Number(req.body.durationSeconds || 0)), 0)
      : Math.round(Math.max(Number(req.body?.durationDays ?? 30), 0) * 86400);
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
        keyVal = generateMaskedKey(amount > 1 && !mask.includes('*') ? `${mask}-****` : mask);
        tries++;
      }
      const row = await queryOne(
        `INSERT INTO licenses (app_id, key_value, subscription, level, duration_seconds, status, note, created_by)
         VALUES ($1, $2, $3, $4, $5, 'unused', $6, $7) RETURNING *`,
        [req.appRecord.id, keyVal, subscription, level, durationSeconds, note, req.account.username]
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
    const deltaSeconds = req.body?.seconds !== undefined
      ? Math.max(Number(req.body.seconds || 0), 1)
      : Math.max(Number(req.body?.days || 30), 1) * 86400;

    if (action === 'ban') {
      await query("UPDATE licenses SET status = 'banned' WHERE id = $1", [id]);
    } else if (action === 'unban') {
      await query('UPDATE licenses SET status = $1 WHERE id = $2', [lic.used_by ? 'used' : 'unused', id]);
    } else if (action === 'pause') {
      await query("UPDATE licenses SET status = 'paused' WHERE id = $1", [id]);
    } else if (action === 'unpause') {
      if (lic.status === 'paused') {
        await query('UPDATE licenses SET status = $1 WHERE id = $2', [lic.used_by ? 'used' : 'unused', id]);
      }
    } else if (action === 'extend') {
      if (lic.status === 'unused' || !lic.used_at) {
        await query('UPDATE licenses SET duration_seconds = duration_seconds + $1 WHERE id = $2', [deltaSeconds, id]);
      } else {
        const base = lic.expires_at ? Math.max(new Date(lic.expires_at).getTime(), Date.now()) : Date.now();
        const nextIso = new Date(base + deltaSeconds * 1000).toISOString();
        const nextStatus = lic.status === 'banned' ? 'banned' : lic.status === 'paused' ? 'paused' : 'used';
        await query('UPDATE licenses SET expires_at = $1, status = $2 WHERE id = $3', [nextIso, nextStatus, id]);
      }
    } else if (action === 'deduct') {
      if (lic.status === 'unused' || !lic.used_at) {
        const nextDur = Math.max(0, Number(lic.duration_seconds || 0) - deltaSeconds);
        await query('UPDATE licenses SET duration_seconds = $1 WHERE id = $2', [nextDur, id]);
      } else {
        const base = lic.expires_at ? new Date(lic.expires_at).getTime() : Date.now();
        const nextMs = Math.max(Date.now(), base - deltaSeconds * 1000);
        const nextIso = new Date(nextMs).toISOString();
        const nextStatus = nextMs <= Date.now() && lic.status === 'used' ? 'expired' : lic.status;
        await query('UPDATE licenses SET expires_at = $1, status = $2 WHERE id = $3', [nextIso, nextStatus, id]);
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
    const rawExpiresAt = req.body?.expiresAt ? String(req.body.expiresAt).trim() : '';
    const hwidAffected = req.body?.hwidAffected !== false;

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

    let expiresAt = null;
    if (rawExpiresAt) {
      const parsed = new Date(rawExpiresAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'Invalid expiration date and time.' });
      }
      expiresAt = parsed.toISOString();
    } else if (durationDays > 0) {
      expiresAt = new Date(Date.now() + durationDays * 86400 * 1000).toISOString();
    }
    const hash = bcrypt.hashSync(password, 10);
    const user = await queryOne(
      `INSERT INTO app_users (app_id, username, email, password_hash, subscription, level, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, app_id, username, email, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login, created_at`,
      [req.appRecord.id, username, email, hash, subscription, level, expiresAt]
    );
    await logEvent(req.appRecord.id, {
      event: 'user.created',
      level: 'info',
      username,
      message: `Created user via dashboard (${subscription})`,
      meta: { hwid_affected: hwidAffected, expires_at: expiresAt }
    });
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

router.post('/apps/:appId/subscriptions', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/subscriptions/:subId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM subscriptions WHERE id = $1 AND app_id = $2', [Number(req.params.subId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= SESSIONS =================
router.get('/apps/:appId/sessions', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const sessions = await queryAll(
      'SELECT * FROM sessions WHERE app_id = $1 AND expires_at > NOW() ORDER BY id DESC LIMIT 200',
      [req.appRecord.id]
    );
    res.json({ sessions });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/sessions/:sessionDbId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/sessions', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const info = await query('DELETE FROM sessions WHERE app_id = $1', [req.appRecord.id]);
    await logEvent(req.appRecord.id, { event: 'session.kill_all', level: 'warn', username: req.account.username, message: `Terminated ${info.rowCount} active session(s)` });
    res.json({ ok: true, deleted: info.rowCount });
  } catch (err) { next(err); }
});

// ================= TOKENS =================
router.get('/apps/:appId/tokens', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const tokens = await queryAll('SELECT * FROM tokens WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ tokens });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/tokens', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.patch('/apps/:appId/tokens/:tokenId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const id = Number(req.params.tokenId);
    const revoked = req.body?.revoked ? 1 : 0;
    const token = await queryOne('UPDATE tokens SET revoked = $1 WHERE id = $2 AND app_id = $3 RETURNING *', [revoked, id, req.appRecord.id]);
    res.json({ token });
  } catch (err) { next(err); }
});

router.delete('/apps/:appId/tokens/:tokenId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM tokens WHERE id = $1 AND app_id = $2', [Number(req.params.tokenId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= VARIABLES =================
router.get('/apps/:appId/variables', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const [globalVars, userVars] = await Promise.all([
      queryAll('SELECT * FROM global_vars WHERE app_id = $1 ORDER BY var_key ASC', [req.appRecord.id]),
      queryAll('SELECT * FROM user_vars WHERE app_id = $1 ORDER BY updated_at DESC LIMIT 200', [req.appRecord.id])
    ]);
    res.json({ globalVars, userVars });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/variables', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/variables/:varId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM global_vars WHERE id = $1 AND app_id = $2', [Number(req.params.varId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/user-variables', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/user-variables/:varId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM user_vars WHERE id = $1 AND app_id = $2', [Number(req.params.varId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= FILES (Vercel Blob Private Storage) =================
router.get('/apps/:appId/files', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const files = await queryAll('SELECT * FROM files WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ files });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/files', requireOwnerRole, requireOwnedApp, upload.single('file'), async (req, res, next) => {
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

router.get('/apps/:appId/files/:id/download', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/files/:id', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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
router.get('/apps/:appId/webhooks', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.post('/apps/:appId/webhooks', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.post('/apps/:appId/webhooks/:webhookId/test', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/webhooks/:webhookId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM webhooks WHERE id = $1 AND app_id = $2', [Number(req.params.webhookId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= ACCESS RULES =================
router.get('/apps/:appId/rules', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const rules = await queryAll('SELECT * FROM access_rules WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ rules });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/rules', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/rules/:ruleId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM access_rules WHERE id = $1 AND app_id = $2', [Number(req.params.ruleId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= CHATROOMS =================
router.get('/apps/:appId/chat', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.post('/apps/:appId/chat/channels', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.post('/apps/:appId/chat/messages', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/chat/messages/:msgId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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
router.get('/apps/:appId/team', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    const members = await queryAll('SELECT * FROM team_members WHERE app_id = $1 ORDER BY id DESC', [req.appRecord.id]);
    res.json({ members });
  } catch (err) { next(err); }
});

router.post('/apps/:appId/team', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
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

router.delete('/apps/:appId/team/:memberId', requireOwnerRole, requireOwnedApp, async (req, res, next) => {
  try {
    await query('DELETE FROM team_members WHERE id = $1 AND app_id = $2', [Number(req.params.memberId), req.appRecord.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ================= CLIENT LOGINS (OWNER ONLY) =================
function requireOwnerRole(req, res, next) {
  if (req.account.role === 'client') {
    return res.status(403).json({ error: 'Only owners can manage client logins.' });
  }
  return next();
}

function buildClientAccessGuide({ name, email, username, password, totpSecret }) {
  const lines = [
    'ADAM Auth — Client access guide',
    '=====================================',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    'Role: Client',
    `Username: ${username}`,
    `Password: ${password}`
  ];
  if (totpSecret) {
    lines.push(`Authenticator Key: ${totpSecret}`);
  }
  return lines.join('\n');
}

async function buildClientTotpPayload(record) {
  let secret = record.totp_secret || '';
  if (!secret) {
    secret = generateBase32Secret(20);
    await query('UPDATE accounts SET totp_secret = $1, updated_at = NOW() WHERE id = $2', [secret, record.id]);
  }
  const { issuer, accountLabel } = buildTotpParams({ ...record, role: 'client' });
  const otpauthUrl = buildOtpAuthUrl({ issuer, accountLabel, secret });
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 176,
    margin: 1,
    color: { dark: '#000000', light: '#ffffff' }
  });
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    secret,
    otpauthUrl,
    qrDataUrl,
    currentCode: generateTotpCode(secret),
    secondsRemaining: 30 - (nowSec % 30)
  };
}

router.get('/clients', requireOwnerRole, async (req, res, next) => {
  try {
    const rows = await queryAll(
      `SELECT id, email, username, full_name, role, totp_enabled, disabled, owner_id, created_at
       FROM accounts
       WHERE role = 'client' AND (parent_account_id = $1 OR parent_account_id IS NULL)
       ORDER BY id DESC`,
      [req.account.id]
    );
    const ownerApps = await queryAll('SELECT id, name FROM applications WHERE account_id = $1', [req.account.id]);
    const ownerAppMap = new Map(ownerApps.map((a) => [a.id, a.name]));

    const clients = [];
    for (const row of rows) {
      const access = await queryAll('SELECT app_id FROM client_app_access WHERE account_id = $1 ORDER BY app_id ASC', [row.id]);
      const appIds = access.map((a) => a.app_id).filter((id) => ownerAppMap.has(id));
      clients.push({
        id: row.id,
        name: row.full_name || row.username,
        email: row.email,
        username: row.username,
        role: row.role,
        totp_enabled: Boolean(row.totp_enabled),
        disabled: Boolean(row.disabled),
        created_at: row.created_at,
        app_ids: appIds,
        app_names: appIds.map((id) => ownerAppMap.get(id))
      });
    }
    res.json({ clients });
  } catch (err) { next(err); }
});

router.post('/clients', requireOwnerRole, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');
    const rawAppIds = Array.isArray(req.body?.appIds) ? req.body.appIds : [];

    if (!name) return res.status(400).json({ error: 'Client name is required.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!username || username.length < 3 || username.length > 32) {
      return res.status(400).json({ error: 'Username must be between 3 and 32 characters.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const dupEmail = await queryOne('SELECT id FROM accounts WHERE LOWER(email) = $1', [email]);
    if (dupEmail) return res.status(409).json({ error: 'An account with that email already exists.' });
    const dupUser = await queryOne('SELECT id FROM accounts WHERE LOWER(username) = $1', [username.toLowerCase()]);
    if (dupUser) return res.status(409).json({ error: 'That username is already taken.' });

    const ownerApps = await queryAll('SELECT id, name FROM applications WHERE account_id = $1', [req.account.id]);
    const validAppIds = new Set(ownerApps.map((a) => a.id));
    const assignedIds = rawAppIds.map((id) => Number(id)).filter((id) => validAppIds.has(id));

    let ownerId = randomOwnerId(10);
    while (await queryOne('SELECT id FROM accounts WHERE owner_id = $1', [ownerId])) {
      ownerId = randomOwnerId(10);
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const totpSecret = generateBase32Secret(20);
    const created = await queryOne(
      `INSERT INTO accounts (email, username, full_name, password_hash, role, plan, billing_cycle, owner_id, totp_secret, totp_enabled, disabled, parent_account_id)
       VALUES ($1, $2, $3, $4, 'client', 'tester', 'yearly', $5, $6, 0, 0, $7)
       RETURNING id, email, username, full_name, role, totp_secret, totp_enabled, disabled, created_at`,
      [email, username, name, passwordHash, ownerId, totpSecret, req.account.id]
    );

    for (const appId of assignedIds) {
      await query(
        'INSERT INTO client_app_access (account_id, app_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [created.id, appId]
      );
    }

    const totp = await buildClientTotpPayload(created);
    const accessGuide = buildClientAccessGuide({ name, email, username, password, totpSecret: totp.secret });
    return res.status(201).json({
      client: {
        id: created.id,
        name: created.full_name,
        email: created.email,
        username: created.username,
        role: created.role,
        totp_enabled: false,
        disabled: false,
        created_at: created.created_at,
        app_ids: assignedIds
      },
      totp,
      accessGuide
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/clients/:clientId/authenticator', requireOwnerRole, async (req, res, next) => {
  try {
    const id = Number(req.params.clientId);
    const client = await queryOne(
      "SELECT id, email, username, full_name, totp_secret, totp_enabled FROM accounts WHERE id = $1 AND role = 'client' AND (parent_account_id = $2 OR parent_account_id IS NULL)",
      [id, req.account.id]
    );
    if (!client) return res.status(404).json({ error: 'Client account not found.' });
    const totp = await buildClientTotpPayload(client);
    return res.json({
      client: {
        id: client.id,
        name: client.full_name || client.username,
        username: client.username,
        email: client.email,
        totp_enabled: Boolean(client.totp_enabled)
      },
      totp
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/clients/:clientId', requireOwnerRole, async (req, res, next) => {
  try {
    const id = Number(req.params.clientId);
    const client = await queryOne(
      "SELECT * FROM accounts WHERE id = $1 AND role = 'client' AND (parent_account_id = $2 OR parent_account_id IS NULL)",
      [id, req.account.id]
    );
    if (!client) return res.status(404).json({ error: 'Client account not found.' });

    const action = String(req.body?.action || '').trim();
    if (action === 'update_profile') {
      const name = String(req.body?.name ?? client.full_name ?? client.username).trim().slice(0, 80);
      const email = String(req.body?.email ?? client.email).trim().toLowerCase();
      const username = String(req.body?.username ?? client.username).trim();
      if (!name) return res.status(400).json({ error: 'Client name is required.' });
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (!username || username.length < 3 || username.length > 32) {
        return res.status(400).json({ error: 'Username must be between 3 and 32 characters.' });
      }
      const dupEmail = await queryOne('SELECT id FROM accounts WHERE LOWER(email) = $1 AND id <> $2', [email, id]);
      if (dupEmail) return res.status(409).json({ error: 'Another account already uses that email.' });
      const dupUser = await queryOne('SELECT id FROM accounts WHERE LOWER(username) = $1 AND id <> $2', [username.toLowerCase(), id]);
      if (dupUser) return res.status(409).json({ error: 'Another account already uses that username.' });

      await query(
        'UPDATE accounts SET full_name = $1, email = $2, username = $3, updated_at = NOW() WHERE id = $4',
        [name, email, username, id]
      );

      let assignedIds = null;
      if (Array.isArray(req.body?.appIds)) {
        const ownerApps = await queryAll('SELECT id FROM applications WHERE account_id = $1', [req.account.id]);
        const validIds = new Set(ownerApps.map((a) => a.id));
        assignedIds = req.body.appIds.map((x) => Number(x)).filter((x) => validIds.has(x));
        await query('DELETE FROM client_app_access WHERE account_id = $1', [id]);
        for (const appId of assignedIds) {
          await query(
            'INSERT INTO client_app_access (account_id, app_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [id, appId]
          );
        }
      }
      return res.json({
        ok: true,
        client: { id, name, email, username, app_ids: assignedIds },
        message: `Updated client "${username}".`
      });
    }
    if (action === 'reset_2fa') {
      const nextSecret = generateBase32Secret(20);
      await query('UPDATE accounts SET totp_secret = $1, totp_enabled = 0, updated_at = NOW() WHERE id = $2', [nextSecret, id]);
      const totp = await buildClientTotpPayload({ ...client, totp_secret: nextSecret });
      return res.json({
        ok: true,
        totp,
        message: 'Two-factor authentication reset with a new Google Authenticator key.'
      });
    }
    if (action === 'toggle_disable') {
      const nextDisabled = client.disabled ? 0 : 1;
      await query('UPDATE accounts SET disabled = $1, updated_at = NOW() WHERE id = $2', [nextDisabled, id]);
      return res.json({ ok: true, disabled: Boolean(nextDisabled) });
    }
    if (action === 'update_apps') {
      const ownerApps = await queryAll('SELECT id FROM applications WHERE account_id = $1', [req.account.id]);
      const validIds = new Set(ownerApps.map((a) => a.id));
      const desired = (Array.isArray(req.body?.appIds) ? req.body.appIds : [])
        .map((x) => Number(x))
        .filter((x) => validIds.has(x));
      await query('DELETE FROM client_app_access WHERE account_id = $1', [id]);
      for (const appId of desired) {
        await query(
          'INSERT INTO client_app_access (account_id, app_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, appId]
        );
      }
      return res.json({ ok: true, app_ids: desired });
    }
    if (action === 'reset_password') {
      const password = String(req.body?.password || '');
      if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      const hash = bcrypt.hashSync(password, 10);
      await query('UPDATE accounts SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, id]);
      const accessGuide = buildClientAccessGuide({
        name: client.full_name || client.username,
        email: client.email,
        username: client.username,
        password
      });
      return res.json({ ok: true, accessGuide });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (err) {
    return next(err);
  }
});

router.delete('/clients/:clientId', requireOwnerRole, async (req, res, next) => {
  try {
    const id = Number(req.params.clientId);
    const info = await query(
      "DELETE FROM accounts WHERE id = $1 AND role = 'client' AND (parent_account_id = $2 OR parent_account_id IS NULL)",
      [id, req.account.id]
    );
    if (info.rowCount === 0) return res.status(404).json({ error: 'Client account not found.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
