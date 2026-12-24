import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Key, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { apiFetch } from '../../lib/api';

const ENDPOINTS = {
  Licenses: [
    ['add', 'Generate one or more license keys', 'amount, expiry, sub, mask, note'],
    ['del', 'Delete a specific license key', 'key'],
    ['ban', 'Ban an active or unused license key', 'key, reason'],
    ['unban', 'Remove ban from a license key', 'key'],
    ['addtime', 'Extend expiration on unused or active keys', 'key, days'],
    ['fetchallkeys', 'List all license keys for the application', '—']
  ],
  Users: [
    ['fetchallusers', 'Return all registered application users', '—'],
    ['resetuser', 'Clear bound HWID for a user account', 'user'],
    ['ban', 'Ban a user account with an optional reason', 'user, reason'],
    ['extend', 'Add subscription days to a user account', 'user, days']
  ],
  Variables: [
    ['setvar', 'Create or update a global application variable', 'var, data'],
    ['getvar', 'Read a global application variable value', 'var']
  ],
  Application: [
    ['stats', 'Fetch application user, key, and session counts', '—'],
    ['init', 'Client API v1.3 session initialization', 'name, ownerid, ver']
  ]
};

export default function ApiSettingsPage() {
  const { activeApp, loadApps } = useAuth();
  const [tab, setTab] = useState('settings');
  const [cat, setCat] = useState('Licenses');
  const [lang, setLang] = useState('cURL');
  const [reveal, setReveal] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [msg, setMsg] = useState('');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4100';
  const baseUrl = `${origin}/api/seller/`;
  const sellerKey = activeApp?.seller_key || 'ac_sell_••••••••••••••••••';

  const copy = (val, id) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(''), 1400);
  };

  const regenerate = async () => {
    if (!activeApp) return;
    if (!window.confirm('Regenerate Seller API key? Existing integrations must be updated.')) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/rotate-seller-key`, { method: 'POST' });
    await loadApps();
    setMsg('Seller API key regenerated.');
  };

  const examples = {
    cURL: `curl "${baseUrl}?sellerkey=YOUR_SELLER_KEY&type=add&amount=1&expiry=30&sub=default"`,
    'Node.js': `const res = await fetch(
  "${baseUrl}?sellerkey=YOUR_SELLER_KEY&type=fetchallkeys"
);
const data = await res.json();
console.log(data);`,
    Python: `import requests

r = requests.get("${baseUrl}", params={
    "sellerkey": "YOUR_SELLER_KEY",
    "type": "add",
    "amount": 1,
    "expiry": 30,
    "sub": "default"
})
print(r.json())`
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">API</h1>
            <p className="xa-sub">Manage seller credentials and integrate ADAM Auth into your backend automation.</p>
          </div>
          <button type="button" className="xa-tbtn" onClick={regenerate} disabled={!activeApp}>
            <RefreshCw size={14} /> Regenerate
          </button>
        </div>
      </div>

      {msg && <div className="xa-inline-toast ok">{msg}</div>}

      {/* Segmented Tabs */}
      <div className="xa-pill-row">
        <button type="button" className={`xa-pill ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          Settings
        </button>
        <button type="button" className={`xa-pill ${tab === 'docs' ? 'active' : ''}`} onClick={() => setTab('docs')}>
          Documentation
        </button>
      </div>

      {tab === 'settings' ? (
        <>
          {/* API Key Card */}
          <section className="xa-card" style={{ overflow: 'hidden' }}>
            <div className="xa-card-head">
              <div>
                <h2 className="xa-card-title xa-card-title--sm">API key</h2>
                <p className="xa-card-sub">Keep this key strictly on your backend server — never ship it in client binaries.</p>
              </div>
            </div>

            <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span className="xa-mono" style={{ fontSize: 10, letterSpacing: '0.1em', color: '#71717a', textTransform: 'uppercase' }}>
                  BASE URL
                </span>
                <code className="xa-mono" style={{ fontSize: 13, fontWeight: 500, color: '#e4e4e7', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {baseUrl}
                </code>
              </div>
              <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => copy(baseUrl, 'base')}>
                {copiedKey === 'base' ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
              </button>
            </div>

            <div className="xa-table-wrap">
              <table className="xa-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Secret Key</th>
                    <th>Scopes</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 30, height: 30, borderRadius: 7, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Key size={13} color="#d4d4d8" />
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: '#fafafa' }}>{activeApp?.name || 'Application'}</div>
                          <div style={{ fontSize: 11, color: '#71717a' }}>Seller · live</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <code className="xa-mono" style={{ fontSize: 13, fontWeight: 500, color: '#d4d4d8' }}>
                        {reveal ? sellerKey : `${sellerKey.slice(0, 10)}••••••••••••••••••`}
                      </code>
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', gap: 5 }}>
                        <span className="xa-badge xa-badge--muted">seller</span>
                        <span className="xa-badge xa-badge--sky">write</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setReveal((v) => !v)}>
                          {reveal ? <><EyeOff size={11} /> Hide</> : <><Eye size={11} /> Reveal</>}
                        </button>
                        <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => copy(sellerKey, 'seller')}>
                          {copiedKey === 'seller' ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                        </button>
                        <button type="button" className="xa-tbtn xa-tbtn--xs xa-tbtn--danger" onClick={regenerate}>
                          Regenerate
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Endpoints Card */}
          <section className="xa-card" style={{ overflow: 'hidden' }}>
            <div className="xa-card-head">
              <div>
                <h2 className="xa-card-title">Endpoints</h2>
                <p className="xa-card-sub">Available Seller API actions grouped by resource.</p>
              </div>
              <div className="xa-pill-row">
                {Object.keys(ENDPOINTS).map((c) => (
                  <button key={c} type="button" className={`xa-pill ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="xa-table-wrap">
              <table className="xa-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Params</th>
                  </tr>
                </thead>
                <tbody>
                  {ENDPOINTS[cat].map(([t, desc, params]) => (
                    <tr key={t}>
                      <td className="xa-mono" style={{ color: '#fafafa', fontSize: 11, fontWeight: 600 }}>{t}</td>
                      <td style={{ fontFamily: 'var(--px-font)', fontSize: 13, fontWeight: 500 }}>{desc}</td>
                      <td className="xa-mono" style={{ fontSize: 11, fontWeight: 400, color: '#71717a' }}>{params}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="xa-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <span className="xa-mono" style={{ fontSize: 10.5, color: '#71717a', letterSpacing: '0.1em' }}>01 · QUICK START</span>
            <h2 className="xa-card-title" style={{ fontSize: 17, marginTop: 4 }}>Authenticate requests with your Seller key</h2>
            <p className="xa-card-sub" style={{ marginTop: 6 }}>
              Pass <code className="xa-mono" style={{ color: '#e4e4e7' }}>sellerkey</code> and <code className="xa-mono" style={{ color: '#e4e4e7' }}>type</code> as query parameters to <code className="xa-mono" style={{ color: '#e4e4e7' }}>{baseUrl}</code>.
            </p>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10, flexWrap: 'wrap' }}>
              <span className="xa-mono" style={{ fontSize: 10.5, color: '#71717a', letterSpacing: '0.1em' }}>02 · EXAMPLES</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {Object.keys(examples).map((k) => (
                  <button key={k} type="button" className={`xa-pill ${lang === k ? 'active' : ''}`} onClick={() => setLang(k)}>
                    {k}
                  </button>
                ))}
                <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => copy(examples[lang], 'snippet')}>
                  {copiedKey === 'snippet' ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                </button>
              </div>
            </div>
            <pre
              className="xa-mono"
              style={{
                margin: 0,
                background: '#08080a',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 10,
                padding: 16,
                fontSize: 12,
                color: '#d4d4d8',
                overflowX: 'auto'
              }}
            >
              {examples[lang]}
            </pre>
          </div>

          <div>
            <span className="xa-mono" style={{ fontSize: 10.5, color: '#71717a', letterSpacing: '0.1em' }}>03 · COMMON ERRORS</span>
            <div className="xa-table-wrap" style={{ marginTop: 10, border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10 }}>
              <table className="xa-table">
                <thead>
                  <tr><th>Code</th><th>Meaning</th></tr>
                </thead>
                <tbody>
                  <tr><td className="xa-mono" style={{ color: '#fb7185' }}>401</td><td>Invalid or rotated Seller API key</td></tr>
                  <tr><td className="xa-mono" style={{ color: '#fbbf24' }}>400</td><td>Missing required action parameters</td></tr>
                  <tr><td className="xa-mono" style={{ color: '#fbbf24' }}>404</td><td>Key or user record not found</td></tr>
                  <tr><td className="xa-mono" style={{ color: '#34d399' }}>200</td><td>Request succeeded with JSON payload</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
