import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDate, formatDateTime } from '../../lib/api';

export default function UsersPage() {
  const { activeApp } = useAuth();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ username: '', email: '', password: '', subscription: 'default', durationDays: 30 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const canManageUsers = activeApp?.permissions?.canManageUsers ?? true;
  const isReseller = activeApp?.access_role === 'reseller';

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/users?q=${encodeURIComponent(q)}`);
    setUsers(res.users || []);
  }, [activeApp?.id, q]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  const createUser = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/users`, { method: 'POST', body: { ...form, durationDays: Number(form.durationDays) } });
      setForm({ username: '', email: '', password: '', subscription: 'default', durationDays: 30 });
      setMsg('User created.');
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const act = async (userId, action) => {
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/users/${userId}`, { method: 'PATCH', body: { action, days: 30 } });
      setMsg(action === 'reset_hwid' ? 'Hardware ID reset.' : 'User updated.');
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const remove = async (userId) => {
    if (!window.confirm('Delete this user permanently?')) return;
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/users/${userId}`, { method: 'DELETE' });
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="eyebrow">{isReseller ? 'MY CUSTOMERS' : 'IDENTITY'}</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
            Application Users
          </h1>
          {isReseller && (
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#8f96a3' }}>
              Showing only users activated with keys you generated. You can reset HWIDs for your customers.
            </p>
          )}
        </div>
        <div style={{ position: 'relative', width: 250 }}>
          <Search size={14} color="#7d8594" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input className="ac-input" style={{ paddingLeft: 32 }} placeholder="Search user, email, HWID…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {msg && <div className="ac-badge green" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      {canManageUsers && (
        <form onSubmit={createUser} className="ac-panel" style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, alignItems: 'end' }}>
          <label>
            <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Username</span>
            <input className="ac-input" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="jane.doe" />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Email</span>
            <input className="ac-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@example.com" />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Password</span>
            <input className="ac-input" type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min 6 chars" />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Subscription</span>
            <input className="ac-input" value={form.subscription} onChange={(e) => setForm({ ...form, subscription: e.target.value })} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 11, color: '#9aa2b1', marginBottom: 5 }}>Days (0=life)</span>
            <input className="ac-input" type="number" min={0} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} />
          </label>
          <button type="submit" className="ac-btn blue small" style={{ height: 38 }}><Plus size={14} /> Add User</button>
        </form>
      )}

      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Subscription</th>
              <th>HWID</th>
              <th>Last Login</th>
              <th>Expires</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr><td colSpan={7} style={{ color: '#7d8594' }}>{isReseller ? 'No customers have redeemed your license keys yet.' : 'No users found.'}</td></tr>
            )}
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ fontWeight: 600, color: '#fff' }}>{u.username}</div>
                  <div style={{ fontSize: 11, color: '#788296' }}>{u.email || u.ip || '—'}</div>
                </td>
                <td><span className="ac-badge blue">{u.subscription}</span></td>
                <td className="mono" style={{ fontSize: 11, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {u.hwid || <span style={{ color: '#6b7280' }}>Unbound</span>}
                </td>
                <td style={{ fontSize: 12 }}>{formatDateTime(u.last_login)}</td>
                <td style={{ fontSize: 12 }}>{formatDate(u.expires_at)}</td>
                <td>
                  <span className={`ac-badge ${u.banned ? 'red' : 'green'}`}>{u.banned ? 'Banned' : 'Active'}</span>
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button type="button" className="ac-btn outline-xs" style={{ marginRight: canManageUsers ? 6 : 0 }} title="Reset HWID" onClick={() => act(u.id, 'reset_hwid')}>
                    <RotateCcw size={12} /> HWID
                  </button>
                  {canManageUsers && (
                    <>
                      <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={() => act(u.id, 'extend')}>+30d</button>
                      <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={() => act(u.id, u.banned ? 'unban' : 'ban')}>
                        <Ban size={12} /> {u.banned ? 'Unban' : 'Ban'}
                      </button>
                      <button type="button" className="ac-btn outline-xs" onClick={() => remove(u.id)}><Trash2 size={12} /></button>
                    </>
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
