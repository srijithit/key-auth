import express from 'express';
import { isUsingLocalSqlite, queryAll, queryOne } from '../db.js';
import { CONFIG } from '../config.js';

const router = express.Router();

router.get('/health', async (_req, res) => {
  let dbStatus = 'unconfigured';
  if (isUsingLocalSqlite()) {
    try {
      await queryOne('SELECT 1 AS ok');
      dbStatus = 'connected (local-sqlite)';
    } catch (err) {
      dbStatus = `error: ${err.message}`;
    }
  } else if (process.env.DATABASE_URL || process.env.POSTGRES_URL) {
    try {
      await queryOne('SELECT 1 AS ok');
      dbStatus = 'connected';
    } catch (err) {
      dbStatus = `error: ${err.message}`;
    }
  }
  res.json({
    status: 'ok',
    brand: CONFIG.BRAND_NAME,
    apiVersion: CONFIG.API_VERSION,
    database: dbStatus,
    blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) ? 'configured' : 'unconfigured',
    timestamp: new Date().toISOString()
  });
});

router.get('/public/blog', async (_req, res, next) => {
  try {
    const posts = await queryAll(
      'SELECT id, slug, category, read_time, title, excerpt, author, published_at FROM blog_posts ORDER BY published_at DESC'
    );
    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

router.get('/public/blog/:slug', async (req, res, next) => {
  try {
    const post = await queryOne('SELECT * FROM blog_posts WHERE slug = $1', [String(req.params.slug || '')]);
    if (!post) return res.status(404).json({ error: 'Article not found' });
    return res.json({ post });
  } catch (err) {
    return next(err);
  }
});

router.get('/public/plans', (_req, res) => {
  res.json({ plans: CONFIG.PLAN_LIMITS });
});

export default router;
