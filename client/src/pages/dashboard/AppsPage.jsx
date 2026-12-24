import React, { useState } from 'react';
import {
  ArrowUpRight,
  Copy,
  Eye,
  EyeOff,
  Key,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { apiFetch } from '../../lib/api';

function MiniSparkline({ seed = 1 }) {
  const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const x = i * 11;
    const y = 18 - ((Math.sin(i * 1.1 + seed) + 1) * 5 + (i % 2) * 3);
    return { x, y };
  });
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg width="84" height="22" viewBox="0 0 84 22" fill="none" aria-hidden="true">
      <path d={d} stroke="#34d399" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="2.5" fill="#34d399" />
    </svg>
  );
}

function SignalBars() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 1.5, height: 10 }} aria-hidden="true">
      <span style={{ width: 2, height: 4, background: '#34d399', borderRadius: 1 }} />
      <span style={{ width: 2, height: 7, background: '#34d399', borderRadius: 1 }} />
      <span style={{ width: 2, height: 10, background: '#34d399', borderRadius: 1 }} />
    </span>
  );
}

export default function AppsPage() {
  const { apps, activeApp, setActiveAppId, loadApps } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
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
      setVersion('1.0');
      setModalOpen(false);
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">{activeApp?.name || 'Applications'}</h1>
            <p className="xa-sub">Create, select, and manage your applications.</p>
          </div>
          <button type="button" className="xa-tbtn xa-tbtn--primary" onClick={() => setModalOpen(true)}>
            <Plus size={14} /> Create Application
          </button>
        </div>
      </div>

      {msg && <div className="xa-inline-toast ok">{msg}</div>}
      {err && <div className="xa-inline-toast err">{err}</div>}

      {/* Applications Table Card */}
      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head">
          <div>
            <h2 className="xa-card-title">Your applications</h2>
            <p className="xa-card-sub">Select an app to unlock Keys, Users, and the rest of the panel.</p>
          </div>
        </div>

        <div className="xa-table-wrap">
          <table className="xa-table">
            <thead>
              <tr>
                <th>Application</th>
                <th>Application ID</th>
                <th>Keys</th>
                <th>Users</th>
                <th>Status</th>
                <th>Activity</th>
                <th>Health</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {apps.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ color: '#71717a' }}>No applications yet. Click &ldquo;Create Application&rdquo; to start.</td>
                </tr>
              )}
              {apps.map((a, idx) => {
                const selected = activeApp?.id === a.id;
                return (
                  <tr
                    key={a.id}
                    style={selected ? { background: 'rgba(255,255,255,0.03)' } : undefined}
                    onClick={() => setActiveAppId(a.id)}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: 'var(--px-display)',
                            fontWeight: 700,
                            fontSize: 13,
                            color: '#fafafa',
                            flexShrink: 0
                          }}
                        >
                          {a.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: '#fafafa' }}>{a.name}</div>
                          <div style={{ fontSize: 11.5, color: '#71717a' }}>
                            {a.license_count} keys · {a.user_count} users
                          </div>
                        </div>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <code className="xa-mono" style={{ fontSize: 11.5, color: '#93c5fd' }}>{a.app_uid || '—'}</code>
                        {a.app_uid && (
                          <button
                            type="button"
                            className="xa-tbtn xa-tbtn--xs"
                            style={{ height: 22, padding: '0 6px' }}
                            onClick={() => copy(a.app_uid, 'application ID')}
                            title="Copy Application ID"
                          >
                            <Copy size={10} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="xa-badge xa-badge--sky">
                        <Key size={11} /> {a.license_count}
                      </span>
                    </td>
                    <td>
                      <span className="xa-badge xa-badge--emerald">
                        <Users size={11} /> {a.user_count}
                      </span>
                    </td>
                    <td>
                      <span className={`xa-badge ${a.paused ? 'xa-badge--amber' : 'xa-badge--emerald'}`}>
                        {a.paused ? 'PAUSED' : 'ACTIVE'}
                      </span>
                    </td>
                    <td>
                      <MiniSparkline seed={idx + 1} />
                    </td>
                    <td>
                      <span className="xa-badge xa-badge--emerald">
                        <SignalBars /> HIGH
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        {selected ? (
                          <button type="button" className="xa-tbtn xa-tbtn--xs xa-tbtn--active">
                            Selected <ArrowUpRight size={12} />
                          </button>
                        ) : (
                          <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setActiveAppId(a.id)}>
                            Select
                          </button>
                        )}
                        <button
                          type="button"
                          className="xa-tbtn xa-tbtn--xs xa-tbtn--danger"
                          title="Delete application"
                          onClick={() => deleteApp(a.id, a.name)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected App Credentials & Policies */}
      {activeApp && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          <section className="xa-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="xa-card-title">Credentials · {activeApp.name}</h2>
            <CredRow label="Application Name" value={activeApp.name} onCopy={() => copy(activeApp.name, 'app name')} />
            <CredRow label="Application ID" value={activeApp.app_uid || '—'} onCopy={() => copy(activeApp.app_uid, 'application ID')} />
            <CredRow label="Owner ID (public)" value={activeApp.owner_id} onCopy={() => copy(activeApp.owner_id, 'owner ID')} />
            <CredRow
              label="App Secret (server-only)"
              value={revealSecret ? activeApp.secret : `${activeApp.secret.slice(0, 8)}••••••••••••••••`}
              onCopy={() => copy(activeApp.secret, 'app secret')}
              extra={
                <>
                  <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setRevealSecret((v) => !v)}>
                    {revealSecret ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                  <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => rotate('rotate-secret', 'App Secret')}>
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
                  <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setRevealSeller((v) => !v)}>
                    {revealSeller ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                  <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => rotate('rotate-seller-key', 'Seller Key')}>
                    <RefreshCw size={12} />
                  </button>
                </>
              }
            />
          </section>

          <section className="xa-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="xa-card-title" style={{ marginBottom: 4 }}>Security Policies</h2>
            <PolicyToggle label="Application Paused" desc="Block all incoming /api/1.3/ requests temporarily." active={Boolean(activeApp.paused)} onToggle={() => toggleFlag('paused', activeApp.paused)} icon={activeApp.paused ? PlayCircle : PauseCircle} />
            <PolicyToggle label="HWID Lock" desc="Bind each license/user to the first device fingerprint." active={Boolean(activeApp.hwid_lock)} onToggle={() => toggleFlag('hwid_lock', activeApp.hwid_lock)} />
            <PolicyToggle label="Require Access Token" desc="Mandate a valid ACTK token on login and license activation." active={Boolean(activeApp.token_required)} onToggle={() => toggleFlag('token_required', activeApp.token_required)} />
            <PolicyToggle label="Binary Hash Check" desc="Verify client checksum matches expected hash on init." active={Boolean(activeApp.hash_check)} onToggle={() => toggleFlag('hash_check', activeApp.hash_check)} />
            <PolicyToggle label="Force 2FA" desc="Require second-factor verification on user sign-in." active={Boolean(activeApp.force_2fa)} onToggle={() => toggleFlag('force_2fa', activeApp.force_2fa)} />
          </section>
        </div>
      )}

      {/* Create Application Modal */}
      {modalOpen && (
        <div className="xa-dialog-backdrop" onClick={() => setModalOpen(false)}>
          <form className="xa-dialog" onSubmit={createApp} onClick={(e) => e.stopPropagation()}>
            <div className="xa-dialog-head">
              <h3>Create Application</h3>
              <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setModalOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="xa-dialog-body">
              <label>
                <span className="xa-lbl">Application name</span>
                <input className="xa-input" required placeholder="e.g. AdamStudio Pro" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                <span className="xa-lbl">Version</span>
                <input className="xa-input xa-mono" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0" />
              </label>
            </div>
            <div className="xa-dialog-foot">
              <button type="button" className="xa-tbtn xa-tbtn--sm" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="xa-tbtn xa-tbtn--sm xa-tbtn--primary">Create</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function CredRow({ label, value, onCopy, extra }) {
  return (
    <div>
      <div className="xa-mono" style={{ fontSize: 10, color: '#71717a', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 5 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <code
          className="xa-mono"
          style={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            background: '#08080a',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 8,
            padding: '8px 11px',
            fontSize: 12,
            color: '#d4d4d8'
          }}
        >
          {value}
        </code>
        <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={onCopy}><Copy size={12} /></button>
        {extra}
      </div>
    </div>
  );
}

function PolicyToggle({ label, desc, active, onToggle }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '11px 13px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10 }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#fafafa' }}>{label}</div>
        <div style={{ fontSize: 11.5, color: '#8f8f97', marginTop: 2 }}>{desc}</div>
      </div>
      <button type="button" className={`xa-tbtn xa-tbtn--xs ${active ? 'xa-tbtn--primary' : ''}`} onClick={onToggle}>
        {active ? 'Enabled' : 'Disabled'}
      </button>
    </div>
  );
}
