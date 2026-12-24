import bcrypt from 'bcryptjs';
import { ensureSchema, query, queryOne } from './db.js';
import { generateAccessToken, generateMaskedKey, randomSecret, randomToken } from './cryptoUtils.js';

const BLOG_ARTICLES = [
  {
    slug: 'getting-started-with-adam-corp-key-auth',
    category: 'TUTORIAL',
    read_time: '8 MIN READ',
    title: 'Getting Started with ADAM CORP KEY AUTH: A Complete Guide',
    excerpt:
      'Learn how to integrate ADAM CORP KEY AUTH into your application in just a few minutes. This comprehensive guide covers everything from setup to advanced licensing.',
    author: 'ADAM CORP Engineering',
    published_at: '2026-11-18',
    content: `## Why centralize authentication and licensing?

Building licensing, device binding, session revocation, and webhook audit logs inside every product slows down shipping and opens subtle security gaps. **ADAM CORP KEY AUTH** gives your software a single REST API (\`/api/1.3/\`) and developer dashboard that work from any language capable of making HTTP requests.

## 1. Create your application

Sign in to the dashboard and open **Applications → New application**. Copy three values:

- **name** — your application name (for example, \`AdamGuard Desktop\`)
- **ownerid** — your unique 10-character public Owner ID
- **ver** — the active client version string (for example, \`1.0\`)

Keep privileged **Seller API keys** and **App Secrets** strictly on your backend server — never ship them inside a distributed client binary.

## 2. Initialize a session

Every client run starts with an \`init\` request to establish a signed, time-bound session ID:

\`\`\`json
POST /api/1.3/
{
  "type": "init",
  "name": "AdamGuard Desktop",
  "ownerid": "ADAM9X4K2P",
  "ver": "1.0"
}
\`\`\`

If your application is paused, the client version is outdated, or the caller's IP is blacklisted, \`init\` rejects the request immediately with a structured error message.

## 3. Authenticate or activate a license key

Once initialized, pass the returned \`sessionid\` to one of three user flows:

- **License-only activation** (\`type: "license"\`) — verifies the key atomically inside Postgres, binds the user's Hardware ID (HWID), and prevents double-redemption.
- **Username & password sign-in** (\`type: "login"\`) — verifies salted bcrypt credentials, enforces subscription expiry, and validates device rules.
- **Account registration** (\`type: "register"\`) — creates a new account while redeeming an unused license key in a single atomic transaction.

## 4. Manage access after sign-in

Because every active connection is tracked in the **Sessions** table, you can inspect live IPs, client versions, and HWIDs — or click **Revoke** to terminate access immediately. Pair that with **Global & User Variables** and **Webhooks** to run feature flags and send real-time Discord or Slack alerts.`
  },
  {
    slug: 'ai-generated-authentication-security-risk',
    category: 'BUSINESS',
    read_time: '8 MIN READ',
    title: 'Why AI-Generated Authentication Systems Are A Security Risk',
    excerpt:
      'A closer look at the security risks of relying on ad-hoc, AI-generated authentication code — and how standardized access controls keep your software protected.',
    author: 'Security Research Team',
    published_at: '2026-10-29',
    content: `## Speed without invariants is brittle

Code assistants make it effortless to scaffold a login endpoint in thirty seconds. Unfortunately, authentication fails at the *edges*: race conditions during license redemption, non-constant-time secret comparisons, leaked admin credentials inside desktop clients, and missing session revocation paths.

## Five common failure modes

1. **Client-side enforcement only** — Checking a boolean flag in the client without server-verified signed responses invites trivial patching.
2. **Double-redemption race conditions** — Reading a license key row, waiting, and marking it used in a separate query lets two concurrent requests redeem one key. Row-level locking (\`SELECT ... FOR UPDATE\`) inside Postgres transactions eliminates this bug.
3. **Unbounded secrets in distributed apps** — Putting seller or admin API keys into desktop binaries gives anyone full write access to your license database.
4. **Missing revocation and audit trails** — When a key leaks on a forum, you need instant session termination, HWID resets, and event logs showing exactly which IP and device used it.
5. **Unprotected webhook and file routes** — Unauthenticated downloads or naive URL fetching expose internal files and metadata endpoints.

## What we enforce by default

**ADAM CORP KEY AUTH** separates public client credentials (\`name\`, \`ownerid\`, \`ver\`) from privileged **Seller API** keys, hashes every password with salted \`bcryptjs\`, uses \`timingSafeEqual\` for key checks, signs API responses with HMAC-SHA256, and wraps key redemption inside atomic Postgres transactions.`
  },
  {
    slug: 'discord-telegram-bot-integration',
    category: 'TUTORIAL',
    read_time: '2 MIN READ',
    title: 'How to integrate Discord and Telegram Bots',
    excerpt:
      'Learn how to connect your ADAM CORP KEY AUTH application to Discord webhooks and Telegram alerts so your team tracks logins, activations, and bans in real time.',
    author: 'ADAM CORP Developer Relations',
    published_at: '2026-10-12',
    content: `## Real-time operational visibility

Your team should not have to refresh a dashboard to know when a license key is redeemed, a device lock fails, or a user gets banned. Connect your application to **Discord** or **Telegram** through the **Webhooks & Bots** panel.

## Configure an outbound webhook

1. Open **Dashboard → Webhooks & Bots**.
2. Click **Add Webhook** and paste your HTTPS endpoint (or Discord webhook URL).
3. Select the events you want to subscribe to: \`login\`, \`register\`, \`license_redeem\`, \`ban\`, or \`session_revoke\`.
4. Optionally add a **Webhook Secret** so your receiver can verify the \`X-AdamCorp-Signature: sha256=...\` HMAC header.
5. Click **Send Test Payload** and inspect the HTTP status code and response snippet right in the delivery log.

## Automation with the Seller API

Pair outbound alerts with inbound bot commands powered by \`/api/seller/\`:

\`\`\`bash
curl "https://your-app.vercel.app/api/seller/?sellerkey=YOUR_SELLER_KEY&type=add&amount=1&expiry=30&sub=Professional"
\`\`\`

This lets trusted moderators or automated checkout bots generate keys, reset HWIDs, and check user status without exposing dashboard owner credentials.`
  }
];

