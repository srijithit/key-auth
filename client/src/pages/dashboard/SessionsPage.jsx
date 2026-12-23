import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime } from '../../lib/api';

export default function SessionsPage() {
  const { activeApp } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/sessions`);
    setSessions(res.sessions || []);
  }, [activeApp?.id]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const revoke = async (id) => {
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/sessions/${id}`, { method: 'DELETE' });
    setMsg('Session revoked immediately.');
    load();
  };

  const killAll = async () => {
    if (!window.confirm('Terminate ALL active sessions for this application?')) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/sessions`, { method: 'DELETE' });
    setMsg(`Terminated ${res.deleted} session(s).`);
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="eyebrow">CONNECTION CONTROL</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
            Live Sessions
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="ac-btn ghost small" onClick={load}><RefreshCw size={13} /> Refresh</button>
          <button type="button" className="ac-btn outline-xs" style={{ color: '#f08e99', borderColor: '#5c2d35' }} onClick={killAll}>
            <Trash2 size={13} /> Kill All Sessions
          </button>
        </div>
      </div>

      {msg && <div className="ac-badge amber" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}

      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead>
            <tr>
              <th>Session ID</th>
              <th>User</th>
              <th>IP Address</th>
              <th>HWID</th>
              <th>State</th>
              <th>Last Seen</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 && (
              <tr><td colSpan={7} style={{ color: '#7d8594' }}>No active sessions right now.</td></tr>
            )}
            {sessions.map((s) => (
              <tr key={s.id}>
                <td className="mono" style={{ fontSize: 11.5 }}>{s.session_id.slice(0, 16)}…</td>
                <td style={{ fontWeight: 500, color: '#fff' }}>{s.username || <span style={{ color: '#6b7280' }}>Unauthenticated</span>}</td>
                <td className="mono" style={{ fontSize: 11.5 }}>{s.ip}</td>
                <td className="mono" style={{ fontSize: 11 }}>{s.hwid || '—'}</td>
                <td>
                  <span className={`ac-badge ${s.validated ? 'green' : 'amber'}`}>
                    {s.validated ? 'Validated' : 'Initialized'}
                  </span>
                </td>
                <td style={{ fontSize: 12 }}>{formatDateTime(s.last_seen)}</td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className="ac-btn outline-xs" onClick={() => revoke(s.id)}>Revoke</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
