import React, { useRef, useState } from 'react';
import { Camera, Check, Copy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { AdamAuthMark } from '../../components/BrandMark';
import { apiFetch } from '../../lib/api';

const PLAN_CARDS = [
  { id: 'tester', name: 'Tester', desc: 'Evaluate and prototype.', monthly: 0, yearly: 0, limits: '2 apps · 10 users · 50 keys' },
  { id: 'developer', name: 'Developer', desc: 'Production licensing & teams.', monthly: 2.99, yearly: 14.99, limits: '10 apps · 10,000 users · 25k keys' },
  { id: 'seller', name: 'Seller', desc: 'Resellers, bots & Seller API.', monthly: 4.99, yearly: 24.99, limits: '50 apps · 100k users · 250k keys' }
];

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export default function SettingsPage() {
  const { account, apps, activeApp, setAccount, setPlanLimits } = useAuth();
  const isClient = account?.role === 'client';
  const [displayName, setDisplayName] = useState(account?.full_name || account?.username || '');
  const [avatarUrl, setAvatarUrl] = useState(account?.avatar_url || '');
  const [billingCycle, setBillingCycle] = useState(account?.billing_cycle || 'yearly');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fileInputRef = useRef(null);

  const copyValue = (val, key) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(key);
    setTimeout(() => setCopiedId(''), 1400);
  };

  const persistProfile = async (nextName, nextAvatar) => {
    setErr('');
    setMsg('');
    setSaving(true);
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: { display_name: nextName, avatar_url: nextAvatar }
      });
      setAccount(res.account);
      setDisplayName(res.account.full_name || res.account.username);
      setAvatarUrl(res.account.avatar_url || '');
      setMsg('Profile updated.');
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    await persistProfile(displayName.trim(), avatarUrl);
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setErr('Please choose a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setErr('Avatar image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setAvatarUrl(dataUrl);
      persistProfile(displayName.trim() || account?.username || 'User', dataUrl);
    };
    reader.readAsDataURL(file);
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">Account Settings</h1>
            <p className="xa-sub">Your profile and display preferences.</p>
          </div>
        </div>
      </div>

      {msg && <div className="xa-inline-toast ok">{msg}</div>}
      {err && <div className="xa-inline-toast err">{err}</div>}

      {/* Profile Card (Avatar Upload + 2x2 Grid — exact match to reference) */}
      <form onSubmit={saveProfile} className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head">
          <div>
            <h2 className="xa-card-title">Profile</h2>
            <p className="xa-card-sub">Avatar and display name. Login username stays fixed.</p>
          </div>
          <button type="submit" className="xa-tbtn xa-tbtn--primary xa-tbtn--sm" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>

        <div style={{ padding: 22, display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          {/* Clickable Avatar Tile */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={handleAvatarChange}
            />
            <button
              type="button"
              className="xa-avatar-uploader"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload avatar image"
              title="Click to upload avatar"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Account avatar" className="xa-avatar-img" />
              ) : (
                <AdamAuthMark size={60} />
              )}
              <span className="xa-avatar-overlay">
                <Camera size={18} />
                <span>CHANGE</span>
              </span>
            </button>
          </div>

          {/* Right Form Fields */}
          <div style={{ flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, color: '#8f8f97', marginBottom: 2 }}>
              Click the image to upload · PNG, JPG, WEBP, or GIF (animated) · max 2 MB
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              <div>
                <label className="xa-lbl" htmlFor="acct-display-name">Display name</label>
                <input
                  id="acct-display-name"
                  className="xa-input"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <span style={{ display: 'block', fontSize: 11.5, color: '#71717a', marginTop: 6 }}>
                  Visible name only — does not change your login username.
                </span>
              </div>

              <div>
                <label className="xa-lbl" htmlFor="acct-login-user">Login username</label>
                <input
                  id="acct-login-user"
                  className="xa-input"
                  disabled
                  value={account?.username || ''}
                  style={{ opacity: 0.85, cursor: 'not-allowed' }}
                />
              </div>

              <div>
                <label className="xa-lbl" htmlFor="acct-owner-id">Owner ID</label>
                <input
                  id="acct-owner-id"
                  className="xa-input xa-mono"
                  disabled
                  value={account?.owner_id || ''}
                  style={{ opacity: 0.85, cursor: 'not-allowed' }}
                />
              </div>

              <div>
                <label className="xa-lbl" htmlFor="acct-app-id">Application ID</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="acct-app-id"
                    className="xa-input xa-mono"
                    disabled
                    value={activeApp?.app_uid || 'No application assigned'}
                    style={{ opacity: 0.9, cursor: 'not-allowed' }}
                  />
                  {activeApp?.app_uid && (
                    <button
                      type="button"
                      className="xa-tbtn xa-tbtn--sm"
                      style={{ height: 38, padding: '0 10px', flexShrink: 0 }}
                      onClick={() => copyValue(activeApp.app_uid, 'active-app-id')}
                      title="Copy Application ID"
                    >
                      {copiedId === 'active-app-id' ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="xa-lbl" htmlFor="acct-sub-exp">Subscription expires</label>
                <input
                  id="acct-sub-exp"
                  className="xa-input"
                  disabled
                  value="01/01/2100, 5:30:00 am"
                  style={{ opacity: 0.85, cursor: 'not-allowed' }}
                />
              </div>
            </div>

            {/* Per-Application ID List (all apps for clients & admins) */}
            {apps.length > 0 && (
              <div
                style={{
                  marginTop: 6,
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(255,255,255,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#8f8f97' }}>
                  Application IDs ({apps.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {apps.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: activeApp?.id === a.id ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.3)',
                        border: `1px solid ${activeApp?.id === a.id ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'}`
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#fafafa' }}>{a.name}</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <code className="xa-mono" style={{ fontSize: 12, color: '#93c5fd' }}>{a.app_uid || '—'}</code>
                        {a.app_uid && (
                          <button
                            type="button"
                            className="xa-tbtn xa-tbtn--xs"
                            style={{ height: 24, padding: '0 7px' }}
                            onClick={() => copyValue(a.app_uid, `app-${a.id}`)}
                            title={`Copy ID for ${a.name}`}
                          >
                            {copiedId === `app-${a.id}` ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </form>

      {/* Owner / Admin ONLY sections */}
      {!isClient && (
        <>
          <form onSubmit={changePassword} className="xa-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h2 className="xa-card-title">Security</h2>
              <span className={`xa-badge ${account?.totp_enabled ? 'xa-badge--emerald' : 'xa-badge--amber'}`}>
                GOOGLE AUTH · {account?.totp_enabled ? 'ENABLED' : 'SETUP REQUIRED'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, alignItems: 'end' }}>
              <label>
                <span className="xa-lbl">Current Password</span>
                <input className="xa-input" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
              </label>
              <label>
                <span className="xa-lbl">New Password (min 8 chars)</span>
                <input className="xa-input" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
              </label>
              <div>
                <button type="submit" className="xa-tbtn">Update Password</button>
              </div>
            </div>
          </form>

          <section className="xa-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div>
                <h2 className="xa-card-title">Subscription Plan</h2>
                <p className="xa-card-sub">Switch plans to adjust your application, user, and license quotas.</p>
              </div>
              <div className="xa-pill-row">
                <button type="button" className={`xa-pill ${billingCycle === 'monthly' ? 'active' : ''}`} onClick={() => setBillingCycle('monthly')}>Monthly</button>
                <button type="button" className={`xa-pill ${billingCycle === 'yearly' ? 'active' : ''}`} onClick={() => setBillingCycle('yearly')}>Yearly</button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              {PLAN_CARDS.map((p) => {
                const active = account?.plan === p.id;
                const price = billingCycle === 'yearly' ? p.yearly : p.monthly;
                return (
                  <div
                    key={p.id}
                    style={{
                      padding: 18,
                      borderRadius: 12,
                      background: active ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.015)',
                      border: `1px solid ${active ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}`
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: 15, color: '#fafafa' }}>{p.name}</span>
                      {active && <span className="xa-badge xa-badge--emerald"><Check size={10} /> Current</span>}
                    </div>
                    <div style={{ fontSize: 12, color: '#8f8f97', marginTop: 4 }}>{p.desc}</div>
                    <div className="xa-num" style={{ fontSize: 26, fontWeight: 700, margin: '14px 0 6px', color: '#fafafa' }}>
                      {price === 0 ? 'Free' : `$${price}`}
                      {price > 0 && <span style={{ fontSize: 12, fontWeight: 400, color: '#71717a' }}> / {billingCycle === 'yearly' ? 'yr' : 'mo'}</span>}
                    </div>
                    <div className="xa-mono" style={{ fontSize: 10.5, color: '#71717a', marginBottom: 14 }}>{p.limits}</div>
                    <button
                      type="button"
                      disabled={active}
                      className={`xa-tbtn xa-tbtn--sm ${active ? '' : 'xa-tbtn--primary'}`}
                      style={{ width: '100%' }}
                      onClick={() => selectPlan(p.id)}
                    >
                      {active ? 'Active Plan' : `Switch to ${p.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      <style>{`
        .xa-avatar-uploader {
          position: relative;
          width: 96px;
          height: 96px;
          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #050507;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          padding: 0;
          cursor: pointer;
          flex-shrink: 0;
        }
        .xa-avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .xa-avatar-overlay {
          position: absolute;
          inset: 0;
          background: rgba(0, 0, 0, 0.62);
          color: #ffffff;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
          font-family: var(--px-font);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          opacity: 0;
          transition: opacity 160ms ease;
        }
        .xa-avatar-uploader:hover .xa-avatar-overlay,
        .xa-avatar-uploader:focus-visible .xa-avatar-overlay {
          opacity: 1;
        }
      `}</style>
    </div>
  );
}
