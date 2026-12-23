import express from 'express';
import { logEvent, query, queryAll, queryOne } from '../db.js';
import { generateMaskedKey, timingSafeEqualStr } from '../cryptoUtils.js';
import { createRateLimiter } from '../auth.js';

const router = express.Router();
const sellerLimiter = createRateLimiter({ windowMs: 60_000, max: 60, message: 'Seller API rate limit exceeded.' });

async function handleSellerApi(req, res, next) {
  try {
    const p = { ...(req.query || {}), ...(req.body || {}) };
    const sellerKey = String(p.sellerkey || req.headers['x-seller-key'] || '').trim();
    const type = String(p.type || '').trim().toLowerCase();

    if (!sellerKey) {
      return res.status(401).json({ success: false, message: 'sellerkey is required.' });
    }

    const apps = await queryAll('SELECT * FROM applications');
    const app = apps.find((a) => timingSafeEqualStr(a.seller_key, sellerKey));
    if (!app) {
      return res.status(401).json({ success: false, message: 'Invalid sellerkey.' });
    }

    if (type === 'add') {
      const amount = Math.min(Math.max(Number(p.amount || 1), 1), 50);
      const expiryDays = Math.max(Number(p.expiry ?? 30), 0);
      const sub = String(p.sub || 'default').trim();
      const mask = String(p.mask || 'ADAM-****-****-****').trim();
      const note = String(p.note || 'Generated via Seller API').slice(0, 120);
      const level = Math.max(Number(p.level || 1), 1);
      const keys = [];
      for (let i = 0; i < amount; i++) {
        const k = generateMaskedKey(mask);
        await query(
          `INSERT INTO licenses (app_id, key_value, subscription, level, duration_seconds, status, note, created_by)
           VALUES ($1, $2, $3, $4, $5, 'unused', $6, 'seller-api')`,
          [app.id, k, sub, level, Math.round(expiryDays * 86400), note]
        );
        keys.push(k);
      }
      await logEvent(app.id, { event: 'seller.keys_added', level: 'info', username: 'seller-api', message: `Generated ${keys.length} license key(s) for ${sub}` });
      return res.json({ success: true, message: 'License key(s) generated.', keys });
    }

    if (type === 'resetuser') {
      const username = String(p.user || '').trim();
      const info = await query("UPDATE app_users SET hwid = '' WHERE app_id = $1 AND username = $2", [app.id, username]);
      if (info.rowCount === 0) return res.status(404).json({ success: false, message: 'User not found.' });
      await logEvent(app.id, { event: 'seller.hwid_reset', level: 'info', username, message: 'HWID reset via Seller API' });
      return res.json({ success: true, message: 'User HWID reset successfully.' });
    }

    if (type === 'ban') {
      const username = String(p.user || '').trim();
      const reason = String(p.reason || 'Banned via Seller API').slice(0, 200);
      const user = await queryOne('SELECT id FROM app_users WHERE app_id = $1 AND username = $2', [app.id, username]);
      if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
      await query('UPDATE app_users SET banned = 1, ban_reason = $1 WHERE id = $2', [reason, user.id]);
      await query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
      return res.json({ success: true, message: 'User banned.' });
    }

    if (type === 'fetchallusers') {
      const users = await queryAll(
        'SELECT id, username, email, subscription, level, hwid, ip, banned, expires_at, last_login FROM app_users WHERE app_id = $1 ORDER BY id DESC',
        [app.id]
      );
      return res.json({ success: true, users });
    }

    if (type === 'fetchallkeys') {
      const keys = await queryAll(
        'SELECT id, key_value, subscription, level, duration_seconds, status, used_by, note, created_at FROM licenses WHERE app_id = $1 ORDER BY id DESC LIMIT 200',
        [app.id]
      );
      return res.json({ success: true, keys });
    }

    return res.status(400).json({ success: false, message: `Unknown seller action: ${type}` });
  } catch (err) {
    return next(err);
  }
}

router.get('/', sellerLimiter, handleSellerApi);
router.post('/', sellerLimiter, handleSellerApi);

export default router;
