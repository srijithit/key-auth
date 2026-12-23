import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime, getToken } from '../../lib/api';

// ================= SUBSCRIPTIONS =================
export function SubscriptionsPage() {
  const { activeApp } = useAuth();
  const [subs, setSubs] = useState([]);
  const [form, setForm] = useState({ name: '', level: 2, description: '' });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/subscriptions`);
    setSubs(res.subscriptions || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/subscriptions`, { method: 'POST', body: { ...form, level: Number(form.level) } });
      setForm({ name: '', level: 2, description: '' });
      load();
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <PageHeader eyebrow="ENTITLEMENTS" title="Subscriptions" />
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}
      <form onSubmit={add} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ flex: '1 1 180px' }}>
          <span className="ac-lbl">Tier name</span>
          <input className="ac-input" required placeholder="e.g. Studio" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label style={{ width: 90 }}>
          <span className="ac-lbl">Level</span>
          <input className="ac-input" type="number" min={1} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} />
        </label>
        <label style={{ flex: '2 1 240px' }}>
          <span className="ac-lbl">Description</span>
          <input className="ac-input" placeholder="Access privileges included" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Add Tier</button>
      </form>
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Name</th><th>Level</th><th>Description</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
          <tbody>
            {subs.map((s) => (
              <tr key={s.id}>
                <td style={{ fontWeight: 600, color: '#fff' }}>{s.name}</td>
                <td><span className="ac-badge blue">Level {s.level}</span></td>
                <td style={{ color: '#9ca3af' }}>{s.description || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/subscriptions/${s.id}`, { method: 'DELETE' }); load(); }}>
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

// ================= TOKENS =================
export function TokensPage() {
  const { activeApp } = useAuth();
  const [tokens, setTokens] = useState([]);
  const [label, setLabel] = useState('');
  const [username, setUsername] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/tokens`);
    setTokens(res.tokens || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/tokens`, { method: 'POST', body: { label: label || 'Client Token', username } });
    setLabel('');
    setUsername('');
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <PageHeader eyebrow="ACCESS TOKENS" title="Paired Account Tokens" />
      <form onSubmit={add} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ flex: '1 1 200px' }}>
          <span className="ac-lbl">Label</span>
          <input className="ac-input" placeholder="e.g. Build Agent Token" value={label} onChange={(e) => setLabel(e.target.value)} />
        </label>
        <label style={{ flex: '1 1 180px' }}>
          <span className="ac-lbl">Associate username (optional)</span>
          <input className="ac-input" placeholder="alex.dev" value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Generate Token</button>
      </form>
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Token Value</th><th>Label</th><th>User</th><th>Last Used</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {tokens.map((t) => (
              <tr key={t.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <code className="mono" style={{ fontSize: 12, color: '#8badff' }}>{t.token_value}</code>
                    <button type="button" className="ac-btn outline-xs" style={{ padding: '4px 6px' }} onClick={() => { navigator.clipboard?.writeText(t.token_value).catch(() => {}); setCopiedId(t.id); setTimeout(() => setCopiedId(null), 1300); }}>
                      {copiedId === t.id ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  </div>
                </td>
                <td>{t.label}</td>
                <td>{t.username || '—'}</td>
                <td style={{ fontSize: 12 }}>{formatDateTime(t.last_used)}</td>
                <td><span className={`ac-badge ${t.revoked ? 'red' : 'green'}`}>{t.revoked ? 'Revoked' : 'Active'}</span></td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/tokens/${t.id}`, { method: 'PATCH', body: { revoked: !t.revoked } }); load(); }}>
                    {t.revoked ? 'Restore' : 'Revoke'}
                  </button>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/tokens/${t.id}`, { method: 'DELETE' }); load(); }}>
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

// ================= VARIABLES =================
export function VariablesPage() {
  const { activeApp } = useAuth();
  const [globalVars, setGlobalVars] = useState([]);
  const [userVars, setUserVars] = useState([]);
  const [gForm, setGForm] = useState({ var_key: '', var_value: '', authenticated: true });
  const [uForm, setUForm] = useState({ username: '', var_key: '', var_value: '' });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/variables`);
    setGlobalVars(res.globalVars || []);
    setUserVars(res.userVars || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const addGlobal = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/variables`, { method: 'POST', body: gForm });
      setGForm({ var_key: '', var_value: '', authenticated: true });
      load();
    } catch (error) { setErr(error.message); }
  };

  const addUserVar = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/user-variables`, { method: 'POST', body: uForm });
      setUForm({ username: '', var_key: '', var_value: '' });
      load();
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <PageHeader eyebrow="CONFIGURATION STORE" title="Global & User Variables" />
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      <div className="ac-panel" style={{ padding: 20 }}>
        <div className="mono" style={{ fontSize: 10, color: '#8badff', letterSpacing: '1.3px', marginBottom: 12 }}>GLOBAL VARIABLES</div>
        <form onSubmit={addGlobal} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', marginBottom: 16 }}>
          <label style={{ flex: '1 1 180px' }}><span className="ac-lbl">Key</span><input className="ac-input mono" required placeholder="feature.flag" value={gForm.var_key} onChange={(e) => setGForm({ ...gForm, var_key: e.target.value })} /></label>
          <label style={{ flex: '2 1 240px' }}><span className="ac-lbl">Value</span><input className="ac-input" required placeholder="enabled" value={gForm.var_value} onChange={(e) => setGForm({ ...gForm, var_value: e.target.value })} /></label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, paddingBottom: 10, fontSize: 12, color: '#c4cad5' }}>
            <input type="checkbox" checked={gForm.authenticated} onChange={(e) => setGForm({ ...gForm, authenticated: e.target.checked })} /> Auth required
          </label>
          <button type="submit" className="ac-btn blue small"><Plus size={14} /> Save Variable</button>
        </form>
        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead><tr><th>Key</th><th>Value</th><th>Access</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
            <tbody>
              {globalVars.map((v) => (
                <tr key={v.id}>
                  <td className="mono" style={{ color: '#8badff' }}>{v.var_key}</td>
                  <td className="mono" style={{ fontSize: 12 }}>{v.var_value}</td>
                  <td><span className={`ac-badge ${v.authenticated ? 'blue' : 'muted'}`}>{v.authenticated ? 'Authenticated' : 'Public'}</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/variables/${v.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ac-panel" style={{ padding: 20 }}>
        <div className="mono" style={{ fontSize: 10, color: '#a6d7bb', letterSpacing: '1.3px', marginBottom: 12 }}>PER-USER VARIABLES</div>
        <form onSubmit={addUserVar} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', marginBottom: 16 }}>
          <label style={{ flex: '1 1 150px' }}><span className="ac-lbl">Username</span><input className="ac-input" required placeholder="alex.dev" value={uForm.username} onChange={(e) => setUForm({ ...uForm, username: e.target.value })} /></label>
          <label style={{ flex: '1 1 150px' }}><span className="ac-lbl">Key</span><input className="ac-input mono" required placeholder="theme" value={uForm.var_key} onChange={(e) => setUForm({ ...uForm, var_key: e.target.value })} /></label>
          <label style={{ flex: '2 1 200px' }}><span className="ac-lbl">Value</span><input className="ac-input" required placeholder="obsidian" value={uForm.var_value} onChange={(e) => setUForm({ ...uForm, var_value: e.target.value })} /></label>
          <button type="submit" className="ac-btn ghost small"><Plus size={14} /> Set User Var</button>
        </form>
        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead><tr><th>User</th><th>Key</th><th>Value</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
            <tbody>
              {userVars.map((v) => (
                <tr key={v.id}>
                  <td style={{ fontWeight: 500, color: '#fff' }}>{v.username}</td>
                  <td className="mono" style={{ color: '#8badff' }}>{v.var_key}</td>
                  <td className="mono" style={{ fontSize: 12 }}>{v.var_value}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/user-variables/${v.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

// ================= FILES =================
export function FilesPage() {
  const { activeApp } = useAuth();
  const [files, setFiles] = useState([]);
  const [extName, setExtName] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [authenticated, setAuthenticated] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/files`);
    setFiles(res.files || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const uploadFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr('');
    const fd = new FormData();
    fd.append('file', f);
    fd.append('authenticated', String(authenticated));
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/files`, { method: 'POST', body: fd, isForm: true });
      setMsg(`Uploaded "${f.name}".`);
      load();
    } catch (error) { setErr(error.message); }
  };

  const addExternal = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/files`, { method: 'POST', body: { name: extName, external_url: extUrl, authenticated } });
      setExtName(''); setExtUrl('');
      setMsg('External file registered.');
      load();
    } catch (error) { setErr(error.message); }
  };

  const downloadFile = (f) => {
    if (f.external_url) { window.open(f.external_url, '_blank', 'noopener'); return; }
    fetch(`/api/dashboard/apps/${activeApp.id}/files/${f.id}/download`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = f.name;
        a.click();
      });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <PageHeader eyebrow="DISTRIBUTION" title="File Downloads" />
      {msg && <div className="ac-badge green" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      <div className="ac-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="ac-btn blue small" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Upload File to Vercel Blob (max 4MB)
            <input type="file" hidden onChange={uploadFile} />
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#c4cad5' }}>
            <input type="checkbox" checked={authenticated} onChange={(e) => setAuthenticated(e.target.checked)} /> Require authenticated session
          </label>
        </div>
        <form onSubmit={addExternal} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', borderTop: '1px solid #22262e', paddingTop: 14 }}>
          <label style={{ flex: '1 1 180px' }}><span className="ac-lbl">Or register external file name</span><input className="ac-input" required placeholder="launcher-v1.zip" value={extName} onChange={(e) => setExtName(e.target.value)} /></label>
          <label style={{ flex: '2 1 260px' }}><span className="ac-lbl">HTTPS URL</span><input className="ac-input" required type="url" placeholder="https://cdn.example.com/file.zip" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} /></label>
          <button type="submit" className="ac-btn ghost small"><Plus size={14} /> Register URL</button>
        </form>
      </div>

      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>File ID</th><th>Name</th><th>Access</th><th>Downloads</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id}>
                <td className="mono" style={{ color: '#8badff', fontSize: 12 }}>{f.file_id}</td>
                <td style={{ fontWeight: 500, color: '#fff' }}>{f.name}</td>
                <td><span className={`ac-badge ${f.authenticated ? 'blue' : 'muted'}`}>{f.authenticated ? 'Auth only' : 'Public'}</span></td>
                <td>{f.downloads}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={() => downloadFile(f)}><Download size={12} /></button>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/files/${f.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

function PageHeader({ eyebrow, title }) {
  return (
    <div>
      <span className="eyebrow">{eyebrow}</span>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>{title}</h1>
    </div>
  );
}
