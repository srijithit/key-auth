import express from 'express';
import bcrypt from 'bcryptjs';
import { get as blobGet } from '@vercel/blob';
import { logEvent, query, queryAll, queryOne, trackApiRequest, withTransaction } from '../db.js';
import { CONFIG } from '../config.js';
import { randomToken, signPayload, timingSafeEqualStr } from '../cryptoUtils.js';
import { createRateLimiter, getClientIp } from '../auth.js';
import { dispatchWebhooks } from '../webhooks.js';

const router = express.Router();
const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 120, message: 'Rate limit exceeded for client API.' });

function sendSigned(res, app, status, payload) {
  const body = JSON.stringify(payload);
  res.status(status).setHeader('Content-Type', 'application/json');
  if (app?.secret) {
    res.setHeader('x-adamcorp-signature', signPayload(body, app.secret));
    res.setHeader('x-signature-timestamp', String(Math.floor(Date.now() / 1000)));
  }
  return res.send(body);
}

function getParams(req) {
  return { ...(req.query || {}), ...(req.body || {}) };
}

async function isRuleBlocked(appId, ip, hwid) {
  if (ip) {
    const wl = await queryOne(
      "SELECT id FROM access_rules WHERE app_id = $1 AND rule_type = 'whitelist' AND match_kind = 'ip' AND value = $2",
      [appId, ip]
    );
    if (wl) return { blocked: false };
  }
  if (ip) {
    const blIp = await queryOne(
      "SELECT reason FROM access_rules WHERE app_id = $1 AND rule_type = 'blacklist' AND match_kind = 'ip' AND value = $2",
      [appId, ip]
    );
    if (blIp) return { blocked: true, reason: blIp.reason || 'Your IP address has been blacklisted.' };
  }
  if (hwid) {
    const blHwid = await queryOne(
      "SELECT reason FROM access_rules WHERE app_id = $1 AND rule_type = 'blacklist' AND match_kind = 'hwid' AND value = $2",
      [appId, hwid]
    );
    if (blHwid) return { blocked: true, reason: blHwid.reason || 'Your device HWID has been blacklisted.' };
  }
  return { blocked: false };
}

function formatUserInfo(user, ip) {
  const expiryTs = user.expires_at ? Math.floor(new Date(user.expires_at).getTime() / 1000) : 0;
  const createdTs = user.created_at ? Math.floor(new Date(user.created_at).getTime() / 1000) : 0;
  const lastLoginTs = user.last_login ? Math.floor(new Date(user.last_login).getTime() / 1000) : 0;
  return {
    username: user.username,
    subscriptions: [
      {
        subscription: user.subscription,
        level: String(user.level),
        expiry: expiryTs > 0 ? String(expiryTs) : 'lifetime',
        timeleft: expiryTs > 0 ? Math.max(0, expiryTs - Math.floor(Date.now() / 1000)) : 999999999
      }
    ],
    ip: ip || user.ip,
    hwid: user.hwid,
    createdate: String(createdTs),
    lastlogin: String(lastLoginTs)
  };
}

async function computeAppStats(appId) {
  const [u, k, s] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS c FROM app_users WHERE app_id = $1', [appId]),
    queryOne('SELECT COUNT(*)::int AS c FROM licenses WHERE app_id = $1', [appId]),
    queryOne('SELECT COUNT(*)::int AS c FROM sessions WHERE app_id = $1 AND validated = 1 AND expires_at > NOW()', [appId])
  ]);
  return {
    numUsers: String(u?.c || 0),
    numKeys: String(k?.c || 0),
    numOnlineUsers: String(s?.c || 0)
  };
}

