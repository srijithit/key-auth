import { Pool } from '@neondatabase/serverless';
import { attachDatabasePool } from '@vercel/functions';
import { getDatabaseUrl } from './config.js';

let _pool = null;
let _schemaPromise = null;

// Lazy pool initialization so module import never fails at build time
export function getPool() {
  if (!_pool) {
    const connectionString = getDatabaseUrl();
    if (!connectionString) {
      throw new Error('DATABASE_URL (or POSTGRES_URL) environment variable is not set.');
    }
    _pool = new Pool({
      connectionString,
      max: 10
    });
    try {
      attachDatabasePool(_pool);
    } catch {
      // Safe outside Vercel Fluid Compute runtime
    }
  }
  return _pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function queryOne(text, params = []) {
  const res = await getPool().query(text, params);
  return res.rows[0] || null;
}

export async function queryAll(text, params = []) {
  const res = await getPool().query(text, params);
  return res.rows;
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS accounts (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner',
    plan TEXT NOT NULL DEFAULT 'tester',
    billing_cycle TEXT NOT NULL DEFAULT 'yearly',
    owner_id TEXT NOT NULL UNIQUE,
    parent_account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_email_lower ON accounts (LOWER(email));

  CREATE TABLE IF NOT EXISTS applications (
    id SERIAL PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    secret TEXT NOT NULL,
    seller_key TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT '1.0',
    paused INTEGER NOT NULL DEFAULT 0,
    hwid_lock INTEGER NOT NULL DEFAULT 1,
    hash_check INTEGER NOT NULL DEFAULT 0,
    expected_hash TEXT NOT NULL DEFAULT '',
    force_2fa INTEGER NOT NULL DEFAULT 0,
    token_required INTEGER NOT NULL DEFAULT 0,
    vpn_block INTEGER NOT NULL DEFAULT 0,
    download_url TEXT NOT NULL DEFAULT '',
    discord_webhook_url TEXT NOT NULL DEFAULT '',
    telegram_bot_token TEXT NOT NULL DEFAULT '',
    telegram_chat_id TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(owner_id, name)
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, name)
  );

  CREATE TABLE IF NOT EXISTS licenses (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    key_value TEXT NOT NULL,
    subscription TEXT NOT NULL DEFAULT 'default',
    level INTEGER NOT NULL DEFAULT 1,
    duration_seconds INTEGER NOT NULL DEFAULT 2592000,
    status TEXT NOT NULL DEFAULT 'unused',
    used_by TEXT,
    used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    note TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'dashboard',
    created_by_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, key_value)
  );

  CREATE TABLE IF NOT EXISTS app_users (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    hwid TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    subscription TEXT NOT NULL DEFAULT 'default',
    level INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ,
    banned INTEGER NOT NULL DEFAULT 0,
    ban_reason TEXT NOT NULL DEFAULT '',
    two_fa_enabled INTEGER NOT NULL DEFAULT 0,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, username)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    session_id TEXT NOT NULL UNIQUE,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES app_users(id) ON DELETE CASCADE,
    username TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    hwid TEXT NOT NULL DEFAULT '',
    client_version TEXT NOT NULL DEFAULT '1.0',
    validated INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tokens (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
    username TEXT NOT NULL DEFAULT '',
    token_value TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL DEFAULT 'Client Token',
    revoked INTEGER NOT NULL DEFAULT 0,
    last_used TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS global_vars (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    var_key TEXT NOT NULL,
    var_value TEXT NOT NULL DEFAULT '',
    authenticated INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, var_key)
  );

  CREATE TABLE IF NOT EXISTS user_vars (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    var_key TEXT NOT NULL,
    var_value TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, user_id, var_key)
  );

  CREATE TABLE IF NOT EXISTS files (
    id SERIAL PRIMARY KEY,
    file_id TEXT NOT NULL UNIQUE,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    storage_name TEXT NOT NULL DEFAULT '',
    external_url TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    size_bytes INTEGER NOT NULL DEFAULT 0,
    authenticated INTEGER NOT NULL DEFAULT 1,
    downloads INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS webhooks (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    events TEXT NOT NULL DEFAULT '["login","register","license_redeem","ban"]',
    secret TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    last_status INTEGER,
    last_triggered TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id SERIAL PRIMARY KEY,
    webhook_id INTEGER NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    event TEXT NOT NULL,
    payload TEXT NOT NULL,
    status_code INTEGER,
    response_text TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS access_rules (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    rule_type TEXT NOT NULL CHECK(rule_type IN ('blacklist','whitelist')),
    match_kind TEXT NOT NULL CHECK(match_kind IN ('ip','hwid','asn','country')),
    value TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, rule_type, match_kind, value)
  );

  CREATE TABLE IF NOT EXISTS chatrooms (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    delay_seconds INTEGER NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, name)
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    channel TEXT NOT NULL DEFAULT 'general',
    author TEXT NOT NULL,
    message TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS logs (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    event TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',
    username TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    meta TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    member_account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('manager','reseller')),
    key_quota INTEGER NOT NULL DEFAULT 100,
    keys_used INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(app_id, email)
  );

  CREATE TABLE IF NOT EXISTS api_requests (
    id SERIAL PRIMARY KEY,
    app_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    success INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS blog_posts (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    read_time TEXT NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT 'ADAM CORP Engineering',
    published_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_apps_account ON applications(account_id);
  CREATE INDEX IF NOT EXISTS idx_licenses_app ON licenses(app_id, status);
  CREATE INDEX IF NOT EXISTS idx_users_app ON app_users(app_id, username);
  CREATE INDEX IF NOT EXISTS idx_sessions_app ON sessions(app_id, expires_at);
  CREATE INDEX IF NOT EXISTS idx_logs_app ON logs(app_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_api_requests_app ON api_requests(app_id, created_at);

  -- Safe forward migrations for existing databases
  ALTER TABLE accounts ADD COLUMN IF NOT EXISTS parent_account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE;
  ALTER TABLE licenses ADD COLUMN IF NOT EXISTS created_by_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
  ALTER TABLE team_members ADD COLUMN IF NOT EXISTS member_account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE;

  CREATE INDEX IF NOT EXISTS idx_licenses_creator ON licenses(app_id, created_by_account_id);
  CREATE INDEX IF NOT EXISTS idx_team_members_account ON team_members(member_account_id);
  CREATE INDEX IF NOT EXISTS idx_team_members_email_lower ON team_members(LOWER(email));
`;

export async function ensureSchema() {
  if (!_schemaPromise) {
    _schemaPromise = (async () => {
      await query(SCHEMA_SQL);
    })().catch((err) => {
      _schemaPromise = null;
      throw err;
    });
  }
  return _schemaPromise;
}

export async function logEvent(appId, { event, level = 'info', username = '', ip = '', message = '', meta = {} }) {
  try {
    await query(
      `INSERT INTO logs (app_id, event, level, username, ip, message, meta)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [appId, event, level, username, ip, message, JSON.stringify(meta || {})]
    );
  } catch (err) {
    console.error('logEvent error:', err.message);
  }
}

export async function trackApiRequest(appId, action, success = true) {
  try {
    await query(
      `INSERT INTO api_requests (app_id, action, success) VALUES ($1, $2, $3)`,
      [appId, action, success ? 1 : 0]
    );
  } catch {
    // Non-fatal metric tracking
  }
}
