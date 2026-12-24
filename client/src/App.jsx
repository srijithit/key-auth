import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardLayout from './components/DashboardLayout';
import OverviewPage from './pages/dashboard/OverviewPage';
import AppsPage from './pages/dashboard/AppsPage';
import LicensesPage from './pages/dashboard/LicensesPage';
import UsersPage from './pages/dashboard/UsersPage';
import SessionsPage from './pages/dashboard/SessionsPage';
import { FilesPage, SubscriptionsPage, TokensPage, VariablesPage } from './pages/dashboard/ToolkitPages';
import { ChatPage, LogsPage, RulesPage, TeamPage, WebhooksPage } from './pages/dashboard/OpsPages';
import SandboxPage from './pages/dashboard/SandboxPage';
import SettingsPage from './pages/dashboard/SettingsPage';
import DocsPage from './pages/DocsPage';
import { BlogArticlePage, BlogListPage } from './pages/BlogPages';
import { GdprPage, PrivacyPage, TermsPage } from './pages/LegalPages';

function RoleGate({ allow, children }) {
  const { account, activeApp } = useAuth();
  const effectiveRole = account?.is_team_member ? (activeApp?.access_role || account?.role) : 'owner';
  if (!allow.includes(effectiveRole)) {
    return (
      <div className="ac-panel" style={{ padding: 48, textAlign: 'center', maxWidth: 520, margin: '48px auto' }}>
        <ShieldAlert size={28} color="#f08e99" style={{ margin: '0 auto 14px' }} />
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: '0 0 8px' }}>Access Restricted</h2>
        <p style={{ color: '#8f96a3', fontSize: 13.5, marginBottom: 22 }}>
          Your role (<strong style={{ textTransform: 'uppercase', color: '#e5e9f0' }}>{effectiveRole}</strong>) does not have permission to view this section.
        </p>
        <Link to="/app/overview" className="ac-btn blue small">Back to Overview</Link>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/blog" element={<BlogListPage />} />
          <Route path="/blog/:slug" element={<BlogArticlePage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/gdpr" element={<GdprPage />} />

          <Route path="/app/login" element={<LoginPage />} />
          <Route path="/app/register" element={<RegisterPage />} />

          <Route path="/app" element={<DashboardLayout />}>
            <Route index element={<Navigate to="/app/overview" replace />} />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="apps" element={<RoleGate allow={['owner']}><AppsPage /></RoleGate>} />
            <Route path="licenses" element={<LicensesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="subscriptions" element={<RoleGate allow={['owner']}><SubscriptionsPage /></RoleGate>} />
            <Route path="sessions" element={<RoleGate allow={['owner', 'manager']}><SessionsPage /></RoleGate>} />
            <Route path="tokens" element={<RoleGate allow={['owner', 'manager']}><TokensPage /></RoleGate>} />
            <Route path="variables" element={<RoleGate allow={['owner', 'manager']}><VariablesPage /></RoleGate>} />
            <Route path="files" element={<RoleGate allow={['owner', 'manager']}><FilesPage /></RoleGate>} />
            <Route path="webhooks" element={<RoleGate allow={['owner']}><WebhooksPage /></RoleGate>} />
            <Route path="rules" element={<RoleGate allow={['owner', 'manager']}><RulesPage /></RoleGate>} />
            <Route path="chat" element={<RoleGate allow={['owner', 'manager']}><ChatPage /></RoleGate>} />
            <Route path="logs" element={<RoleGate allow={['owner', 'manager']}><LogsPage /></RoleGate>} />
            <Route path="team" element={<RoleGate allow={['owner']}><TeamPage /></RoleGate>} />
            <Route path="sandbox" element={<RoleGate allow={['owner', 'manager']}><SandboxPage /></RoleGate>} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
