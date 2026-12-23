import React, { useState } from 'react';
import { Copy, Eye, EyeOff, PauseCircle, PlayCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

export default function AppsPage() {
  const { apps, activeApp, setActiveAppId, loadApps } = useAuth();
  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [revealSecret, setRevealSecret] = useState(false);
  const [revealSeller, setRevealSeller] = useState(false);

  const createApp = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/api/dashboard/apps', { method: 'POST', body: { name, version } });
      await loadApps();
      setActiveAppId(res.app.id);
      setName('');
      setMsg(`Application "${res.app.name}" created.`);
    } catch (error) {
      setErr(error.message);
    }
  };

  const toggleFlag = async (field, currentVal) => {
    if (!activeApp) return;
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}`, { method: 'PATCH', body: { [field]: !currentVal } });
      await loadApps();
      setMsg(`Updated ${field}.`);
    } catch (error) {
      setErr(error.message);
    }
  };

  const rotate = async (endpoint, label) => {
    if (!activeApp) return;
    if (!window.confirm(`Rotate ${label}? Existing integrations using the old value must be updated.`)) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/${endpoint}`, { method: 'POST' });
    await loadApps();
    setMsg(`${label} rotated.`);
  };

  const deleteApp = async (appId, appName) => {
    if (!window.confirm(`Delete "${appName}" and ALL associated keys, users, and logs?`)) return;
    await apiFetch(`/api/dashboard/apps/${appId}`, { method: 'DELETE' });
    await loadApps();
    setMsg(`Deleted "${appName}".`);
  };

  const copy = (val, label) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setMsg(`Copied ${label}.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <span className="eyebrow">APPLICATIONS</span>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
          Manage Applications
        </h1>
      </div>

      {msg && <div className="ac-badge green" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      {/* Create form */}
      <form onSubmit={createApp} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ flex: '1 1 240px' }}>
          <span style={{ display: 'block', fontSize: 11.5, color: '#9aa2b1', marginBottom: 6 }}>New application name</span>
          <input className="ac-input" required placeholder="e.g. AdamStudio Pro" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label style={{ width: 120 }}>
          <span style={{ display: 'block', fontSize: 11.5, color: '#9aa2b1', marginBottom: 6 }}>Version</span>
          <input className="ac-input" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0" />
        </label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Create Application</button>
      </form>

      {/* List */}
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead>
            <tr>
              <th>Application</th>
              <th>Version</th>
              <th>Users</th>
              <th>Keys</th>
              <th>Sessions</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id} style={activeApp?.id === a.id ? { background: 'rgba(21,93,252,0.06)' } : undefined}>
                <td>
                  <button type="button" onClick={() => setActiveAppId(a.id)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                    {a.name}
                  </button>
                </td>
                <td className="mono">v{a.version}</td>
                <td>{a.user_count}</td>
                <td>{a.license_count}</td>
                <td>{a.session_count}</td>
                <td>
                  <span className={`ac-badge ${a.paused ? 'amber' : 'green'}`}>{a.paused ? 'Paused' : 'Active'}</span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className="ac-btn outline-xs" onClick={() => deleteApp(a.id, a.name)}>
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected App Credentials & Policies */}
      {activeApp && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
          <div className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: 0 }}>Credentials · {activeApp.name}</h2>
            <CredRow label="Application Name" value={activeApp.name} onCopy={() => copy(activeApp.name, 'app name')} />
            <CredRow label="Owner ID (public)" value={activeApp.owner_id} onCopy={() => copy(activeApp.owner_id, 'owner ID')} />
            <CredRow
              label="App Secret (server-only)"
              value={revealSecret ? activeApp.secret : `${activeApp.secret.slice(0, 8)}••••••••••••••••`}
              onCopy={() => copy(activeApp.secret, 'app secret')}
              extra={
                <>
                  <button type="button" className="ac-btn outline-xs" onClick={() => setRevealSecret((v) => !v)}>
                    {revealSecret ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                  <button type="button" className="ac-btn outline-xs" onClick={() => rotate('rotate-secret', 'App Secret')}>
                    <RefreshCw size={12} />
                  </button>
                </>
              }
            />
            <CredRow
              label="Seller API Key (privileged)"
              value={revealSeller ? activeApp.seller_key : `${activeApp.seller_key.slice(0, 10)}••••••••••••`}
              onCopy={() => copy(activeApp.seller_key, 'seller key')}
              extra={
                <>
                  <button type="button" className="ac-btn outline-xs" onClick={() => setRevealSeller((v) => !v)}>
                    {revealSeller ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                  <button type="button" className="ac-btn outline-xs" onClick={() => rotate('rotate-seller-key', 'Seller Key')}>
                    <RefreshCw size={12} />
                  </button>
                </>
              }
            />
          </div>

          <div className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: '0 0 4px' }}>Security Policies</h2>
            <PolicyToggle label="Application Paused" desc="Block all incoming /api/1.3/ requests temporarily." active={Boolean(activeApp.paused)} onToggle={() => toggleFlag('paused', activeApp.paused)} icon={activeApp.paused ? PlayCircle : PauseCircle} />
            <PolicyToggle label="HWID Lock" desc="Bind each license/user to the first device fingerprint." active={Boolean(activeApp.hwid_lock)} onToggle={() => toggleFlag('hwid_lock', activeApp.hwid_lock)} />
            <PolicyToggle label="Require Access Token" desc="Mandate a valid ACTK token on login and license activation." active={Boolean(activeApp.token_required)} onToggle={() => toggleFlag('token_required', activeApp.token_required)} />
            <PolicyToggle label="Binary Hash Check" desc="Verify client checksum matches expected hash on init." active={Boolean(activeApp.hash_check)} onToggle={() => toggleFlag('hash_check', activeApp.hash_check)} />
            <PolicyToggle label="Force 2FA" desc="Require second-factor verification on user sign-in." active={Boolean(activeApp.force_2fa)} onToggle={() => toggleFlag('force_2fa', activeApp.force_2fa)} />
          </div>
        </div>
      )}
    </div>
  );
}

function CredRow({ label, value, onCopy, extra }) {
  return (
    <div>
      <div className="mono" style={{ fontSize: 9.5, color: '#7d8594', letterSpacing: '1.2px', marginBottom: 4 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <code style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', background: '#0a0c10', border: '1px solid #22262f', borderRadius: 6, padding: '8px 10px', fontSize: 11.5, color: '#c8d2e6' }}>
          {value}
        </code>
        <button type="button" className="ac-btn outline-xs" onClick={onCopy}><Copy size={12} /></button>
        {extra}
      </div>
    </div>
  );
}

function PolicyToggle({ label, desc, active, onToggle }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 12px', background: '#0c0f14', border: '1px solid #21252e', borderRadius: 8 }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{label}</div>
        <div style={{ fontSize: 11.5, color: '#828a99' }}>{desc}</div>
      </div>
      <button type="button" className={`ac-btn small ${active ? 'blue' : 'ghost'}`} onClick={onToggle}>
        {active ? 'Enabled' : 'Disabled'}
      </button>
    </div>
  );
}
