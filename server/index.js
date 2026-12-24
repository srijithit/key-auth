import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { CONFIG } from './config.js';
import { ensureDatabaseReady } from './seed.js';
import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import clientApiRoutes from './routes/clientApiRoutes.js';
import sellerApiRoutes from './routes/sellerApiRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Baseline security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || origin === CONFIG.CLIENT_ORIGIN || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        return cb(null, true);
      }
      return cb(null, true);
    },
    credentials: true
  })
);

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Lightweight cookie reader
app.use((req, _res, next) => {
  req.cookies = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      req.cookies[k] = v;
    }
  }
  next();
});

// Lazy schema + seed bootstrap on first API request (skip health endpoint so health reports DB state cleanly)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await ensureDatabaseReady();
    return next();
  } catch (err) {
    console.error('[DB INIT ERROR]', err.message);
    return res.status(503).json({
      error: 'Database is not initialized. Check DATABASE_URL environment variable.',
      details: CONFIG.NODE_ENV === 'production' ? undefined : err.message
    });
  }
});

app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/1.3', clientApiRoutes);
app.use('/api/seller', sellerApiRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 404 for unknown API paths
app.use('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Local non-Vercel production static SPA serving (on Vercel, CDN serves dist/ directly)
if (!CONFIG.IS_VERCEL) {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

// Central error handler
app.use((err, _req, res, _next) => {
  console.error('[SERVER ERROR]', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Uploaded file exceeds the 4 MB serverless limit.' });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

// Only bind a listening socket when running standalone (not inside Vercel Functions)
if (!CONFIG.IS_VERCEL) {
  app.listen(CONFIG.PORT, () => {
    console.log(`\n  ${CONFIG.BRAND_NAME} API listening on http://localhost:${CONFIG.PORT}\n`);
  });
}

export default app;
