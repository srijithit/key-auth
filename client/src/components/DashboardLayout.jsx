import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AppWindow,
  BookOpen,
  CreditCard,
  FileArchive,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldBan,
  Terminal,
  Users,
  UsersRound,
  Variable,
  Webhook,
  X
} from 'lucide-react';
import { BrandLogo } from './BrandMark';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/app/overview', label: 'Overview', icon: LayoutDashboard, roles: ['owner', 'manager', 'reseller'] },
      { to: '/app/apps', label: 'Applications', icon: AppWindow, roles: ['owner'] }
    ]
  },
  {
    label: 'Access & Licensing',
    items: [
      { to: '/app/licenses', label: 'Licenses', icon: KeyRound, roles: ['owner', 'manager', 'reseller'] },
      { to: '/app/users', label: 'Users', icon: Users, roles: ['owner', 'manager', 'reseller'] },
      { to: '/app/subscriptions', label: 'Subscriptions', icon: Layers, roles: ['owner'] },
      { to: '/app/sessions', label: 'Sessions', icon: Activity, roles: ['owner', 'manager'] },
      { to: '/app/tokens', label: 'Tokens', icon: CreditCard, roles: ['owner', 'manager'] }
    ]
  },
  {
    label: 'Toolkit & Rules',
    items: [
      { to: '/app/variables', label: 'Variables', icon: Variable, roles: ['owner', 'manager'] },
      { to: '/app/files', label: 'Files', icon: FileArchive, roles: ['owner', 'manager'] },
      { to: '/app/webhooks', label: 'Webhooks & Bots', icon: Webhook, roles: ['owner'] },
      { to: '/app/rules', label: 'Blacklists & Rules', icon: ShieldBan, roles: ['owner', 'manager'] },
      { to: '/app/chat', label: 'Chatrooms', icon: MessageSquare, roles: ['owner', 'manager'] },
      { to: '/app/logs', label: 'Event Logs', icon: ScrollText, roles: ['owner', 'manager'] }
    ]
  },
  {
    label: 'Organization',
    items: [
      { to: '/app/team', label: 'Team', icon: UsersRound, roles: ['owner'] },
      { to: '/app/sandbox', label: 'API Sandbox', icon: Terminal, roles: ['owner', 'manager'] },
      { to: '/app/settings', label: 'Account', icon: Settings, roles: ['owner', 'manager', 'reseller'] },
      { to: '/docs', label: 'Documentation', icon: BookOpen, roles: ['owner', 'manager', 'reseller'] }
    ]
  }
];