let _seedPromise = null;

export async function ensureDatabaseReady() {
  if (!_seedPromise) {
    _seedPromise = (async () => {
      await ensureSchema();
      await seedDatabase();
    })().catch((err) => {
      _seedPromise = null;
      throw err;
    });
  }
  return _seedPromise;
}

async function ensureDemoTeamAccounts() {
  const owner = await queryOne("SELECT id, owner_id FROM accounts WHERE LOWER(email) = 'demo@adamcorp.dev'");
  if (!owner) return;

  const demoApp = await queryOne(
    "SELECT id FROM applications WHERE account_id = $1 AND name = 'AdamGuard Desktop'",
    [owner.id]
  );
  if (!demoApp) return;

  const demoTeam = [
    {
      email: 'ops@adamcorp.dev',
      username: 'priya.manager',
      display_name: 'Priya Nair',
      role: 'manager',
      password: 'Manager2026!',
      ownerId: 'TMOPS9X4K2',
      key_quota: 500,
      keys_used: 42
    },
    {
      email: 'reseller@adamcorp.dev',
      username: 'northstar.reseller',
      display_name: 'Northstar Digital',
      role: 'reseller',
      password: 'Reseller2026!',
      ownerId: 'TMRSL7P2M8',
      key_quota: 250,
      keys_used: 88
    }
  ];

  for (const member of demoTeam) {
    let acc = await queryOne('SELECT id FROM accounts WHERE LOWER(email) = $1', [member.email]);
    if (!acc) {
      const hash = bcrypt.hashSync(member.password, 10);
      acc = await queryOne(
        `INSERT INTO accounts (email, username, password_hash, role, plan, billing_cycle, owner_id, parent_account_id)
         VALUES ($1, $2, $3, $4, 'tester', 'yearly', $5, $6)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [member.email, member.username, hash, member.role, member.ownerId, owner.id]
      );
      if (!acc) acc = await queryOne('SELECT id FROM accounts WHERE LOWER(email) = $1', [member.email]);
    }

    const existingRow = await queryOne(
      'SELECT id, member_account_id FROM team_members WHERE app_id = $1 AND LOWER(email) = $2',
      [demoApp.id, member.email]
    );
    if (!existingRow) {
      await query(
        `INSERT INTO team_members (app_id, member_account_id, email, display_name, role, key_quota, keys_used, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
         ON CONFLICT (app_id, email) DO NOTHING`,
        [demoApp.id, acc.id, member.email, member.display_name, member.role, member.key_quota, member.keys_used]
      );
    } else if (!existingRow.member_account_id) {
      await query(
        'UPDATE team_members SET member_account_id = $1 WHERE id = $2',
        [acc.id, existingRow.id]
      );
    }

    if (member.role === 'reseller') {
      await query(
        `UPDATE licenses
         SET created_by_account_id = $1
         WHERE app_id = $2 AND created_by = $3 AND created_by_account_id IS NULL`,
        [acc.id, demoApp.id, member.email]
      );
    }
  }
}

const NEW_ADMIN = {
  full_name: 'ADAM CORP',
  email: 'adamcorporation26@gmail.com',
  username: 'ADAM CORP ADMIN',
  role: 'owner',
  password: 'AdamCorp@1290'
};

async function ensureOwnerAdminAccount() {
  const newEmail = NEW_ADMIN.email.toLowerCase();
  const existingNew = await queryOne('SELECT id, owner_id FROM accounts WHERE LOWER(email) = $1', [newEmail]);
  const oldOwner = await queryOne(
    "SELECT id, owner_id FROM accounts WHERE LOWER(email) IN ('admin@adamcorp.dev', 'demo@adamcorp.dev') AND role = 'owner' ORDER BY id ASC LIMIT 1"
  );

  if (oldOwner && !existingNew) {
    // Replace old admin account in-place so all apps, keys, users, logs, and client links stay intact
    const passwordHash = bcrypt.hashSync(NEW_ADMIN.password, 10);
    await query(
      `UPDATE accounts
       SET full_name = $1, email = $2, username = $3, password_hash = $4, role = 'owner',
           totp_secret = '', totp_enabled = 0, disabled = 0, updated_at = NOW()
       WHERE id = $5`,
      [NEW_ADMIN.full_name, newEmail, NEW_ADMIN.username, passwordHash, oldOwner.id]
    );
    return;
  }

  if (oldOwner && existingNew && oldOwner.id !== existingNew.id) {
    // Reassign apps & client ownership to the new admin account, then remove old admin row
    await query('UPDATE applications SET account_id = $1, owner_id = $2 WHERE account_id = $3', [
      existingNew.id,
      existingNew.owner_id,
      oldOwner.id
    ]);
    await query('UPDATE accounts SET parent_account_id = $1 WHERE parent_account_id = $2', [
      existingNew.id,
      oldOwner.id
    ]);
    await query('DELETE FROM accounts WHERE id = $1', [oldOwner.id]);
  }
}

export async function seedDatabase() {
  // Always ensure blog posts exist
  const postCountRow = await queryOne('SELECT COUNT(*)::int AS c FROM blog_posts');
  if ((postCountRow?.c || 0) === 0) {
    for (const post of BLOG_ARTICLES) {
      await query(
        `INSERT INTO blog_posts (slug, category, read_time, title, excerpt, content, author, published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (slug) DO NOTHING`,
        [post.slug, post.category, post.read_time, post.title, post.excerpt, post.content, post.author, post.published_at]
      );
    }
  }

  // Only seed demo account & sample app on fresh DB
  const accCountRow = await queryOne('SELECT COUNT(*)::int AS c FROM accounts');
  if ((accCountRow?.c || 0) > 0) {
    await ensureOwnerAdminAccount();
    return;
  }

  const ownerId = 'ADAM9X4K2P';
  const passwordHash = bcrypt.hashSync(NEW_ADMIN.password, 10);
  const accRow = await queryOne(
    `INSERT INTO accounts (email, username, full_name, password_hash, role, plan, billing_cycle, owner_id, totp_secret, totp_enabled)
     VALUES ($1, $2, $3, $4, 'owner', 'developer', 'yearly', $5, '', 0)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [NEW_ADMIN.email, NEW_ADMIN.username, NEW_ADMIN.full_name, passwordHash, ownerId]
  );
  if (!accRow) return; // Concurrent seed won race
  const accountId = accRow.id;

  const appRow = await queryOne(
    `INSERT INTO applications (account_id, name, owner_id, secret, seller_key, version, hwid_lock, hash_check, expected_hash, download_url)
     VALUES ($1, $2, $3, $4, $5, '1.0', 1, 0, '', 'https://downloads.adamcorp.dev/adamguard-1.0.zip')
     RETURNING id`,
    [accountId, 'AdamGuard Desktop', ownerId, randomSecret(), `ac_sell_${randomToken(18)}`]
  );
  const appId = appRow.id;

  await query(
    `INSERT INTO applications (account_id, name, owner_id, secret, seller_key, version, paused, hwid_lock)
     VALUES ($1, $2, $3, $4, $5, '0.9', 0, 1)`,
    [accountId, 'AdamCLI Internal', ownerId, randomSecret(), `ac_sell_${randomToken(18)}`]
  );

  // Subscriptions
  await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, $3, $4)', [appId, 'default', 1, 'Standard entry access tier']);
  await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, $3, $4)', [appId, 'Professional', 2, 'Full desktop suite + priority updates']);
  await query('INSERT INTO subscriptions (app_id, name, level, description) VALUES ($1, $2, $3, $4)', [appId, 'Enterprise', 3, 'Multi-seat org controls & API webhooks']);

  // Sample end-users
  const userPass = bcrypt.hashSync('UserPass123!', 10);
  const addDaysIso = (d) => new Date(Date.now() + d * 86400 * 1000).toISOString();

  const u1 = (await queryOne(
    `INSERT INTO app_users (app_id, username, email, password_hash, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [appId, 'alex.dev', 'alex@example.com', userPass, 'S-1-5-21-8F2A-91BC-E043', '192.0.2.14', 'Professional', 2, addDaysIso(24), 0, '', addDaysIso(-0.02)]
  )).id;
  const u2 = (await queryOne(
    `INSERT INTO app_users (app_id, username, email, password_hash, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [appId, 'marcus.ops', 'marcus@example.com', userPass, 'S-1-5-21-4D19-7A02-B81C', '198.51.100.42', 'Enterprise', 3, addDaysIso(180), 0, '', addDaysIso(-0.15)]
  )).id;
  const u3 = (await queryOne(
    `INSERT INTO app_users (app_id, username, email, password_hash, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [appId, 'elena.r', 'elena@example.com', userPass, 'S-1-5-21-9C44-3F10-6A22', '203.0.113.88', 'default', 1, addDaysIso(6), 0, '', addDaysIso(-1.2)]
  )).id;
  await query(
    `INSERT INTO app_users (app_id, username, email, password_hash, hwid, ip, subscription, level, expires_at, banned, ban_reason, last_login)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [appId, 'revoked.bot', 'bot@example.com', userPass, 'S-1-5-21-DEAD-0001-BAD0', '198.51.100.201', 'default', 1, addDaysIso(-3), 1, 'Automated credential stuffing detected', addDaysIso(-4)]
  );

  // Sample licenses
  const licRows = [
    ['ADAM-PRO9-8F2A-4K7L', 'Professional', 2, 30 * 86400, 'used', 'alex.dev', addDaysIso(-6), addDaysIso(24), 'Launch promo batch', 'admin'],
    ['ADAM-ENT1-X99M-2Q8P', 'Enterprise', 3, 365 * 86400, 'used', 'marcus.ops', addDaysIso(-185), addDaysIso(180), 'Annual enterprise seat', 'admin'],
    ['ADAM-DEMO-2026-KEY1', 'Professional', 2, 30 * 86400, 'unused', null, null, null, 'Ready-to-test demo key', 'admin'],
    ['ADAM-LIFE-77AA-99ZZ', 'Enterprise', 3, 0, 'unused', null, null, null, 'Lifetime VIP license', 'admin'],
    ['ADAM-EXPD-1122-3344', 'default', 1, 7 * 86400, 'expired', 'old.user', addDaysIso(-20), addDaysIso(-13), 'Trial expired', 'admin']
  ];
  for (let i = 0; i < 4; i++) {
    licRows.push([generateMaskedKey('ADAM-****-****-****'), i % 2 === 0 ? 'Professional' : 'default', i % 2 === 0 ? 2 : 1, 30 * 86400, 'unused', null, null, null, 'Q4 reseller batch', 'reseller@adamcorp.dev']);
  }
  for (const r of licRows) {
    await query(
      `INSERT INTO licenses (app_id, key_value, subscription, level, duration_seconds, status, used_by, used_at, expires_at, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [appId, ...r]
    );
  }

  // Active sessions
  await query(
    `INSERT INTO sessions (session_id, app_id, user_id, username, ip, hwid, client_version, validated, last_seen, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, '1.0', 1, NOW(), $7)`,
    [`sess_${randomToken(12)}`, appId, u1, 'alex.dev', '192.0.2.14', 'S-1-5-21-8F2A-91BC-E043', addDaysIso(1)]
  );
  await query(
    `INSERT INTO sessions (session_id, app_id, user_id, username, ip, hwid, client_version, validated, last_seen, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, '1.0', 1, NOW(), $7)`,
    [`sess_${randomToken(12)}`, appId, u2, 'marcus.ops', '198.51.100.42', 'S-1-5-21-4D19-7A02-B81C', addDaysIso(1)]
  );
  await query(
    `INSERT INTO sessions (session_id, app_id, user_id, username, ip, hwid, client_version, validated, last_seen, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, '1.0', 1, NOW(), $7)`,
    [`sess_${randomToken(12)}`, appId, u3, 'elena.r', '203.0.113.88', 'S-1-5-21-9C44-3F10-6A22', addDaysIso(1)]
  );

  // Access tokens
  await query(
    `INSERT INTO tokens (app_id, user_id, username, token_value, label, last_used)
     VALUES ($1, $2, $3, $4, $5, NOW() - INTERVAL '12 minutes')`,
    [appId, u1, 'alex.dev', 'ACTK-8F2A-91BC-E043', 'Primary Desktop Token']
  );
  await query(
    `INSERT INTO tokens (app_id, user_id, username, token_value, label, last_used)
     VALUES ($1, $2, $3, $4, $5, NOW() - INTERVAL '2 hours')`,
    [appId, u2, 'marcus.ops', generateAccessToken(), 'CI Build Agent Token']
  );

  // Global & user vars
  const gVars = [
    ['app.message', 'Welcome to AdamGuard v1.0 — all systems nominal.', 0],
    ['app.motd', 'Release 1.0.4 patch notes are live in the portal.', 1],
    ['api.endpoint', 'https://api.adamcorp.dev/v2', 1],
    ['feature.telemetry', 'enabled', 1]
  ];
  for (const [k, v, auth] of gVars) {
    await query('INSERT INTO global_vars (app_id, var_key, var_value, authenticated) VALUES ($1, $2, $3, $4)', [appId, k, v, auth]);
  }
  await query('INSERT INTO user_vars (app_id, user_id, username, var_key, var_value) VALUES ($1, $2, $3, $4, $5)', [appId, u1, 'alex.dev', 'user.preference', 'dark-compact']);
  await query('INSERT INTO user_vars (app_id, user_id, username, var_key, var_value) VALUES ($1, $2, $3, $4, $5)', [appId, u2, 'marcus.ops', 'region.cluster', 'ap-south-1']);

  // File metadata
  await query(
    `INSERT INTO files (file_id, app_id, name, external_url, mime_type, size_bytes, authenticated, downloads)
     VALUES ($1, $2, $3, $4, $5, $6, 1, 148)`,
    ['FILE-94K2L8', appId, 'adamguard-patch-notes.pdf', 'https://example.com/adamguard-patch-notes.pdf', 'application/pdf', 284120]
  );

  // Webhook
  await query(
    `INSERT INTO webhooks (app_id, name, url, events, secret, active, last_status, last_triggered)
     VALUES ($1, $2, $3, $4, $5, 1, 200, NOW() - INTERVAL '18 minutes')`,
    [appId, 'Discord Ops Alerts', 'https://httpbin.org/post', JSON.stringify(['login', 'register', 'license_redeem', 'ban', 'session_revoke']), `whsec_${randomToken(12)}`]
  );

  // Access rules
  await query('INSERT INTO access_rules (app_id, rule_type, match_kind, value, reason) VALUES ($1, $2, $3, $4, $5)', [appId, 'blacklist', 'ip', '198.51.100.201', 'Repeated failed login attempts']);
  await query('INSERT INTO access_rules (app_id, rule_type, match_kind, value, reason) VALUES ($1, $2, $3, $4, $5)', [appId, 'blacklist', 'hwid', 'S-1-5-21-DEAD-0001-BAD0', 'Associated with revoked bot account']);
  await query('INSERT INTO access_rules (app_id, rule_type, match_kind, value, reason) VALUES ($1, $2, $3, $4, $5)', [appId, 'whitelist', 'ip', '127.0.0.1', 'Local development testing']);

  // Chatrooms & messages
  await query('INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, 3)', [appId, 'general']);
  await query('INSERT INTO chatrooms (app_id, name, delay_seconds) VALUES ($1, $2, 10)', [appId, 'announcements']);
  await query('INSERT INTO chat_messages (app_id, channel, author, message, is_admin, created_at) VALUES ($1, $2, $3, $4, $5, $6)', [appId, 'general', 'alex.dev', 'Anyone online? Just switched over to AdamGuard v1.0.', 0, addDaysIso(-0.08)]);
  await query('INSERT INTO chat_messages (app_id, channel, author, message, is_admin, created_at) VALUES ($1, $2, $3, $4, $5, $6)', [appId, 'general', 'admin', 'Right here. API latency is holding steady under 24ms.', 1, addDaysIso(-0.07)]);
  await query('INSERT INTO chat_messages (app_id, channel, author, message, is_admin, created_at) VALUES ($1, $2, $3, $4, $5, $6)', [appId, 'announcements', 'admin', 'Scheduled key rotation window completed with zero downtime.', 1, addDaysIso(-0.5)]);

  // Team + real team login accounts
  await ensureDemoTeamAccounts();

  // Logs
  const logRows = [
    ['login.success', 'info', 'alex.dev', '192.0.2.14', 'Authenticated session established (HWID matched)', '{"tier":"Professional"}', addDaysIso(-0.02)],
    ['license.redeem', 'info', 'marcus.ops', '198.51.100.42', 'Redeemed ADAM-ENT1-X99M-2Q8P for Enterprise (365d)', '{"level":3}', addDaysIso(-0.1)],
    ['security.ban', 'security', 'revoked.bot', '198.51.100.201', 'Blocked IP and HWID after failed credential burst', '{"attempts":19}', addDaysIso(-0.3)],
    ['webhook.sent', 'info', 'system', '127.0.0.1', 'Delivered license_redeem event to Discord Ops Alerts (200 OK)', '{"ms":142}', addDaysIso(-0.1)],
    ['session.init', 'info', 'elena.r', '203.0.113.88', 'Initialized API v1.3 session for AdamGuard Desktop', '{"ver":"1.0"}', addDaysIso(-0.6)]
  ];
  for (const r of logRows) {
    await query('INSERT INTO logs (app_id, event, level, username, ip, message, meta, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [appId, ...r]);
  }

  // Seed 7 days of API requests
  const actions = ['init', 'login', 'license', 'check', 'var', 'log'];
  for (let d = 6; d >= 0; d--) {
    const count = 8 + ((d * 5 + 3) % 14);
    for (let i = 0; i < count; i++) {
      const ts = new Date(Date.now() - d * 86400 * 1000 - i * 1800 * 1000).toISOString();
      await query('INSERT INTO api_requests (app_id, action, success, created_at) VALUES ($1, $2, $3, $4)', [appId, actions[(i + d) % actions.length], i % 9 === 0 ? 0 : 1, ts]);
    }
  }
}
