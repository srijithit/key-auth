import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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
import ApiSettingsPage from './pages/dashboard/ApiSettingsPage';
import ClientsPage from './pages/dashboard/ClientsPage';
import SettingsPage from './pages/dashboard/SettingsPage';
import DocsPage from './pages/DocsPage';

function OwnerOnly({ children }) {
  const { account, loading } = useAuth();
  if (loading) return null;
  if (account?.role === 'client') {
    return <Navigate to="/app/overview" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/app/login" element={<Navigate to="/" replace />} />
          <Route path="/app/register" element={<RegisterPage />} />
          <Route path="/docs" element={<DocsPage />} />

          <Route path="/app" element={<DashboardLayout />}>
            <Route index element={<Navigate to="/app/overview" replace />} />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="licenses" element={<LicensesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="logs" element={<LogsPage />} />
            <Route path="api-settings" element={<ApiSettingsPage />} />
            <Route path="settings" element={<SettingsPage />} />

            {/* Owner / Admin only categories */}
            <Route path="apps" element={<OwnerOnly><AppsPage /></OwnerOnly>} />
            <Route path="clients" element={<OwnerOnly><ClientsPage /></OwnerOnly>} />
            <Route path="subscriptions" element={<OwnerOnly><SubscriptionsPage /></OwnerOnly>} />
            <Route path="sessions" element={<OwnerOnly><SessionsPage /></OwnerOnly>} />
            <Route path="tokens" element={<OwnerOnly><TokensPage /></OwnerOnly>} />
            <Route path="variables" element={<OwnerOnly><VariablesPage /></OwnerOnly>} />
            <Route path="files" element={<OwnerOnly><FilesPage /></OwnerOnly>} />
            <Route path="webhooks" element={<OwnerOnly><WebhooksPage /></OwnerOnly>} />
            <Route path="rules" element={<OwnerOnly><RulesPage /></OwnerOnly>} />
            <Route path="chat" element={<OwnerOnly><ChatPage /></OwnerOnly>} />
            <Route path="team" element={<OwnerOnly><TeamPage /></OwnerOnly>} />
            <Route path="sandbox" element={<OwnerOnly><SandboxPage /></OwnerOnly>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
