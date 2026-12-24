import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.TEST_BASE_URL || 'http://127.0.0.1:4100').replace(/\/$/, '');

test('health endpoint reports connected database and blob storage', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.equal(data.brand, 'ADAM CORP KEY AUTH');
  assert.equal(data.database, 'connected');
  assert.equal(data.blob, 'configured');
});

test('demo login, license generation, full v1.3 lifecycle, and cleanup', async () => {
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'adamcorporation26@gmail.com', password: 'AdamCorp@1290' })
  });
  assert.equal(loginRes.status, 200);
  const { token, account } = await loginRes.json();
  assert.ok(token);
  assert.equal(account.owner_id, 'ADAM9X4K2P');

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const appsRes = await fetch(`${BASE}/api/dashboard/apps`, { headers: authHeaders });
  assert.equal(appsRes.status, 200);
  const { apps } = await appsRes.json();
  const app = apps.find((a) => a.name === 'AdamGuard Desktop');
  assert.ok(app);

  // Create a temporary license key
  const genRes = await fetch(`${BASE}/api/dashboard/apps/${app.id}/licenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ amount: 1, mask: 'SMOKE-****-****', subscription: 'Professional', level: 2, durationDays: 30, note: 'Automated smoke test' })
  });
  assert.equal(genRes.status, 201);
  const { licenses } = await genRes.json();
  const testLic = licenses[0];
  const smokeUser = `smoke_${Date.now()}`;

  // Client API init
  const initRes = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'init', name: app.name, ownerid: app.owner_id, ver: app.version })
  });
  assert.equal(initRes.status, 200);
  assert.ok(initRes.headers.get('x-adamcorp-signature'));
  const sid = (await initRes.json()).sessionid;
  assert.ok(sid);

  // Register using generated key
  const regRes = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'register',
      name: app.name,
      ownerid: app.owner_id,
      sessionid: sid,
      username: smokeUser,
      pass: 'Secret123!',
      key: testLic.key_value,
      hwid: 'HWID-SMOKE-001'
    })
  });
  assert.equal(regRes.status, 200);

  // Double-redemption must fail (409)
  const dupRes = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'register',
      name: app.name,
      ownerid: app.owner_id,
      sessionid: sid,
      username: `${smokeUser}_dup`,
      pass: 'Secret123!',
      key: testLic.key_value,
      hwid: 'HWID-SMOKE-002'
    })
  });
  assert.equal(dupRes.status, 409);

  // HWID mismatch must fail (403)
  const badHwidRes = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'login',
      name: app.name,
      ownerid: app.owner_id,
      sessionid: sid,
      username: smokeUser,
      pass: 'Secret123!',
      hwid: 'HWID-WRONG-999'
    })
  });
  assert.equal(badHwidRes.status, 403);

  // Logout & verify invalidation
  const logoutRes = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'logout', name: app.name, ownerid: app.owner_id, sessionid: sid })
  });
  assert.equal(logoutRes.status, 200);

  const checkAfter = await fetch(`${BASE}/api/1.3/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'check', name: app.name, ownerid: app.owner_id, sessionid: sid })
  });
  assert.equal(checkAfter.status, 401);

  // Clean up test user & license
  const usersRes = await fetch(`${BASE}/api/dashboard/apps/${app.id}/users?q=${smokeUser}`, { headers: authHeaders });
  const createdUser = (await usersRes.json()).users.find((u) => u.username === smokeUser);
  if (createdUser) {
    await fetch(`${BASE}/api/dashboard/apps/${app.id}/users/${createdUser.id}`, { method: 'DELETE', headers: authHeaders });
  }
  await fetch(`${BASE}/api/dashboard/apps/${app.id}/licenses/${testLic.id}`, { method: 'DELETE', headers: authHeaders });
});

test('seller API rejects invalid key', async () => {
  const badRes = await fetch(`${BASE}/api/seller/?sellerkey=invalid&type=fetchallkeys`);
  assert.equal(badRes.status, 401);
});

test('blog public endpoint serves seeded articles', async () => {
  const res = await fetch(`${BASE}/api/public/blog`);
  assert.equal(res.status, 200);
  const { posts } = await res.json();
  assert.ok(posts.length >= 3);
});
