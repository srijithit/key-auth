import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = (process.env.TEST_BASE_URL || 'http://127.0.0.1:4100').replace(/\/$/, '');

async function loginAs(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  return { res, data: await res.json() };
}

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
  const { res: loginRes, data: loginData } = await loginAs('demo@adamcorp.dev', 'AdamCorp2026!');
  assert.equal(loginRes.status, 200);
  const { token, account } = loginData;
  assert.ok(token);
  assert.equal(account.owner_id, 'ADAM9X4K2P');

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const appsRes = await fetch(`${BASE}/api/dashboard/apps`, { headers: authHeaders });
  assert.equal(appsRes.status, 200);
  const { apps } = await appsRes.json();
  const app = apps.find((a) => a.name === 'AdamGuard Desktop') || apps[0];
  assert.ok(app);

  // Create a temporary license key
  const genRes = await fetch(`${BASE}/api/dashboard/apps/${app.id}/licenses`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ amount: 1, mask: 'SMOKE-****-****', subscription: 'default', level: 1, durationDays: 30, note: 'Automated smoke test' })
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

  try {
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
  } finally {
    const usersRes = await fetch(`${BASE}/api/dashboard/apps/${app.id}/users?q=${smokeUser}`, { headers: authHeaders });
    const createdUser = (await usersRes.json()).users?.find((u) => u.username === smokeUser);
    if (createdUser) {
      await fetch(`${BASE}/api/dashboard/apps/${app.id}/users/${createdUser.id}`, { method: 'DELETE', headers: authHeaders });
    }
    await fetch(`${BASE}/api/dashboard/apps/${app.id}/licenses/${testLic.id}`, { method: 'DELETE', headers: authHeaders });
  }
});

