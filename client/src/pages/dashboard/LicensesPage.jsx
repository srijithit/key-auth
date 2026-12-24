import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Check, Copy, Download, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDate, getToken } from '../../lib/api';

export default function LicensesPage() {
  const { activeApp, loadApps } = useAuth();
  const [licenses, setLicenses] = useState([]);
  const [subs, setSubs] = useState([]);
  const [quota, setQuota] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [form, setForm] = useState({ amount: 5, mask: 'ADAM-****-****-****', subscription: 'Professional', level: 2, durationDays: 30, note: '' });
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const isReseller = activeApp?.access_role === 'reseller';
  const canExtend = activeApp?.permissions?.canExtendLicenses ?? true;
  const canDelete = activeApp?.permissions?.canDeleteLicenses ?? true;

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const [licRes, subRes] = await Promise.all([
      apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses?status=${filter}&q=${encodeURIComponent(q)}`),
      apiFetch(`/api/dashboard/apps/${activeApp.id}/subscriptions`)
    ]);
    setLicenses(licRes.licenses || []);
    setQuota(licRes.quota || null);
    setSubs(subRes.subscriptions || []);
  }, [activeApp?.id, filter, q]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  const generate = async (e) => {
    e.preventDefault();
    setErr('');
    setNotice('');
    try {
      const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses`, {
        method: 'POST',
        body: { ...form, amount: Number(form.amount), level: Number(form.level), durationDays: Number(form.durationDays) }
      });
      if (res.quota) setQuota(res.quota);
      setNotice(`Generated ${res.licenses.length} license key(s).`);
      load();
      loadApps?.().catch(() => {});
    } catch (error) {
      setErr(error.message);
    }
  };

  const act = async (id, action) => {
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, { method: 'PATCH', body: { action, days: 30 } });
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const remove = async (id) => {
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, { method: 'DELETE' });
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const exportCsv = () => {
    const url = `/api/dashboard/apps/${activeApp.id}/licenses-export`;
    fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `licenses-${activeApp.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
        a.click();
      });
  };

  const copyKey = (lic) => {
    navigator.clipboard?.writeText(lic.key_value).catch(() => {});
    setCopiedId(lic.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="eyebrow">{isReseller ? 'MY RESELLER LICENSES' : 'LICENSES'}</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
            License Keys
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {quota && (
            <span className={`ac-badge ${quota.remaining > 0 ? 'blue' : 'red'}`}>
              Quota: {quota.used} / {quota.total} used ({quota.remaining} left)
            </span>
          )}
          <button type="button" className="ac-btn ghost small" onClick={exportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {notice && <div className="ac-badge green" style={{ padding: '9px 12px', borderRadius: 8 }}>{notice}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      {/* Generator */}
      <form onSubmit={generate} className="ac-panel ac-lic-gen">
        <style>{`.ac-lic-gen{padding:20px;display:grid;grid-template-columns:minmax(210px,1.5fr) 88px minmax(150px,1fr) 132px minmax(140px,1fr) auto;gap:12px;align-items:end}@media(max-width:1100px){.ac-lic-gen{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}}`}</style>
        <label>
          <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Key Mask (* = random)</span>
          <input className="ac-input mono" value={form.mask} onChange={(e) => setForm({ ...form, mask: e.target.value })} />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Quantity</span>
          <input className="ac-input" type="number" min={1} max={quota ? Math.max(1, quota.remaining) : 100} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Subscription</span>
          <select
            className="ac-input"
            value={form.subscription}
            onChange={(e) => {
              const hit = subs.find((s) => s.name === e.target.value);
              setForm({ ...form, subscription: e.target.value, level: hit?.level || 1 });
            }}
          >
            {subs.length === 0 && <option value="default">default</option>}
            {subs.map((s) => (
              <option key={s.id} value={s.name}>{s.name} (L{s.level})</option>
            ))}
          </select>
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Duration (days, 0=life)</span>
          <input className="ac-input" type="number" min={0} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Note</span>
          <input className="ac-input" placeholder="Optional batch note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </label>
        <button type="submit" disabled={quota && quota.remaining <= 0} className="ac-btn blue small" style={{ height: 38 }}>
          <Plus size={14} /> Generate
        </button>
      </form>

      {/* Filter bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['all', 'unused', 'used', 'banned', 'expired'].map((st) => (
            <button key={st} type="button" className={`ac-btn small ${filter === st ? 'blue' : 'ghost'}`} style={{ textTransform: 'capitalize', padding: '6px 12px' }} onClick={() => setFilter(st)}>
              {st}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', width: 260 }}>
          <Search size={14} color="#7d8594" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input className="ac-input" style={{ paddingLeft: 32 }} placeholder="Search keys or notes…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {/* Table */}
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead>
            <tr>
              <th>License Key</th>
              <th>Subscription</th>
              <th>Duration</th>
              <th>Status</th>
              <th>Used By</th>
              <th>Expires</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {licenses.length === 0 && (
              <tr><td colSpan={7} style={{ color: '#7d8594' }}>{isReseller ? 'No keys generated by your account match this filter.' : 'No license keys match your filter.'}</td></tr>
            )}
            {licenses.map((lic) => (
              <tr key={lic.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <code className="mono" style={{ fontSize: 12, color: '#fff' }}>{lic.key_value}</code>
                    <button type="button" className="ac-btn outline-xs" style={{ padding: '4px 6px' }} onClick={() => copyKey(lic)}>
                      {copiedId === lic.id ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  </div>
                  {lic.note && <div style={{ fontSize: 11, color: '#788296', marginTop: 2 }}>{lic.note}</div>}
                </td>
                <td><span className="ac-badge blue">{lic.subscription}</span></td>
                <td className="mono" style={{ fontSize: 11.5 }}>{lic.duration_seconds === 0 ? 'Lifetime' : `${Math.round(lic.duration_seconds / 86400)}d`}</td>
                <td>
                  <span className={`ac-badge ${lic.status === 'unused' ? 'green' : lic.status === 'banned' ? 'red' : lic.status === 'expired' ? 'amber' : 'muted'}`}>
                    {lic.status}
                  </span>
                </td>
                <td style={{ fontSize: 12.5 }}>{lic.used_by || '—'}</td>
                <td style={{ fontSize: 12 }}>{lic.used_at ? formatDate(lic.expires_at) : 'On activation'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {canExtend && (
                    <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={() => act(lic.id, 'extend')}>+30d</button>
                  )}
                  <button type="button" className="ac-btn outline-xs" style={{ marginRight: canDelete ? 6 : 0 }} onClick={() => act(lic.id, lic.status === 'banned' ? 'unban' : 'ban')}>
                    <Ban size={12} /> {lic.status === 'banned' ? 'Unban' : 'Ban'}
                  </button>
                  {canDelete && (
                    <button type="button" className="ac-btn outline-xs" onClick={() => remove(lic.id)}><Trash2 size={12} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