export default function DashboardLayout() {
  const { account, apps, activeApp, setActiveAppId, logout, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#090a0c', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8f96a3' }}>
        Loading ADAM CORP workspace…
      </div>
    );
  }

  if (!account) {
    navigate('/app/login', { replace: true });
    return null;
  }

  const effectiveRole = account.is_team_member ? (activeApp?.access_role || account.role) : 'owner';
  const permissions = activeApp?.permissions || {};
  const quota = permissions.key_quota !== null && permissions.key_quota !== undefined
    ? {
        total: Number(permissions.key_quota),
        used: Number(permissions.keys_used || 0),
        remaining: Math.max(0, Number(permissions.key_quota) - Number(permissions.keys_used || 0))
      }
    : null;

  const roleBadgeClass = effectiveRole === 'owner' ? 'blue' : effectiveRole === 'manager' ? 'amber' : 'green';
  const workspaceOwnerId = account.workspace_owner_id || account.owner_id;

  const handleLogout = async () => {
    await logout();
    navigate('/app/login');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: '#090a0c', color: '#f2f2f3' }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 40 }}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{
          width: 248,
          flexShrink: 0,
          background: '#0c0e12',
          borderRight: '1px solid #1f232b',
          display: 'flex',
          flexDirection: 'column',
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: sidebarOpen ? 0 : undefined,
          zIndex: 50
        }}
        className={`ac-sidebar ${sidebarOpen ? 'open' : ''}`}
      >
        <div style={{ height: 68, padding: '0 20px', borderBottom: '1px solid #1c2028', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link to="/" onClick={() => setSidebarOpen(false)}>
            <BrandLogo compact />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="ac-mobile-toggle"
            style={{ padding: 5 }}
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        {/* App switcher */}
        <div style={{ padding: '14px 14px 8px' }}>
          <label className="mono" style={{ display: 'block', fontSize: 9, letterSpacing: '1.3px', color: '#6f7787', marginBottom: 6 }}>
            {account.is_team_member ? 'ASSIGNED APPLICATION' : 'ACTIVE APPLICATION'}
          </label>
          <select
            className="ac-input"
            style={{ fontSize: 12.5, padding: '8px 10px', background: '#12151c' }}
            value={activeApp?.id || ''}
            onChange={(e) => setActiveAppId(Number(e.target.value))}
          >
            {apps.length === 0 && <option value="">No applications assigned</option>}
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} (v{a.version})
              </option>
            ))}
          </select>

          {quota && (
            <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#12151c', border: '1px solid #222834' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }} className="mono">
                <span style={{ color: '#7d8594' }}>KEY QUOTA</span>
                <span style={{ color: quota.remaining > 0 ? '#a6d7bb' : '#f08e99' }}>{quota.remaining} left</span>
              </div>
              <div style={{ height: 4, borderRadius: 99, background: '#1f2530', marginTop: 6, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${quota.total > 0 ? Math.min(100, Math.round((quota.used / quota.total) * 100)) : 100}%`,
                    height: '100%',
                    background: quota.remaining > 0 ? '#155dfc' : '#e05a67'
                  }}
                />
              </div>
              <div className="mono" style={{ fontSize: 9.5, color: '#717a8c', marginTop: 4 }}>
                {quota.used} / {quota.total} used
              </div>
            </div>
          )}
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '8px 12px 18px' }}>
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => item.roles.includes(effectiveRole));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label} style={{ marginTop: 14 }}>
                <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#5c6473', textTransform: 'uppercase', padding: '0 10px 6px' }}>
                  {group.label}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const label = item.to === '/app/settings' && effectiveRole === 'owner' ? 'Account & Billing' : item.label;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setSidebarOpen(false)}
                        style={({ isActive }) => ({
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '8px 10px',
                          borderRadius: 7,
                          fontSize: 12.8,
                          fontWeight: isActive ? 600 : 400,
                          color: isActive ? '#fff' : '#969eab',
                          background: isActive ? 'rgba(21,93,252,0.16)' : 'transparent',
                          border: isActive ? '1px solid rgba(21,93,252,0.45)' : '1px solid transparent',
                          transition: 'all 0.15s ease'
                        })}
                      >
                        <Icon size={15} />
                        <span>{label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div style={{ padding: 14, borderTop: '1px solid #1c2028', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {account.username}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
              <span className={`ac-badge ${roleBadgeClass}`} style={{ fontSize: 9, padding: '1px 6px', textTransform: 'uppercase' }}>
                {effectiveRole}
              </span>
              {effectiveRole === 'owner' && (
                <span className="mono" style={{ fontSize: 9.5, color: '#7d8594', textTransform: 'uppercase' }}>
                  {account.plan}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="ac-btn outline-xs"
            style={{ padding: 7 }}
          >
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="ac-dash-main" style={{ flex: 1, marginLeft: 248, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            height: 68,
            padding: '0 28px',
            borderBottom: '1px solid #1d2129',
            background: 'rgba(9,10,12,0.88)',
            backdropFilter: 'blur(12px)',
            position: 'sticky',
            top: 0,
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="ac-mobile-toggle"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <span className="mono" style={{ fontSize: 10.5, color: '#7d8594' }}>
              {account.is_team_member ? 'WORKSPACE: ' : 'OWNER ID: '}
              <span style={{ color: '#e5e9f0' }}>{workspaceOwnerId}</span>
            </span>
            <span className={`ac-badge ${roleBadgeClass}`} style={{ textTransform: 'uppercase', fontSize: 9.5 }}>
              {effectiveRole}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ac-badge green">
              <span className="dot-green" /> API v1.3 Live
            </span>
            {effectiveRole !== 'reseller' && (
              <Link to="/app/sandbox" className="ac-btn outline-xs" style={{ textDecoration: 'none' }}>
                <Terminal size={12} /> Test API
              </Link>
            )}
          </div>
        </header>

        <main style={{ flex: 1, padding: '28px', maxWidth: 1260, width: '100%', margin: '0 auto' }}>
          <Outlet />
        </main>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .ac-sidebar { transform: translateX(-100%); transition: transform 0.25s ease; }
          .ac-sidebar.open { transform: translateX(0); }
          .ac-dash-main { margin-left: 0 !important; }
        }
      `}</style>
    </div>
  );
}
