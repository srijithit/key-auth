import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppWindow, ArrowUpRight, FileText, Key } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

function timeAgo(iso) {
  if (!iso) return '';
  const ts = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`).getTime();
  if (Number.isNaN(ts)) return '';
  const sec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

const METRIC_META = {
  events: { label: 'Events', stroke: '#ebebeb' },
  threats: { label: 'Threats', stroke: '#e5484d' },
  sessions: { label: 'Live sessions', stroke: '#34d399' },
  users: { label: 'New users', stroke: '#38bdf8' },
  keys: { label: 'Keys', stroke: '#f59e0b' }
};

const ALL_KEYS = ['events', 'keys', 'users', 'sessions', 'threats'];

function LiveAreaChart({ series, activeMetric, showAll }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const W = 940;
  const H = 236;
  const padLeft = 36;
  const padRight = 22;
  const padTop = 20;
  const padBot = 30;
  const innerW = W - padLeft - padRight;
  const innerH = H - padTop - padBot;

  const visibleKeys = showAll ? ALL_KEYS : [activeMetric];
  const maxVal = useMemo(() => {
    let m = 4;
    for (const row of series) {
      for (const k of visibleKeys) {
        const v = Number(row[k] || 0);
        if (v > m) m = v;
      }
    }
    return Math.ceil(m * 1.15);
  }, [series, visibleKeys]);

  const xFor = (i) => padLeft + (i / Math.max(1, series.length - 1)) * innerW;
  const yFor = (val) => padTop + innerH - (Number(val || 0) / Math.max(1, maxVal)) * innerH;

  const buildPath = (key) =>
    series.map((row, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(row[key]).toFixed(1)}`).join(' ');

  const hovered = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const hoverX = hoverIdx !== null ? xFor(hoverIdx) : 0;

  return (
    <div style={{ position: 'relative', width: '100%', padding: '12px 14px 12px' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 236, display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          {ALL_KEYS.map((k) => (
            <linearGradient key={k} id={`xa-live-grad-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={METRIC_META[k].stroke} stopOpacity={showAll ? '0.10' : '0.24'} />
              <stop offset="100%" stopColor={METRIC_META[k].stroke} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {/* Horizontal gridlines + Y ticks */}
        {[0, 0.5, 1].map((t) => {
          const y = padTop + innerH * (1 - t);
          const tickVal = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={W - padRight}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="rgba(255,255,255,0.34)"
                fontSize="10.5"
                fontFamily="var(--px-font)"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {/* Area & Line Series */}
        {visibleKeys.map((k) => {
          if (!series.length) return null;
          const linePath = buildPath(k);
          const areaPath = `${linePath} L ${xFor(series.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;
          return (
            <g key={k}>
              <path d={areaPath} fill={`url(#xa-live-grad-${k})`} style={{ transition: 'd 260ms ease' }} />
              <path
                d={linePath}
                fill="none"
                stroke={METRIC_META[k].stroke}
                strokeWidth={showAll && k !== activeMetric ? '1.7' : '2'}
                strokeOpacity={showAll && k !== activeMetric ? '0.82' : '1'}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Hover Crosshair & Dots */}
        {hovered && (
          <g>
            <line
              x1={hoverX}
              x2={hoverX}
              y1={padTop}
              y2={padTop + innerH}
              stroke="rgba(255,255,255,0.22)"
              strokeDasharray="3 4"
            />
            {visibleKeys.map((k) => (
              <circle
                key={k}
                cx={hoverX}
                cy={yFor(hovered[k])}
                r="4.2"
                fill={METRIC_META[k].stroke}
                stroke="#0a0a0c"
                strokeWidth="2"
              />
            ))}
          </g>
        )}

        {/* X Labels & Hit Targets */}
        {series.map((row, i) => {
          const x = xFor(i);
          const colW = innerW / Math.max(1, series.length);
          return (
            <g key={row.day}>
              {i % 2 === 0 || i === series.length - 1 ? (
                <text
                  x={x}
                  y={H - 8}
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.42)"
                  fontSize="11"
                  fontFamily="var(--px-font)"
                >
                  {row.label}
                </text>
              ) : null}
              <rect
                x={x - colW / 2}
                y={0}
                width={colW}
                height={H}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            </g>
          );
        })}
      </svg>

      {/* Hover Tooltip */}
      {hovered && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: `min(calc(100% - 170px), max(14px, ${(hoverX / W) * 100}%))`,
            transform: 'translateX(-50%)',
            background: '#111114',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: 9,
            padding: '8px 12px',
            fontSize: 11.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            pointerEvents: 'none',
            boxShadow: '0 12px 32px rgba(0,0,0,0.72)',
            minWidth: 132
          }}
        >
          <div className="xa-mono" style={{ fontSize: 10, color: '#71717a', marginBottom: 2 }}>
            {hovered.label}
          </div>
          {visibleKeys.map((k) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#d4d4d8' }}>
                <span style={{ width: 7, height: 7, borderRadius: 2, background: METRIC_META[k].stroke }} />
                {METRIC_META[k].label}
              </span>
              <strong className="xa-num" style={{ color: '#fff' }}>{hovered[k]}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OverviewPage() {
  const { account, apps, activeApp } = useAuth();
  const [data, setData] = useState(null);
  const [metric, setMetric] = useState('events');
  const [showAll, setShowAll] = useState(true);
  const [lastSync, setLastSync] = useState('');
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async () => {
    if (!activeApp?.id) return;
    const ov = await apiFetch(`/api/dashboard/apps/${activeApp.id}/overview`);
    setData(ov);
    setLastSync(ov.updatedAt || new Date().toISOString());
    setError('');
  }, [activeApp?.id]);

  // Initial load + live 5s polling when tab is visible
  useEffect(() => {
    if (!activeApp?.id) return undefined;
    fetchOverview().catch((e) => setError(e.message));
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchOverview().catch(() => {});
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeApp?.id, fetchOverview]);

  const keyStats = useMemo(() => {
    const total = Number(data?.stats?.totalLicenses || 0);
    const used = Number(data?.stats?.usedLicenses || 0);
    const free = Number(data?.stats?.unusedLicenses || 0);
    const paused = Number(data?.stats?.pausedLicenses || 0);
    const banned = Number(data?.stats?.bannedLicenses || 0);
    const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
    return { total, used, free, paused, banned, pct };
  }, [data?.stats]);

  if (!activeApp) {
    return (
      <div className="xa-card" style={{ padding: 52, textAlign: 'center' }}>
        <h2 className="xa-h1" style={{ marginBottom: 8 }}>Create your first application</h2>
        <p className="xa-sub" style={{ marginBottom: 22 }}>Applications group your license keys, users, sessions, and API credentials.</p>
        <Link to="/app/apps" className="xa-tbtn xa-tbtn--primary">
          <AppWindow size={14} /> Manage apps
        </Link>
      </div>
    );
  }

  const deltas = data?.stats?.deltas || {};
  const series = data?.series14 || [];

  const kpis = [
    {
      id: 'events',
      label: 'EVENTS',
      value: data?.stats?.requests24h ?? 0,
      sub: `${data?.stats?.eventsToday ?? 0} today`,
      delta: deltas.events || '0%'
    },
    {
      id: 'threats',
      label: 'THREATS',
      value: data?.stats?.bannedUsers ?? 0,
      sub: `${data?.stats?.threatsToday ?? 0} today`,
      delta: deltas.threats || '0%'
    },
    {
      id: 'sessions',
      label: 'LIVE SESSIONS',
      value: data?.stats?.activeSessions ?? 0,
      sub: `${data?.stats?.activeSessions ?? 0} online now`,
      delta: deltas.sessions || '0%'
    },
    {
      id: 'users',
      label: 'NEW USERS',
      value: data?.stats?.totalUsers ?? 0,
      sub: `${data?.stats?.usersToday ?? 0} today`,
      delta: deltas.users || '0%'
    },
    {
      id: 'keys',
      label: 'MY KEYS',
      value: keyStats.total,
      sub: `${keyStats.used} used · ${keyStats.free} free`,
      delta: deltas.keys || '0%'
    }
  ];

  const totalKeysBar = Math.max(1, keyStats.used + keyStats.free + keyStats.paused + keyStats.banned);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Page Header */}
      <div className="xa-page-head">
        <div>
          <div className="xa-eyebrow">
            <span className="xa-eyebrow-bar" />
            <span>{account?.role || 'CLIENT'}</span>
            <span className="xa-sq-dot" />
            <span style={{ textTransform: 'none', letterSpacing: 0, fontFamily: 'var(--px-font)', color: '#a1a1aa' }}>
              {data?.stats?.activeSessions ?? 0} online
            </span>
          </div>
          <h1 className="xa-h1 xa-h1--welcome">Welcome, {account?.full_name || account?.username || 'Admin'}</h1>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/app/licenses" className="xa-tbtn"><Key size={14} /> Keys</Link>
          <Link to="/app/logs" className="xa-tbtn"><FileText size={14} /> Logs</Link>
          {account?.role !== 'client' && (
            <Link to="/app/apps" className="xa-tbtn"><AppWindow size={14} /> Apps</Link>
          )}
        </div>
      </div>

      {error && <div className="xa-inline-toast err">{error}</div>}

      {/* Top Unified 5-KPI Selector + Live Multi-Series Area Chart Card */}
      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-kpi-strip">
          {kpis.map((k) => {
            const active = !showAll && metric === k.id;
            const deltaColor = k.delta.startsWith('-')
              ? '#fb7185'
              : k.delta.startsWith('+') && k.delta !== '+0%'
                ? '#34d399'
                : '#71717a';
            return (
              <button
                key={k.id}
                type="button"
                className={`xa-kpi-tab ${active ? 'active' : ''}`}
                onClick={() => {
                  setShowAll(false);
                  setMetric(k.id);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontFamily: 'var(--px-font)', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: '#8f8f97' }}>
                    {k.label}
                  </span>
                  <span className="xa-mono" style={{ fontSize: 10, fontWeight: 500, color: deltaColor }}>
                    {k.delta}
                  </span>
                </div>
                <div className="xa-num" style={{ fontSize: 24, fontWeight: 700, color: '#fafafa', lineHeight: 1.15, marginTop: 10 }}>
                  {k.value}
                </div>
                <div style={{ fontFamily: 'var(--px-font)', fontSize: 11, fontWeight: 400, color: '#71717a', marginTop: 4 }}>{k.sub}</div>
              </button>
            );
          })}
        </div>

        {/* Live Graph Bar & Legend */}
        <div
          style={{
            padding: '10px 18px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <span className="xa-badge xa-badge--emerald" style={{ fontSize: 10 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399' }} />
              LIVE · 5s
            </span>
            {showAll ? (
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                {ALL_KEYS.map((k) => (
                  <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: 'var(--px-font)', fontSize: 11.5, color: '#a1a1aa' }}>
                    <span style={{ width: 8, height: 2.5, borderRadius: 2, background: METRIC_META[k].stroke }} />
                    {METRIC_META[k].label}
                  </span>
                ))}
              </div>
            ) : (
              <span style={{ fontFamily: 'var(--px-font)', fontSize: 12, color: '#a1a1aa' }}>
                Showing <strong style={{ color: '#fafafa' }}>{METRIC_META[metric].label}</strong> (last 14 days)
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {lastSync && (
              <span className="xa-mono" style={{ fontSize: 10.5, color: '#71717a' }}>
                Updated {new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              className={`xa-pill ${showAll ? 'active' : ''}`}
              onClick={() => setShowAll((prev) => !prev)}
            >
              All series
            </button>
          </div>
        </div>

        <LiveAreaChart series={series} activeMetric={metric} showAll={showAll} />
      </section>

      {/* 2-Column Middle Grid: Key Distribution + Recent Activity */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <section className="xa-card">
          <div className="xa-card-head">
            <div>
              <h2 className="xa-card-title xa-card-title--sm">Key distribution</h2>
            </div>
            <span style={{ fontSize: 12, color: '#71717a' }}>{keyStats.total} keys across app</span>
          </div>

          <div style={{ padding: 20 }}>
            <div style={{ height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.06)', display: 'flex', overflow: 'hidden', marginBottom: 18 }}>
              <div style={{ width: `${(keyStats.used / totalKeysBar) * 100}%`, background: '#34d399' }} />
              <div style={{ width: `${(keyStats.free / totalKeysBar) * 100}%`, background: '#52525b' }} />
              <div style={{ width: `${(keyStats.paused / totalKeysBar) * 100}%`, background: '#fbbf24' }} />
              <div style={{ width: `${(keyStats.banned / totalKeysBar) * 100}%`, background: '#fb7185' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {[
                { label: 'Used', color: '#34d399', count: keyStats.used },
                { label: 'Free', color: '#71717a', count: keyStats.free },
                { label: 'Paused', color: '#fbbf24', count: keyStats.paused },
                { label: 'Banned', color: '#fb7185', count: keyStats.banned }
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 8,
                    padding: '11px 13px',
                    background: 'rgba(255,255,255,0.02)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#d4d4d8' }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: item.color }} />
                    {item.label}
                  </span>
                  <span className="xa-num" style={{ fontSize: 12.5, color: '#fafafa', fontWeight: 600 }}>
                    {item.count} <span style={{ color: '#71717a', fontWeight: 400 }}>({keyStats.pct(item.count)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="xa-card" style={{ overflow: 'hidden' }}>
          <div className="xa-card-head">
            <div>
              <h2 className="xa-card-title xa-card-title--sm">Recent activity</h2>
              <p className="xa-card-sub">Latest client and panel events</p>
            </div>
            <Link to="/app/logs" className="xa-tbtn xa-tbtn--sm">
              View logs <ArrowUpRight size={13} />
            </Link>
          </div>

          <div>
            {(data?.recentLogs || []).length === 0 && (
              <div style={{ padding: 24, fontSize: 13, color: '#71717a' }}>No recent events recorded yet.</div>
            )}
            {(data?.recentLogs || []).slice(0, 5).map((log) => (
              <div
                key={log.id}
                style={{
                  padding: '12px 20px',
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 11
                }}
              >
                <span
                  className={`xa-badge ${
                    log.level === 'security' || log.level === 'error'
                      ? 'xa-badge--rose'
                      : log.level === 'warn'
                        ? 'xa-badge--amber'
                        : log.event?.includes('license') || log.event?.includes('key')
                          ? 'xa-badge--sky'
                          : 'xa-badge--muted'
                  }`}
                  style={{ marginTop: 2 }}
                >
                  {log.event?.includes('license') ? 'KEYS' : log.level}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontFamily: 'var(--px-font)', fontSize: 14, fontWeight: 500, color: '#f4f4f5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {log.message}
                  </div>
                  <div style={{ fontFamily: 'var(--px-font)', fontSize: 11, color: '#71717a', marginTop: 2 }}>
                    <span style={{ fontWeight: 600, color: '#9e9e9e' }}>{log.username || 'system'}</span>
                    <span style={{ fontWeight: 400 }}> · {timeAgo(log.created_at)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Full-Width Card: My Applications */}
      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head">
          <div>
            <h2 className="xa-card-title xa-card-title--sm">My applications</h2>
            <p className="xa-card-sub">Apps assigned to your account.</p>
          </div>
          {account?.role !== 'client' && (
            <Link to="/app/apps" className="xa-tbtn xa-tbtn--sm">
              Manage <ArrowUpRight size={13} />
            </Link>
          )}
        </div>

        <div className="xa-table-wrap">
          <table className="xa-table">
            <thead>
              <tr>
                <th>App</th>
                <th>Keys</th>
                <th>Users</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {apps.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ color: '#71717a' }}>No applications created yet.</td>
                </tr>
              )}
              {apps.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 600, color: '#fafafa' }}>{a.name}</td>
                  <td className="xa-num">{a.license_count}</td>
                  <td className="xa-num">{a.user_count}</td>
                  <td>
                    <span className={`xa-badge ${a.paused ? 'xa-badge--amber' : 'xa-badge--emerald'}`}>
                      {a.paused ? 'PAUSED' : 'ACTIVE'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
