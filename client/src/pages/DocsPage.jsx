import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Terminal } from 'lucide-react';
import { AdamAuthMark } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';

export default function DocsPage() {
  const { activeApp } = useAuth();
  const name = activeApp?.name || 'AdamGuard Desktop';
  const ownerid = activeApp?.owner_id || 'ADAM9X4K2P';
  const ver = activeApp?.version || '1.0';
  const [lang, setLang] = useState('JavaScript');
  const [copied, setCopied] = useState(false);

  const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://adam-corp-key-auth.vercel.app';
  const examples = {
    cURL: `# 1. Initialize a session
curl -X POST ${baseOrigin}/api/1.3/ \\
  -H "Content-Type: application/json" \\
  -d '{"type":"init","name":"${name}","ownerid":"${ownerid}","ver":"${ver}"}'

# 2. Authenticate with a license key
curl -X POST ${baseOrigin}/api/1.3/ \\
  -H "Content-Type: application/json" \\
  -d '{"type":"license","name":"${name}","ownerid":"${ownerid}","sessionid":"SESSION_ID","key":"ADAM-DEMO-2026-KEY1","hwid":"DEVICE-001"}'`,
    JavaScript: `const BASE = "${baseOrigin}/api/1.3/";

async function call(body) {
  const res = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "${name}", ownerid: "${ownerid}", ...body })
  });
  return { data: await res.json(), sig: res.headers.get("x-adamcorp-signature") };
}

const init = await call({ type: "init", ver: "${ver}" });
const sid = init.data.sessionid;

const auth = await call({
  type: "license",
  sessionid: sid,
  key: "ADAM-DEMO-2026-KEY1",
  hwid: "HWID-DESKTOP-01"
});
console.log(auth.data);`,
    Python: `import requests

BASE = "${baseOrigin}/api/1.3/"
APP = {"name": "${name}", "ownerid": "${ownerid}"}

init = requests.post(BASE, json={**APP, "type": "init", "ver": "${ver}"}).json()
sid = init["sessionid"]

res = requests.post(BASE, json={
    **APP,
    "type": "login",
    "sessionid": sid,
    "username": "alex.dev",
    "pass": "UserPass123!",
    "hwid": "S-1-5-21-8F2A-91BC-E043"
}).json()
print(res)`,
    'C#': `using var client = new HttpClient();
var payload = new {
    type = "init",
    name = "${name}",
    ownerid = "${ownerid}",
    ver = "${ver}"
};
var res = await client.PostAsJsonAsync("${baseOrigin}/api/1.3/", payload);
var json = await res.Content.ReadAsStringAsync();
Console.WriteLine(json);`,
    PHP: `<?php
$ch = curl_init("${baseOrigin}/api/1.3/");
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
  "type" => "init",
  "name" => "${name}",
  "ownerid" => "${ownerid}",
  "ver" => "${ver}"
]));
curl_setopt($ch, CURLOPT_HTTPHEADER, ["Content-Type: application/json"]);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
echo curl_exec($ch);`,
    'C++': `// POST ${baseOrigin}/api/1.3/ using libcurl or cpp-httplib
// Body: {"type":"init","name":"${name}","ownerid":"${ownerid}","ver":"${ver}"}
// Verify header: x-adamcorp-signature (HMAC-SHA256 using server secret)`
  };

  const endpoints = [
    ['init', 'ver, hash (optional)', 'Starts a time-bound session and returns sessionid + app stats.'],
    ['register', 'sessionid, username, pass, key, hwid', 'Atomically redeems an unused license key and creates a user account.'],
    ['login', 'sessionid, username, pass, hwid, token?', 'Verifies bcrypt credentials, subscription expiry, and HWID lock.'],
    ['license', 'sessionid, key, hwid, token?', 'License-only activation or re-login bound to the device HWID.'],
    ['check', 'sessionid', 'Confirms the session exists, is validated, and has not been revoked.'],
    ['logout', 'sessionid', 'Deletes the active session immediately.'],
    ['var', 'sessionid, varid', 'Reads a global application variable (enforces authenticated flag).'],
    ['getvar / setvar', 'sessionid, var, data?', 'Reads or updates a per-user variable on the authenticated account.'],
    ['fetchonline', 'sessionid', 'Returns usernames of currently active validated sessions.'],
    ['chatget / chatsend', 'sessionid, channel, message?', 'Reads or posts messages to an in-app chatroom channel.'],
    ['file', 'sessionid, fileid', 'Returns base64 file content or signed external URL.'],
    ['log / ban', 'sessionid, message/reason', 'Appends an event log or bans the current authenticated user.']
  ];

  const copyCode = () => {
    navigator.clipboard?.writeText(examples[lang]).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header
        style={{
          height: 64,
          borderBottom: '1px solid #1d2129',
          background: 'rgba(9,10,12,0.9)',
          backdropFilter: 'blur(12px)',
          position: 'sticky',
          top: 0,
          zIndex: 20
        }}
      >
        <div
          className="ac-wrap"
          style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}
        >
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: '#fff', fontWeight: 700, fontFamily: 'var(--font-display)', fontSize: 15 }}>
            <AdamAuthMark size={24} />
            <span>ADAM Auth</span>
          </Link>
          <Link to="/app/overview" className="ac-btn outline-xs" style={{ textDecoration: 'none' }}>
            <ArrowLeft size={13} /> Dashboard
          </Link>
        </div>
      </header>
      <main className="ac-wrap" style={{ paddingTop: 56, paddingBottom: 96 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 20, marginBottom: 40 }}>
          <div>
            <span className="eyebrow">DOCUMENTATION · API v1.3</span>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(34px, 4vw, 48px)', fontWeight: 500, letterSpacing: '-0.04em', margin: '12px 0 10px' }}>
              REST API &amp; SDK Reference
            </h1>
            <p style={{ color: '#92959d', maxWidth: 620, margin: 0 }}>
              Every endpoint accepts JSON over <code style={{ color: '#8badff' }}>POST /api/1.3/</code> and returns HMAC-SHA256 signed responses in the <code style={{ color: '#8badff' }}>x-adamcorp-signature</code> header.
            </p>
          </div>
          <Link to="/app/sandbox" className="ac-btn blue small"><Terminal size={14} /> Open Live Sandbox</Link>
        </div>

        {/* Code Explorer */}
        <div className="ac-code-window" style={{ marginBottom: 48 }}>
          <div className="ac-code-bar" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {Object.keys(examples).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLang(k)}
                  className={`ac-btn small ${lang === k ? 'blue' : 'ghost'}`}
                  style={{ padding: '5px 11px', fontSize: 11.5 }}
                >
                  {k}
                </button>
              ))}
            </div>
            <button type="button" className="ac-btn outline-xs" onClick={copyCode}>
              {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy snippet</>}
            </button>
          </div>
          <pre className="ac-code-pre">{examples[lang]}</pre>
        </div>

        {/* Endpoint Table */}
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500, marginBottom: 16 }}>Client API Actions (<code>/api/1.3/</code>)</h2>
        <div className="ac-panel ac-table-wrap" style={{ marginBottom: 48 }}>
          <table className="ac-table">
            <thead>
              <tr><th>type</th><th>Parameters</th><th>Description</th></tr>
            </thead>
            <tbody>
              {endpoints.map(([t, params, desc]) => (
                <tr key={t}>
                  <td className="mono" style={{ color: '#8badff', fontWeight: 600 }}>{t}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{params}</td>
                  <td style={{ color: '#c8cdd6' }}>{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Seller API */}
        <div className="ac-panel" style={{ padding: 28 }}>
          <span className="eyebrow">SERVER-ONLY AUTOMATION</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 500, margin: '8px 0 8px' }}>Seller API (<code>/api/seller/</code>)</h2>
          <p style={{ color: '#92959d', fontSize: 13.5, marginBottom: 14 }}>
            Never expose your <strong>sellerkey</strong> inside distributed client binaries. Call it strictly from backend bots or payment webhooks.
          </p>
          <pre className="mono" style={{ margin: 0, background: '#090b10', border: '1px solid #22262f', borderRadius: 8, padding: 16, fontSize: 12, color: '#b7c6e4', overflowX: 'auto' }}>
{`GET /api/seller/?sellerkey=YOUR_KEY&type=add&amount=1&expiry=30&sub=Professional
GET /api/seller/?sellerkey=YOUR_KEY&type=resetuser&user=alex.dev
GET /api/seller/?sellerkey=YOUR_KEY&type=ban&user=spam.bot&reason=Chargeback
GET /api/seller/?sellerkey=YOUR_KEY&type=fetchallkeys
GET /api/seller/?sellerkey=YOUR_KEY&type=fetchallusers`}
          </pre>
        </div>
      </main>
    </div>
  );
}
