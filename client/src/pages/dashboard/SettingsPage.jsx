import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

const PLAN_CARDS = [
  { id: 'tester', name: 'Tester', desc: 'Evaluate and prototype.', monthly: 0, yearly: 0, limits: '2 apps · 10 users · 50 keys' },
  { id: 'developer', name: 'Developer', desc: 'Production licensing & teams.', monthly: 2.99, yearly: 14.99, limits: '10 apps · 10,000 users · 25k keys' },
  { id: 'seller', name: 'Seller', desc: 'Resellers, bots & Seller API.', monthly: 4.99, yearly: 24.99, limits: '50 apps · 100k users · 250k keys' }
];

export default function SettingsPage() {
  const { account, setAccount, setPlanLimits, activeApp } = useAuth();
  const [username, setUsername] = useState(account?.username || '');
  const [billingCycle, setBillingCycle] = useState(account?.billing_cycle || 'yearly');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const isTeamMember = Boolean(account?.is_team_member);

  const saveProfile = async (e) => {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      const res = await apiFetch('/api/auth/profile', { method: 'PATCH', body: { username } });
      setAccount(res.account);
      setMsg('Profile updated.');
    } catch (error) { setErr(error.message); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      const res = await apiFetch('/api/auth/password', { method: 'POST', body: pw });
      setPw({ currentPassword: '', newPassword: '' });
      setMsg(res.message);
    } catch (error) { setErr(error.message); }
  };

  const selectPlan = async (planId) => {
    setErr(''); setMsg('');
    try {
      const res = await apiFetch('/api/auth/plan', { method: 'PATCH', body: { plan: planId, billingCycle } });
      setAccount(res.account);
      setPlanLimits(res.planLimits);
      setMsg(res.message);
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <span className="eyebrow">{isTeamMember ? 'TEAM ACCOUNT' : 'ACCOUNT & BILLING'}</span>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
          Account Settings
        </h1>
      </div>

      {msg && <div className="ac-badge green" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        <form onSubmit={saveProfile} className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: 0 }}>Profile</h2>
          <label><span className="ac-lbl">Email</span><input className="ac-input" disabled value={account?.email || ''} /></label>
          <label>
            <span className="ac-lbl">{isTeamMember ? 'Workspace Owner ID' : 'Owner ID'}</span>
            <input className="ac-input mono" disabled value={account?.workspace_owner_id || account?.owner_id || ''} />
          </label>
          <label><span className="ac-lbl">Display Username</span><input className="ac-input" required value={username} onChange={(e) => setUsername(e.target.value)} /></label>
          <button type="submit" className="ac-btn blue small" style={{ alignSelf: 'flex-start' }}>Save Profile</button>
        </form>

        <form onSubmit={changePassword} className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: 0 }}>Security</h2>
          <label><span className="ac-lbl">Current Password</span><input className="ac-input" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></label>
          <label><span className="ac-lbl">New Password (min 8 chars)</span><input className="ac-input" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></label>
          <button type="submit" className="ac-btn ghost small" style={{ alignSelf: 'flex-start' }}>Update Password</button>
        </form>
      </div>

      {isTeamMember ? (
        <div className="ac-panel" style={{ padding: 24 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: '0 0 8px' }}>Role &amp; Workspace Access</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#9aa2b1' }}>
            You are signed in as a <strong style={{ color: '#fff', textTransform: 'uppercase' }}>{activeApp?.access_role || account?.role}</strong> member under workspace <code className="mono" style={{ color: '#8badff' }}>{account?.workspace_owner_id}</code>. Billing and plan settings are managed by the workspace owner.
          </p>
        </div>
      ) : (
        <div className="ac-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, margin: 0 }}>Subscription Plan</h2>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#8f96a3' }}>Switch plans immediately to adjust workspace quota limits in Neon Postgres.</p>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className={`ac-btn small ${billingCycle === 'monthly' ? 'blue' : 'ghost'}`} onClick={() => setBillingCycle('monthly')}>Monthly</button>
              <button type="button" className={`ac-btn small ${billingCycle === 'yearly' ? 'blue' : 'ghost'}`} onClick={() => setBillingCycle('yearly')}>Yearly</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            {PLAN_CARDS.map((p) => {
              const active = account?.plan === p.id;
              const price = billingCycle === 'yearly' ? p.yearly : p.monthly;
              return (
                <div
                  key={p.id}
                  style={{
                    padding: 20,
                    borderRadius: 10,
                    background: active ? 'rgba(21,93,252,0.12)' : '#0c0f14',
                    border: `1px solid ${active ? 'rgba(21,93,252,0.55)' : '#22262e'}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: 16 }}>{p.name}</span>
                    {active && <span className="ac-badge blue"><Check size={11} /> Current</span>}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#8f96a3', marginTop: 4 }}>{p.desc}</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, margin: '14px 0 6px' }}>
                    {price === 0 ? 'Free' : `$${price}`}
                    {price > 0 && <span style={{ fontSize: 12, color: '#8f96a3' }}> / {billingCycle === 'yearly' ? 'yr' : 'mo'}</span>}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: '#7d8594', marginBottom: 16 }}>{p.limits}</div>
                  <button type="button" disabled={active} className={`ac-btn small ${active ? 'ghost' : 'blue'}`} style={{ width: '100%' }} onClick={() => selectPlan(p.id)}>
                    {active ? 'Active Plan' : `Switch to ${p.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}
