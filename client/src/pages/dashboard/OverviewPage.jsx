import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Check, Copy, KeyRound, Plus, ShieldAlert, Terminal, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime } from '../../lib/api';

export default function OverviewPage() {
  const { activeApp } = useAuth();
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeApp?.id) return;
    setError('');
    apiFetch(`/api/dashboard/apps/${activeApp.id}/overview`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [activeApp?.id]);

  if (!activeApp) {
    return (
      <div className="ac-panel" style={{ padding: 48, textAlign: 'center' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: '0 0 10px' }}>Create your first application</h2>
        <p style={{ color: '#8f96a3', marginBottom: 20 }}>Applications group your license keys, users, sessions, and API credentials.</p>
        <Link to="/app/apps" className="ac-btn blue"><Plus size={14} /> Go to Applications</Link>
      </div>
    );
  }

  const configSnippet = JSON.stringify(
    { name: activeApp.name, ownerid: activeApp.owner_id, ver: activeApp.version },
    null,
    2
  );

  const copyConfig = () => {
    navigator.clipboard?.writeText(configSnippet).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const maxReq = Math.max(1, ...((data?.dailyRequests || []).map((d) => d.total)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <span className="eyebrow">OVERVIEW · {activeApp.name.toUpperCase()}</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
            Application Control Room
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/app/licenses" className="ac-btn blue small"><Plus size={14} /> Generate Keys</Link>
          <Link to="/app/sandbox" className="ac-btn ghost small"><Terminal size={14} /> Open Sandbox</Link>
        </div>
      </div>

      {error && <div className="ac-badge red" style={{ padding: '10px 14px', borderRadius: 8 }}>{error}</div>}

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <KpiCard icon={Users} label="TOTAL USERS" value={data?.stats?.totalUsers ?? '—'} sub={`${data?.stats?.bannedUsers ?? 0} banned`} />
        <KpiCard icon={KeyRound} label="LICENSE KEYS" value={data?.stats?.totalLicenses ?? '—'} sub={`${data?.stats?.unusedLicenses ?? 0} unused`} />
        <KpiCard icon={Activity} label="ACTIVE SESSIONS" value={data?.stats?.activeSessions ?? '—'} sub="Validated live" tone="green" />
        <KpiCard icon={ShieldAlert} label="API REQUESTS (24H)" value={data?.stats?.requests24h ?? '—'} sub={`${data?.stats?.webhooksCount ?? 0} active webhooks`} tone="blue" />
      </div>

      {/* Chart + Config */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
        <div className="ac-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <div className="mono" style={{ fontSize: 10, color: '#7d8594', letterSpacing: '1.3px' }}>API THROUGHPUT</div>
              <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>Last 7 days</div>
            </div>
            <span className="ac-badge blue">/api/1.3/</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, paddingTop: 12 }}>
            {(data?.dailyRequests || []).map((d) => {
              const pct = Math.max(8, Math.round((d.total / maxReq) * 100));
              return (
                <div key={d.day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, height: '100%', justifyContent: 'flex-end' }}>
                  <span className="mono" style={{ fontSize: 9.5, color: '#8f96a3' }}>{d.total}</span>
                  <div
                    title={`${d.day}: ${d.ok}/${d.total} ok`}
                    style={{
                      width: '100%',
                      maxWidth: 36,
                      height: `${pct}%`,
                      borderRadius: '6px 6px 2px 2px',
                      background: 'linear-gradient(180deg, #3473ff, #155dfc55)',
                      border: '1px solid rgba(139,173,255,0.35)'
                    }}
                  />
                  <span className="mono" style={{ fontSize: 9.5, color: '#6b7280' }}>{d.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div className="mono" style={{ fontSize: 10, color: '#7d8594', letterSpacing: '1.3px' }}>CLIENT CONFIGURATION</div>
                <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>Quick Integration</div>
              </div>
              <button type="button" className="ac-btn outline-xs" onClick={copyConfig}>
                {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
              </button>
            </div>
            <pre className="mono" style={{ margin: 0, background: '#090b10', border: '1px solid #22262f', borderRadius: 9, padding: 16, fontSize: 12, color: '#b7c6e4', overflowX: 'auto' }}>
              {configSnippet}
            </pre>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, fontSize: 12, color: '#8f96a3' }}>
            <span>Status: {activeApp.paused ? <span style={{ color: '#f08e99' }}>Paused</span> : <span style={{ color: '#a6d7bb' }}>Accepting requests</span>}</span>
            <Link to="/app/apps" style={{ color: '#8badff' }}>Manage secrets →</Link>
          </div>
        </div>
      </div>

      {/* Bottom split: Recent Activity + Active Sessions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
        <div className="ac-panel" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #22262e', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>Recent Event Logs</span>
            <Link to="/app/logs" style={{ fontSize: 12, color: '#8badff' }}>View all →</Link>
          </div>
          <div style={{ padding: '8px 0' }}>
            {(data?.recentLogs || []).length === 0 && (
              <div style={{ padding: 20, color: '#7d8594', fontSize: 13 }}>No events logged yet.</div>
            )}
            {(data?.recentLogs || []).map((log) => (
              <div key={log.id} style={{ padding: '10px 20px', borderBottom: '1px solid rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, color: '#e5e9f0' }}>{log.message}</div>
                  <div className="mono" style={{ fontSize: 10, color: '#788296', marginTop: 2 }}>
                    {log.event} · {log.username || 'system'} · {formatDateTime(log.created_at)}
                  </div>
                </div>
                <span className={`ac-badge ${log.level === 'security' ? 'red' : log.level === 'warn' ? 'amber' : 'blue'}`} style={{ alignSelf: 'center' }}>
                  {log.level}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="ac-panel" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #22262e', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>Active Sessions</span>
            <Link to="/app/sessions" style={{ fontSize: 12, color: '#8badff' }}>Manage →</Link>
          </div>
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>IP</th>
                  <th>Version</th>
                </tr>
              </thead>
              <tbody>
                {(data?.activeSessions || []).length === 0 && (
                  <tr><td colSpan={3} style={{ color: '#7d8594' }}>No active authenticated sessions.</td></tr>
                )}
                {(data?.activeSessions || []).map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 500, color: '#fff' }}>{s.username || '—'}</td>
                    <td className="mono" style={{ fontSize: 11.5 }}>{s.ip}</td>
                    <td className="mono" style={{ fontSize: 11.5 }}>v{s.client_version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, sub, tone }) {
  const accent = tone === 'green' ? '#a6d7bb' : tone === 'blue' ? '#8badff' : '#d6dae2';
  return (
    <div className="ac-panel" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.3px', color: '#7d8594' }}>{label}</span>
        <Icon size={15} color={accent} />
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, letterSpacing: '-0.03em', color: '#fff', lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 11.5, color: '#7f8797', marginTop: 8 }}>{sub}</div>
    </div>
  );
}
