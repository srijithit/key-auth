# ADAM CORP KEY AUTH

Full-stack software authentication, licensing, and access-control platform inspired by KeyAuth, deployed on **Vercel** with **Neon Postgres (`@neondatabase/serverless`)** and **Vercel Blob (`@vercel/blob` private storage)**.

## Stack

- **Frontend**: React 19 + Vite + Tailwind CSS v4 (`client/` → `dist/`)
- **Backend**: Express 5 serverless function (`api/index.js` → `server/`)
- **Database**: Neon Postgres (Vercel Marketplace) with atomic `SELECT ... FOR UPDATE` license redemption
- **File Storage**: Vercel Blob (private access store)
- **Auth**: Salted `bcryptjs` + JWT (`JWT_SECRET` stored in Vercel Secrets)

## Quick Start (Local)

```bash
npm install
vercel link --yes --project adam-corp-key-auth
vercel env pull .env.local --yes
npm run dev
```

- Web UI: `http://localhost:5174`
- Express API: `http://localhost:4100`
- Seeded owner demo account: `demo@adamcorp.dev` / `AdamCorp2026!`
- Create **Manager** and **Reseller** team logins (with per-app assignments and key quotas) from **Dashboard → Team**.

## Deploy to Vercel

```bash
npm run build
vercel deploy --prod --yes
```

## Smoke Tests

```bash
TEST_BASE_URL=https://adam-corp-key-auth.vercel.app npm test
```
