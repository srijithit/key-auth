import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AppWindow,
  Check,
  ChevronDown,
  CreditCard,
  FileArchive,
  FileText,
  Home,
  Key,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldBan,
  Terminal,
  UserPlus,
  Users,
  UsersRound,
  Variable,
  Webhook,
  X
} from 'lucide-react';
import { AdamAuthMark } from './BrandMark';
import SpotlightCursor from './SpotlightCursor';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'CORE',
    items: [
      { to: '/app/overview', label: 'Dashboard', icon: LayoutDashboard }
    ]
  },
  {
    label: 'MANAGE',
    items: [
      { to: '/app/licenses', label: 'Keys', icon: Key },
      { to: '/app/users', label: 'Users', icon: Users },
      { to: '/app/clients', label: 'Clients', icon: UserPlus, ownerOnly: true },
      { to: '/app/logs', label: 'Logs', icon: FileText },
      { to: '/app/api-settings', label: 'API settings', icon: Terminal },
      { to: '/app/apps', label: 'Manage apps', icon: AppWindow, ownerOnly: true }
    ]
  },
  {
    label: 'EXTRAS',
    ownerOnly: true,
    items: [
      { to: '/app/subscriptions', label: 'Subscriptions', icon: Layers },
      { to: '/app/sessions', label: 'Sessions', icon: Activity },
      { to: '/app/tokens', label: 'Tokens', icon: CreditCard },
      { to: '/app/variables', label: 'Variables', icon: Variable },
      { to: '/app/files', label: 'Files', icon: FileArchive },
      { to: '/app/webhooks', label: 'Webhooks', icon: Webhook },
      { to: '/app/rules', label: 'Rules', icon: ShieldBan },
      { to: '/app/chat', label: 'Chat', icon: MessageSquare },
      { to: '/app/team', label: 'Team', icon: UsersRound },
      { to: '/app/sandbox', label: 'API Sandbox', icon: Terminal }
    ]
  }
];

export function PageBreadcrumb({ appName }) {
  return (
    <div className="xa-breadcrumb">
      <Home size={12} />
      <span>Home</span>
      <span>/</span>
      <strong>{appName || 'ADAM Auth'}</strong>
    </div>
  );
}

export default function DashboardLayout() {
  const { account, apps, activeApp, setActiveAppId, logout, loading } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [appMenuOpen, setAppMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (loading) {
    return (
      <div className="xa-shell-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="xa-grid-bg" aria-hidden="true" />
        <div style={{ position: 'relative', zIndex: 2, color: '#9e9e9e', fontSize: 13 }}>Loading workspace…</div>
      </div>
    );
  }

  if (!account) {
    navigate('/', { replace: true });
    return null;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderSidebarBody = (isMobile = false) => (
    <>
      <Link
        to="/app/settings"
        className="xa-side-acct"
        onClick={() => isMobile && setMobileOpen(false)}
        title="Account Settings"
      >
        <div className="xa-side-avatar">
          {account.avatar_url ? (
            <img src={account.avatar_url} alt={account.full_name || account.username} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <AdamAuthMark size={30} />
          )}
        </div>
        <div className="xa-side-label" style={{ minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 6, fontFamily: 'var(--px-sidebar)' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#fafafa', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {account.full_name || account.username}
          </span>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', color: '#71717a', textTransform: 'uppercase' }}>
            | {account.role || 'CLIENT'}
          </span>
        </div>
      </Link>

      {/* App Switcher Combobox */}
      <div className="xa-app-combo-wrap">
        <button
          type="button"
          className="xa-app-combo"
          onClick={() => setAppMenuOpen((o) => !o)}
          aria-expanded={appMenuOpen}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeApp?.name || 'SELECT APP'}
          </span>
          <ChevronDown size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
        </button>

        {appMenuOpen && (
          <div className="xa-app-menu">
            {apps.length === 0 && (
              <div style={{ padding: '8px 10px', fontSize: 11.5, color: '#71717a' }}>No applications</div>
            )}
            {apps.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`xa-app-opt ${activeApp?.id === a.id ? 'selected' : ''}`}
                onClick={() => {
                  setActiveAppId(a.id);
                  setAppMenuOpen(false);
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
                {activeApp?.id === a.id && <Check size={12} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Nav Groups */}
      <nav className="xa-nav-scroll" aria-label="Dashboard navigation">
        {NAV_GROUPS.filter((g) => !g.ownerOnly || account.role !== 'client').map((group) => (
          <div key={group.label} className="xa-nav-group">
            <div className="xa-nav-group-label xa-side-label">{group.label}</div>
            {group.items
              .filter((item) => !item.ownerOnly || account.role !== 'client')
              .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  onClick={() => {
                    if (isMobile) setMobileOpen(false);
                    setAppMenuOpen(false);
                  }}
                  className={({ isActive }) => `xa-nav-item ${isActive ? 'active' : ''}`}
                >
                  <Icon strokeWidth={1.6} />
                  <span className="xa-side-label">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sign out footer */}
      <div className="xa-side-foot">
        <button type="button" className="xa-nav-item" onClick={handleLogout} title="Sign out">
          <LogOut strokeWidth={1.6} />
          <span className="xa-side-label">Sign out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="xa-shell-root">
      <div className="xa-grid-bg" aria-hidden="true" />
      <SpotlightCursor />

      {/* Mobile trigger */}
      <button
        type="button"
        className="xa-mobile-trigger"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu size={18} />
      </button>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div className="xa-side-mobile-backdrop" onClick={() => setMobileOpen(false)} />
          <aside className="xa-side-mobile-drawer">
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="xa-tbtn xa-tbtn--xs"
                aria-label="Close navigation"
              >
                <X size={14} />
              </button>
            </div>
            {renderSidebarBody(true)}
          </aside>
        </>
      )}

      {/* Floating Desktop Rail */}
      <aside
        className={`xa-side-wrap ${expanded ? 'is-expanded' : ''}`}
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => {
          setExpanded(false);
          setAppMenuOpen(false);
        }}
      >
        <div className="xa-side-rail">{renderSidebarBody(false)}</div>
      </aside>

      {/* Fluid Main Deck (no topbar) */}
      <main className={`xa-deck ${expanded ? 'is-expanded' : ''}`}>
        <div key={location.pathname} className="xa-page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
