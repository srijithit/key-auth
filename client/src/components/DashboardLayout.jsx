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
      { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/apps', label: 'Applications', icon: AppWindow }
    ]
  },
  {
    label: 'Access & Licensing',
    items: [
      { to: '/app/licenses', label: 'Licenses', icon: KeyRound },
      { to: '/app/users', label: 'Users', icon: Users },
      { to: '/app/subscriptions', label: 'Subscriptions', icon: Layers },
      { to: '/app/sessions', label: 'Sessions', icon: Activity },
      { to: '/app/tokens', label: 'Tokens', icon: CreditCard }
    ]
  },
  {
    label: 'Toolkit & Rules',
    items: [
      { to: '/app/variables', label: 'Variables', icon: Variable },
      { to: '/app/files', label: 'Files', icon: FileArchive },
      { to: '/app/webhooks', label: 'Webhooks & Bots', icon: Webhook },
      { to: '/app/rules', label: 'Blacklists & Rules', icon: ShieldBan },
      { to: '/app/chat', label: 'Chatrooms', icon: MessageSquare },
      { to: '/app/logs', label: 'Event Logs', icon: ScrollText }
    ]
  },
  {
    label: 'Organization',
    items: [
      { to: '/app/team', label: 'Team', icon: UsersRound },
      { to: '/app/sandbox', label: 'API Sandbox', icon: Terminal },
      { to: '/app/settings', label: 'Account & Billing', icon: Settings },
      { to: '/docs', label: 'Documentation', icon: BookOpen }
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
            ACTIVE APPLICATION
          </label>
          <select
            className="ac-input"
            style={{ fontSize: 12.5, padding: '8px 10px', background: '#12151c' }}
            value={activeApp?.id || ''}
            onChange={(e) => setActiveAppId(Number(e.target.value))}
          >
            {apps.length === 0 && <option value="">No applications</option>}
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} (v{a.version})
              </option>
            ))}
          </select>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '8px 12px 18px' }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={{ marginTop: 14 }}>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#5c6473', textTransform: 'uppercase', padding: '0 10px 6px' }}>
                {group.label}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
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
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div style={{ padding: 14, borderTop: '1px solid #1c2028', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {account.username}
            </div>
            <div className="mono" style={{ fontSize: 9.5, color: '#8badff', textTransform: 'uppercase' }}>
              {account.plan} plan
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
              OWNER ID: <span style={{ color: '#e5e9f0' }}>{account.owner_id}</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ac-badge green">
              <span className="dot-green" /> API v1.3 Live
            </span>
          <Link to="/app/sandbox" className="ac-btn outline-xs" style={{ textDecoration: 'none' }}>
            <Terminal size={12} /> Test API
          </Link>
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