async function streamToBuffer(webStream) {
  const reader = webStream.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

async function handleClientApi(req, res, next) {
  try {
    const p = getParams(req);
    const type = String(p.type || '').trim().toLowerCase();
    const appName = String(p.name || '').trim();
    const ownerId = String(p.ownerid || '').trim();
    const ip = getClientIp(req);

    if (!type || !appName || !ownerId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required parameters: type, name, and ownerid.'
      });
    }

    const app = await queryOne('SELECT * FROM applications WHERE name = $1 AND owner_id = $2', [appName, ownerId]);
    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'Application not found. Check your name and ownerid.'
      });
    }

    if (app.paused) {
      await trackApiRequest(app.id, type, false);
      return sendSigned(res, app, 403, { success: false, message: 'This application is currently paused by the owner.' });
    }

    // ---- INIT ----
    if (type === 'init') {
      const version = String(p.ver || app.version).trim();
      const clientHash = String(p.hash || '').trim();
      const block = await isRuleBlocked(app.id, ip, '');
      if (block.blocked) {
        await trackApiRequest(app.id, 'init', false);
        await logEvent(app.id, { event: 'security.blocked', level: 'security', ip, message: block.reason });
        return sendSigned(res, app, 403, { success: false, message: block.reason });
      }
      if (version !== app.version) {
        await trackApiRequest(app.id, 'init', false);
        return sendSigned(res, app, 426, {
          success: false,
          message: 'invalidver',
          download: app.download_url || ''
        });
      }
      if (app.hash_check && app.expected_hash && !timingSafeEqualStr(clientHash, app.expected_hash)) {
        await trackApiRequest(app.id, 'init', false);
        await logEvent(app.id, { event: 'security.hash_mismatch', level: 'security', ip, message: 'Client hash check failed on init' });
        return sendSigned(res, app, 403, { success: false, message: 'Client hash mismatch. Please download the latest build.' });
      }

      const sessionId = `sess_${randomToken(14)}`;
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      await query(
        `INSERT INTO sessions (session_id, app_id, ip, client_version, validated, expires_at)
         VALUES ($1, $2, $3, $4, 0, $5)`,
        [sessionId, app.id, ip, version, expiresAt]
      );

      await trackApiRequest(app.id, 'init', true);
      await logEvent(app.id, { event: 'session.init', level: 'info', ip, message: `Initialized API v${CONFIG.API_VERSION} session`, meta: { ver: version } });

      return sendSigned(res, app, 200, {
        success: true,
        message: 'Initialized',
        sessionid: sessionId,
        appinfo: {
          ...(await computeAppStats(app.id)),
          customerPanelLink: `/app/overview`,
          version: app.version
        }
      });
    }

    // All remaining actions require a valid sessionid
    const sessionId = String(p.sessionid || '').trim();
    if (!sessionId) {
      await trackApiRequest(app.id, type, false);
      return sendSigned(res, app, 401, { success: false, message: 'Missing sessionid. Call type=init first.' });
    }
    const session = await queryOne(
      'SELECT * FROM sessions WHERE session_id = $1 AND app_id = $2 AND expires_at > NOW()',
      [sessionId, app.id]
    );
    if (!session) {
      await trackApiRequest(app.id, type, false);
      return sendSigned(res, app, 401, { success: false, message: 'Session not found or expired. Re-initialize.' });
    }

    const hwid = String(p.hwid || session.hwid || '').trim();
    const block = await isRuleBlocked(app.id, ip, hwid);
    if (block.blocked) {
      await trackApiRequest(app.id, type, false);
      await logEvent(app.id, { event: 'security.blocked', level: 'security', username: session.username, ip, message: block.reason });
      return sendSigned(res, app, 403, { success: false, message: block.reason });
    }

    const checkRequiredToken = async () => {
      if (!app.token_required) return true;
      const supplied = String(p.token || '').trim();
      if (!supplied) return false;
      const tok = await queryOne('SELECT * FROM tokens WHERE app_id = $1 AND token_value = $2 AND revoked = 0', [app.id, supplied]);
      if (!tok) return false;
      await query('UPDATE tokens SET last_used = NOW() WHERE id = $1', [tok.id]);
      return true;
    };

    // ---- REGISTER ----
    if (type === 'register') {
      const username = String(p.username || '').trim();
      const password = String(p.pass || p.password || '');
      const key = String(p.key || '').trim();
      const email = String(p.email || '').trim();
      if (!username || username.length < 3) {
        return sendSigned(res, app, 400, { success: false, message: 'Username must be at least 3 characters.' });
      }
      if (password.length < 6) {
        return sendSigned(res, app, 400, { success: false, message: 'Password must be at least 6 characters.' });
      }
      if (!key) {
        return sendSigned(res, app, 400, { success: false, message: 'License key is required to register.' });
      }

      try {
        const user = await withTransaction(async (client) => {
          const exists = await client.query('SELECT id FROM app_users WHERE app_id = $1 AND username = $2', [app.id, username]);
          if (exists.rowCount > 0) throw new Error('USERNAME_TAKEN');
          const licRes = await client.query('SELECT * FROM licenses WHERE app_id = $1 AND key_value = $2 FOR UPDATE', [app.id, key]);
          const lic = licRes.rows[0];
          if (!lic) throw new Error('KEY_NOT_FOUND');
          if (lic.status === 'banned') throw new Error('KEY_BANNED');
          if (lic.status !== 'unused') throw new Error('KEY_USED');

          const expiresAt =
            lic.duration_seconds > 0
              ? new Date(Date.now() + lic.duration_seconds * 1000).toISOString()
              : null;
          const hash = bcrypt.hashSync(password, 10);
          const uRes = await client.query(
            `INSERT INTO app_users (app_id, username, email, password_hash, hwid, ip, subscription, level, expires_at, last_login)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
             RETURNING *`,
            [app.id, username, email, hash, hwid, ip, lic.subscription, lic.level, expiresAt]
          );
          const createdUser = uRes.rows[0];

          await client.query(
            `UPDATE licenses SET status = 'used', used_by = $1, used_at = NOW(), expires_at = $2 WHERE id = $3`,
            [username, expiresAt, lic.id]
          );
          await client.query(
            `UPDATE sessions SET user_id = $1, username = $2, hwid = $3, ip = $4, validated = 1, last_seen = NOW() WHERE id = $5`,
            [createdUser.id, username, hwid, ip, session.id]
          );
          return createdUser;
        });

        await trackApiRequest(app.id, 'register', true);
        await logEvent(app.id, { event: 'user.register', level: 'info', username, ip, message: `Registered with key ${key}`, meta: { subscription: user.subscription } });
        dispatchWebhooks(app.id, 'register', { username, ip, key, subscription: user.subscription }).catch(() => {});
        return sendSigned(res, app, 200, {
          success: true,
          message: 'Account registered and license activated!',
          info: formatUserInfo(user, ip)
        });
      } catch (err) {
        await trackApiRequest(app.id, 'register', false);
        const map = {
          USERNAME_TAKEN: [409, 'Username is already taken.'],
          KEY_NOT_FOUND: [404, 'License key does not exist.'],
          KEY_BANNED: [403, 'License key is banned.'],
          KEY_USED: [409, 'License key has already been redeemed.']
        };
        const [code, msg] = map[err.message] || [500, 'Registration failed.'];
        return sendSigned(res, app, code, { success: false, message: msg });
      }
    }

    // ---- LOGIN ----
    if (type === 'login') {
      const username = String(p.username || '').trim();
      const password = String(p.pass || p.password || '');
      if (!username || !password) {
        return sendSigned(res, app, 400, { success: false, message: 'Username and password are required.' });
      }
      if (!(await checkRequiredToken())) {
        await trackApiRequest(app.id, 'login', false);
        return sendSigned(res, app, 401, { success: false, message: 'A valid access token is required for this application.' });
      }

      const user = await queryOne('SELECT * FROM app_users WHERE app_id = $1 AND username = $2', [app.id, username]);
      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        await trackApiRequest(app.id, 'login', false);
        await logEvent(app.id, { event: 'login.failed', level: 'warn', username, ip, message: 'Invalid credentials supplied' });
        return sendSigned(res, app, 401, { success: false, message: 'Invalid username or password.' });
      }
      if (user.banned) {
        await trackApiRequest(app.id, 'login', false);
        return sendSigned(res, app, 403, { success: false, message: user.ban_reason || 'This user account is banned.' });
      }
      if (user.expires_at && new Date(user.expires_at).getTime() < Date.now()) {
        await trackApiRequest(app.id, 'login', false);
        return sendSigned(res, app, 403, { success: false, message: 'Your subscription has expired.' });
      }
      if (app.hwid_lock && hwid) {
        if (user.hwid && user.hwid !== hwid) {
          await trackApiRequest(app.id, 'login', false);
          await logEvent(app.id, { event: 'security.hwid_mismatch', level: 'security', username, ip, message: 'HWID mismatch on login', meta: { expected: user.hwid, received: hwid } });
          return sendSigned(res, app, 403, { success: false, message: 'HWID mismatch. Request a hardware reset from the owner.' });
        }
        if (!user.hwid) {
          await query('UPDATE app_users SET hwid = $1 WHERE id = $2', [hwid, user.id]);
          user.hwid = hwid;
        }
      }

      await query('UPDATE app_users SET ip = $1, last_login = NOW() WHERE id = $2', [ip, user.id]);
      await query(
        'UPDATE sessions SET user_id = $1, username = $2, hwid = $3, ip = $4, validated = 1, last_seen = NOW() WHERE id = $5',
        [user.id, user.username, hwid || user.hwid, ip, session.id]
      );

      await trackApiRequest(app.id, 'login', true);
      await logEvent(app.id, { event: 'login.success', level: 'info', username: user.username, ip, message: 'User authenticated successfully' });
      dispatchWebhooks(app.id, 'login', { username: user.username, ip, hwid: hwid || user.hwid }).catch(() => {});

      return sendSigned(res, app, 200, {
        success: true,
        message: 'Logged in!',
        info: formatUserInfo(user, ip)
      });
    }

    // ---- LICENSE-ONLY AUTH ----
    if (type === 'license') {
      const key = String(p.key || '').trim();
      if (!key) {
        return sendSigned(res, app, 400, { success: false, message: 'License key is required.' });
      }
      if (!(await checkRequiredToken())) {
        await trackApiRequest(app.id, 'license', false);
        return sendSigned(res, app, 401, { success: false, message: 'A valid access token is required for this application.' });
      }

      try {
        const outcome = await withTransaction(async (client) => {
          const licRes = await client.query('SELECT * FROM licenses WHERE app_id = $1 AND key_value = $2 FOR UPDATE', [app.id, key]);
          const lic = licRes.rows[0];
          if (!lic) throw new Error('KEY_NOT_FOUND');
          if (lic.status === 'banned') throw new Error('KEY_BANNED');

          if (lic.status === 'unused') {
            const expiresAt =
              lic.duration_seconds > 0
                ? new Date(Date.now() + lic.duration_seconds * 1000).toISOString()
                : null;
            const uExist = await client.query('SELECT * FROM app_users WHERE app_id = $1 AND username = $2', [app.id, key]);
            let user = uExist.rows[0];
            if (!user) {
              const hash = bcrypt.hashSync(randomToken(16), 10);
              const uRes = await client.query(
                `INSERT INTO app_users (app_id, username, password_hash, hwid, ip, subscription, level, expires_at, last_login)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) RETURNING *`,
                [app.id, key, hash, hwid, ip, lic.subscription, lic.level, expiresAt]
              );
              user = uRes.rows[0];
            }
            await client.query(
              `UPDATE licenses SET status = 'used', used_by = $1, used_at = NOW(), expires_at = $2 WHERE id = $3`,
              [user.username, expiresAt, lic.id]
            );
            await client.query(
              `UPDATE sessions SET user_id = $1, username = $2, hwid = $3, ip = $4, validated = 1, last_seen = NOW() WHERE id = $5`,
              [user.id, user.username, hwid, ip, session.id]
            );
            return { user, firstUse: true };
          }

          const uRes = await client.query('SELECT * FROM app_users WHERE app_id = $1 AND username = $2', [app.id, lic.used_by || key]);
          const user = uRes.rows[0];
          if (!user) throw new Error('KEY_USED_OTHER');
          if (user.banned) throw new Error('USER_BANNED');
          if (user.expires_at && new Date(user.expires_at).getTime() < Date.now()) throw new Error('KEY_EXPIRED');
          if (app.hwid_lock && hwid && user.hwid && user.hwid !== hwid) throw new Error('HWID_MISMATCH');
          if (hwid && !user.hwid) {
            await client.query('UPDATE app_users SET hwid = $1 WHERE id = $2', [hwid, user.id]);
            user.hwid = hwid;
          }
          await client.query('UPDATE app_users SET ip = $1, last_login = NOW() WHERE id = $2', [ip, user.id]);
          await client.query(
            'UPDATE sessions SET user_id = $1, username = $2, hwid = $3, ip = $4, validated = 1, last_seen = NOW() WHERE id = $5',
            [user.id, user.username, hwid || user.hwid, ip, session.id]
          );
          return { user, firstUse: false };
        });

        await trackApiRequest(app.id, 'license', true);
        await logEvent(app.id, {
          event: outcome.firstUse ? 'license.redeem' : 'license.login',
          level: 'info',
          username: outcome.user.username,
          ip,
          message: outcome.firstUse ? `Activated license key ${key}` : `Signed in with active key ${key}`
        });
        if (outcome.firstUse) {
          dispatchWebhooks(app.id, 'license_redeem', { key, ip, hwid, subscription: outcome.user.subscription }).catch(() => {});
        }
        return sendSigned(res, app, 200, {
          success: true,
          message: outcome.firstUse ? 'License activated!' : 'Logged in with license key!',
          info: formatUserInfo(outcome.user, ip)
        });
      } catch (err) {
        await trackApiRequest(app.id, 'license', false);
        const map = {
          KEY_NOT_FOUND: [404, 'License key does not exist.'],
          KEY_BANNED: [403, 'License key is banned.'],
          KEY_USED_OTHER: [409, 'License key was already redeemed by a different account.'],
          KEY_EXPIRED: [403, 'License key has expired.'],
          USER_BANNED: [403, 'Account tied to this license is banned.'],
          HWID_MISMATCH: [403, 'HWID mismatch. Request a hardware reset.']
        };
        const [code, msg] = map[err.message] || [500, 'License verification failed.'];
        return sendSigned(res, app, code, { success: false, message: msg });
      }
    }

    // ---- CHECK SESSION ----
    if (type === 'check') {
      await query('UPDATE sessions SET last_seen = NOW() WHERE id = $1', [session.id]);
      await trackApiRequest(app.id, 'check', Boolean(session.validated));
      if (!session.validated) {
        return sendSigned(res, app, 401, { success: false, message: 'Session is initialized but not authenticated.' });
      }
      return sendSigned(res, app, 200, { success: true, message: 'Session is validated.' });
    }

    // ---- LOGOUT ----
    if (type === 'logout') {
      await query('DELETE FROM sessions WHERE id = $1', [session.id]);
      await trackApiRequest(app.id, 'logout', true);
      return sendSigned(res, app, 200, { success: true, message: 'Session terminated.' });
    }

    // ---- GLOBAL VAR ----
    if (type === 'var') {
      const varKey = String(p.varid || p.key || '').trim();
      const row = await queryOne('SELECT * FROM global_vars WHERE app_id = $1 AND var_key = $2', [app.id, varKey]);
      if (!row) {
        await trackApiRequest(app.id, 'var', false);
        return sendSigned(res, app, 404, { success: false, message: 'Variable not found.' });
      }
      if (row.authenticated && !session.validated) {
        await trackApiRequest(app.id, 'var', false);
        return sendSigned(res, app, 401, { success: false, message: 'Authenticate session before reading protected variable.' });
      }
      await trackApiRequest(app.id, 'var', true);
      return sendSigned(res, app, 200, { success: true, message: row.var_value });
    }

    // ---- USER VARS ----
    if (type === 'getvar') {
      if (!session.validated || !session.user_id) {
        return sendSigned(res, app, 401, { success: false, message: 'Authenticated session required.' });
      }
      const varKey = String(p.var || '').trim();
      const row = await queryOne(
        'SELECT var_value FROM user_vars WHERE app_id = $1 AND user_id = $2 AND var_key = $3',
        [app.id, session.user_id, varKey]
      );
      if (!row) return sendSigned(res, app, 404, { success: false, message: 'User variable not found.' });
      await trackApiRequest(app.id, 'getvar', true);
      return sendSigned(res, app, 200, { success: true, response: row.var_value });
    }

    if (type === 'setvar') {
      if (!session.validated || !session.user_id) {
        return sendSigned(res, app, 401, { success: false, message: 'Authenticated session required.' });
      }
      const varKey = String(p.var || '').trim();
      const varValue = String(p.data || '');
      if (!varKey) return sendSigned(res, app, 400, { success: false, message: 'Variable key required.' });
      await query(
        `INSERT INTO user_vars (app_id, user_id, username, var_key, var_value, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (app_id, user_id, var_key) DO UPDATE SET var_value = EXCLUDED.var_value, updated_at = NOW()`,
        [app.id, session.user_id, session.username, varKey, varValue]
      );
      await trackApiRequest(app.id, 'setvar', true);
      return sendSigned(res, app, 200, { success: true, message: 'Successfully set variable.' });
    }

    // ---- LOG ----
    if (type === 'log') {
      const message = String(p.message || '').slice(0, 500);
      if (!message) return sendSigned(res, app, 400, { success: false, message: 'Message is required.' });
      await logEvent(app.id, { event: 'client.log', level: 'info', username: session.username || 'client', ip, message });
      await trackApiRequest(app.id, 'log', true);
      return sendSigned(res, app, 200, { success: true, message: 'Logged.' });
    }

    // ---- BAN ----
    if (type === 'ban') {
      if (!session.validated || !session.user_id) {
        return sendSigned(res, app, 401, { success: false, message: 'Authenticated session required.' });
      }
      const reason = String(p.reason || 'Banned via client API').slice(0, 200);
      await query('UPDATE app_users SET banned = 1, ban_reason = $1 WHERE id = $2', [reason, session.user_id]);
      await query('DELETE FROM sessions WHERE user_id = $1', [session.user_id]);
      await logEvent(app.id, { event: 'security.ban', level: 'security', username: session.username, ip, message: reason });
      dispatchWebhooks(app.id, 'ban', { username: session.username, ip, reason }).catch(() => {});
      await trackApiRequest(app.id, 'ban', true);
      return sendSigned(res, app, 200, { success: true, message: 'User banned and sessions revoked.' });
    }

    // ---- FETCH ONLINE ----
    if (type === 'fetchonline') {
      const rows = await queryAll(
        'SELECT DISTINCT username FROM sessions WHERE app_id = $1 AND validated = 1 AND expires_at > NOW()',
        [app.id]
      );
      await trackApiRequest(app.id, 'fetchonline', true);
      return sendSigned(res, app, 200, {
        success: true,
        message: 'Successfully fetched online users.',
        users: rows.map((r) => ({ credential: r.username }))
      });
    }

    // ---- CHAT ----
    if (type === 'chatget') {
      const channel = String(p.channel || 'general').trim();
      const rows = await queryAll(
        'SELECT id, author, message, is_admin, created_at AS timestamp FROM chat_messages WHERE app_id = $1 AND channel = $2 ORDER BY id DESC LIMIT 50',
        [app.id, channel]
      );
      await trackApiRequest(app.id, 'chatget', true);
      return sendSigned(res, app, 200, { success: true, messages: rows.reverse() });
    }

    if (type === 'chatsend') {
      if (!session.validated) {
        return sendSigned(res, app, 401, { success: false, message: 'Authenticated session required to post messages.' });
      }
      const channel = String(p.channel || 'general').trim();
      const message = String(p.message || '').trim().slice(0, 500);
      if (!message) return sendSigned(res, app, 400, { success: false, message: 'Message cannot be empty.' });
      await query(
        'INSERT INTO chat_messages (app_id, channel, author, message, is_admin) VALUES ($1, $2, $3, $4, 0)',
        [app.id, channel, session.username || 'user', message]
      );
      await trackApiRequest(app.id, 'chatsend', true);
      return sendSigned(res, app, 200, { success: true, message: 'Message sent.' });
    }

    // ---- FILE DOWNLOAD (Vercel Blob private storage) ----
    if (type === 'file') {
      const fileId = String(p.fileid || '').trim();
      const file = await queryOne('SELECT * FROM files WHERE app_id = $1 AND file_id = $2', [app.id, fileId]);
      if (!file) return sendSigned(res, app, 404, { success: false, message: 'File not found.' });
      if (file.authenticated && !session.validated) {
        return sendSigned(res, app, 401, { success: false, message: 'Authenticated session required to download file.' });
      }
      await query('UPDATE files SET downloads = downloads + 1 WHERE id = $1', [file.id]);
      await trackApiRequest(app.id, 'file', true);
      if (file.storage_name) {
        const result = await blobGet(file.storage_name, { access: 'private' });
        if (!result || result.statusCode !== 200 || !result.stream) {
          return sendSigned(res, app, 404, { success: false, message: 'File blob missing in storage.' });
        }
        const buf = await streamToBuffer(result.stream);
        return sendSigned(res, app, 200, {
          success: true,
          filename: file.name,
          contents: buf.toString('base64'),
          encoding: 'base64'
        });
      }
      return sendSigned(res, app, 200, { success: true, filename: file.name, url: file.external_url });
    }

    await trackApiRequest(app.id, type, false);
    return sendSigned(res, app, 400, { success: false, message: `Unsupported API action: ${type}` });
  } catch (err) {
    return next(err);
  }
}

router.post('/', apiLimiter, handleClientApi);
router.get('/', apiLimiter, handleClientApi);

export default router;