test('multi-user team login, RBAC enforcement, app scoping, and key quotas', async () => {
  const { res: ownerRes, data: ownerData } = await loginAs('demo@adamcorp.dev', 'AdamCorp2026!');
  assert.equal(ownerRes.status, 200);
  const ownerH = { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerData.token}` };
  const ownerApps = (await (await fetch(`${BASE}/api/dashboard/apps`, { headers: ownerH })).json()).apps;
  assert.ok(ownerApps.length >= 2, 'Expected at least 2 apps for isolation check');
  const mainApp = ownerApps[0];
  const otherApp = ownerApps[1];
  assert.ok(mainApp.secret);

  const stamp = Date.now();
  const mgrEmail = `qa_mgr_${stamp}@adamcorp.dev`;
  const mgrPass = 'QaManager99!';
  const rslEmail = `qa_rsl_${stamp}@adamcorp.dev`;
  const rslPass = 'QaReseller99!';

  // Owner creates temporary Manager & Reseller assigned strictly to mainApp
  const mgrAdd = await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team`, {
    method: 'POST',
    headers: ownerH,
    body: JSON.stringify({ display_name: 'QA Manager', email: mgrEmail, password: mgrPass, role: 'manager', key_quota: 5 })
  });
  assert.equal(mgrAdd.status, 201);
  const mgrMember = (await mgrAdd.json()).member;

  const rslAdd = await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team`, {
    method: 'POST',
    headers: ownerH,
    body: JSON.stringify({ display_name: 'QA Reseller', email: rslEmail, password: rslPass, role: 'reseller', key_quota: 2 })
  });
  assert.equal(rslAdd.status, 201);
  const rslJson = await rslAdd.json();
  assert.equal(rslJson.createdLogin, true);
  const rslMember = rslJson.member;

  const createdKeyIds = [];
  try {
    // 1. Manager login & permission boundary checks
    const { res: mgrRes, data: mgrData } = await loginAs(mgrEmail, mgrPass);
    assert.equal(mgrRes.status, 200);
    assert.equal(mgrData.account.role, 'manager');
    const mgrH = { 'Content-Type': 'application/json', Authorization: `Bearer ${mgrData.token}` };

    const mgrApps = (await (await fetch(`${BASE}/api/dashboard/apps`, { headers: mgrH })).json()).apps;
    assert.equal(mgrApps.length, 1);
    assert.equal(mgrApps[0].id, mainApp.id);
    assert.equal(mgrApps[0].secret, null);
    assert.equal(mgrApps[0].seller_key, null);

    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/sessions`, { headers: mgrH })).status, 200);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/logs`, { headers: mgrH })).status, 200);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/webhooks`, { headers: mgrH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team`, { headers: mgrH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/logs`, { method: 'DELETE', headers: mgrH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${otherApp.id}/overview`, { headers: mgrH })).status, 404);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps`, { method: 'POST', headers: mgrH, body: JSON.stringify({ name: 'HackApp' }) })).status, 403);
    assert.equal((await fetch(`${BASE}/api/auth/plan`, { method: 'PATCH', headers: mgrH, body: JSON.stringify({ plan: 'seller' }) })).status, 403);

    // 2. Reseller login, app scoping, secret stripping, and strict quota checks
    const { res: rslRes, data: rslData } = await loginAs(rslEmail, rslPass);
    assert.equal(rslRes.status, 200);
    assert.equal(rslData.account.role, 'reseller');
    const rslH = { 'Content-Type': 'application/json', Authorization: `Bearer ${rslData.token}` };

    const rslApps = (await (await fetch(`${BASE}/api/dashboard/apps`, { headers: rslH })).json()).apps;
    assert.equal(rslApps.length, 1);
    assert.equal(rslApps[0].id, mainApp.id);
    assert.equal(rslApps[0].secret, null);
    assert.equal(rslApps[0].seller_key, null);

    // Forbidden endpoints for reseller
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/sessions`, { headers: rslH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/logs`, { headers: rslH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/tokens`, { headers: rslH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team`, { headers: rslH })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${otherApp.id}/licenses`, { headers: rslH })).status, 404);

    // Generate 2 keys (hits exact quota)
    const genOk = await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses`, {
      method: 'POST',
      headers: rslH,
      body: JSON.stringify({ amount: 2, mask: 'RSLQA-****-****', subscription: 'default', level: 1, durationDays: 7 })
    });
    assert.equal(genOk.status, 201);
    const genOkJson = await genOk.json();
    createdKeyIds.push(...genOkJson.licenses.map((l) => l.id));
    assert.equal(genOkJson.quota.used, 2);
    assert.equal(genOkJson.quota.remaining, 0);

    // 3rd key must fail quota enforcement
    const genFail = await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses`, {
      method: 'POST',
      headers: rslH,
      body: JSON.stringify({ amount: 1, mask: 'RSLQA-****-****', subscription: 'default', level: 1, durationDays: 7 })
    });
    assert.equal(genFail.status, 403);

    // Reseller sees ONLY their own 2 keys
    const myKeys = (await (await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses`, { headers: rslH })).json()).licenses;
    assert.equal(myKeys.length, 2);

    // Reseller cannot extend or delete keys
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses/${createdKeyIds[0]}`, {
      method: 'PATCH',
      headers: rslH,
      body: JSON.stringify({ action: 'extend', days: 30 })
    })).status, 403);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses/${createdKeyIds[0]}`, {
      method: 'DELETE',
      headers: rslH
    })).status, 403);

    // Owner suspends reseller -> reseller is locked out immediately
    const susp = await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team/${rslMember.id}`, {
      method: 'PATCH',
      headers: ownerH,
      body: JSON.stringify({ status: 'suspended' })
    });
    assert.equal(susp.status, 200);
    assert.equal((await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses`, { headers: rslH })).status, 403);
    const { res: relog } = await loginAs(rslEmail, rslPass);
    assert.equal(relog.status, 403);
  } finally {
    for (const id of createdKeyIds) {
      await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/licenses/${id}`, { method: 'DELETE', headers: ownerH });
    }
    await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team/${mgrMember.id}`, { method: 'DELETE', headers: ownerH });
    await fetch(`${BASE}/api/dashboard/apps/${mainApp.id}/team/${rslMember.id}`, { method: 'DELETE', headers: ownerH });
  }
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
