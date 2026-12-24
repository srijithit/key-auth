import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [planLimits, setPlanLimits] = useState(null);
  const [plans, setPlans] = useState(null);
  const [apps, setApps] = useState([]);
  const [activeAppId, setActiveAppId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadApps = useCallback(async () => {
    const res = await apiFetch('/api/dashboard/apps');
    setApps(res.apps || []);
    setActiveAppId((prev) => {
      if (prev && (res.apps || []).some((a) => a.id === prev)) return prev;
      return res.apps?.[0]?.id || null;
    });
    return res.apps || [];
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getToken()) {
      setAccount(null);
      setApps([]);
      setActiveAppId(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch('/api/auth/me');
      setAccount(me.account);
      setPlanLimits(me.planLimits);
      setPlans(me.plans);
      await loadApps();
    } catch {
      setToken('');
      setAccount(null);
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, [loadApps]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (identifier, password, remember = true) => {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: identifier, password }
    });
    if (res.requires2fa) {
      return res;
    }
    setToken(res.token, remember);
    setAccount(res.account);
    setPlanLimits(res.planLimits);
    await loadApps();
    return res;
  };

  const register = async (username, email, password) => {
    const res = await apiFetch('/api/auth/register', { method: 'POST', body: { username, email, password } });
    if (res.requires2fa) {
      return res;
    }
    setToken(res.token);
    setAccount(res.account);
    setPlanLimits(res.planLimits);
    await loadApps();
    return res;
  };

  const verify2fa = async (challengeToken, code, remember = true) => {
    const res = await apiFetch('/api/auth/verify-2fa', {
      method: 'POST',
      body: { challengeToken, code }
    });
    setToken(res.token, remember);
    setAccount(res.account);
    setPlanLimits(res.planLimits);
    await loadApps();
    return res;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setToken('');
    setAccount(null);
    setApps([]);
    setActiveAppId(null);
  };

  const activeApp = apps.find((a) => a.id === activeAppId) || apps[0] || null;

  return (
    <AuthContext.Provider
      value={{
        account,
        setAccount,
        planLimits,
        setPlanLimits,
        plans,
        apps,
        activeApp,
        activeAppId: activeApp?.id || null,
        setActiveAppId,
        loading,
        login,
        register,
        verify2fa,
        logout,
        loadApps,
        refreshMe
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
