import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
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
            <Route path="apps" element={<AppsPage />} />
            <Route path="licenses" element={<LicensesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="sessions" element={<SessionsPage />} />
            <Route path="tokens" element={<TokensPage />} />
            <Route path="variables" element={<VariablesPage />} />
            <Route path="files" element={<FilesPage />} />
            <Route path="webhooks" element={<WebhooksPage />} />
            <Route path="rules" element={<RulesPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="logs" element={<LogsPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="sandbox" element={<SandboxPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
