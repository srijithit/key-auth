import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { apiFetch, formatDate } from '../../lib/api';

function generatePassword(length = 14) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export default function ClientsPage() {
  const { activeApp, apps, account, loadApps } = useAuth();
  const [clients, setClients] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editModal, setEditModal] = useState(null); // { id, name, email, username, app_ids }
  const [appsModal, setAppsModal] = useState(null); // client object
  const [newAppName, setNewAppName] = useState('');
  const [newAppVersion, setNewAppVersion] = useState('1.0');
  const [creatingApp, setCreatingApp] = useState(false);
  const [guideModal, setGuideModal] = useState(null); // { accessGuide, totp, clientName, username }
  const [authModal, setAuthModal] = useState(null); // { client, totp }
  const [copied, setCopied] = useState('');
  const [countdown, setCountdown] = useState(30);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    username: '',
    password: '',
    appIds: []
  });

  const load = useCallback(async () => {
    const res = await apiFetch('/api/dashboard/clients');
    setClients(res.clients || []);
  }, []);

  useEffect(() => {
    if (account?.role === 'client') return;
    load().catch((e) => setErr(e.message));
  }, [account?.role, load]);

  // Live refresh countdown for open Authenticator modals
  useEffect(() => {
    const activeClientId = authModal?.client?.id || guideModal?.clientId;
    if (!activeClientId) return undefined;
    const tick = () => {
      const rem = 30 - (Math.floor(Date.now() / 1000) % 30);
      setCountdown(rem);
      if (rem === 30) {
        apiFetch(`/api/dashboard/clients/${activeClientId}/authenticator`)
          .then((res) => {
            setAuthModal((prev) => (prev?.client?.id === activeClientId ? { client: res.client, totp: res.totp } : prev));
            setGuideModal((prev) => (prev?.clientId === activeClientId ? { ...prev, totp: res.totp } : prev));
          })
          .catch(() => {});
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [authModal?.client?.id, guideModal?.clientId]);

  if (account?.role === 'client') {
    return (
      <div className="xa-card" style={{ padding: 36 }}>
        <h2 className="xa-card-title">Owner access required</h2>
        <p className="xa-card-sub" style={{ marginTop: 6 }}>Only the workspace owner can create or manage client logins.</p>
      </div>
    );
  }

  const openCreate = () => {
    setForm({
      name: '',
      email: '',
      username: '',
      password: generatePassword(14),
      appIds: apps.map((a) => a.id)
    });
    setCreateOpen(true);
  };

  const toggleFormApp = (appId) => {
    setForm((prev) => ({
      ...prev,
      appIds: prev.appIds.includes(appId) ? prev.appIds.filter((id) => id !== appId) : [...prev.appIds, appId]
    }));
  };

  const createClient = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/api/dashboard/clients', {
        method: 'POST',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          username: form.username.trim(),
          password: form.password,
          appIds: form.appIds
        }
      });
      setCreateOpen(false);
      setGuideModal({
        clientId: res.client.id,
        clientName: res.client.name,
        username: res.client.username,
        accessGuide: res.accessGuide,
        totp: res.totp
      });
      setMsg(`Client login "${res.client.username}" created with Authenticator key.`);
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const openAuthenticator = async (c) => {
    setErr('');
    try {
      const res = await apiFetch(`/api/dashboard/clients/${c.id}/authenticator`);
      setAuthModal({ client: res.client, totp: res.totp });
    } catch (error) {
      setErr(error.message);
    }
  };

  const reset2fa = async (c) => {
    if (!window.confirm(`Reset Google Authenticator for "${c.username}"? A new setup key & QR code will be generated.`)) return;
    const res = await apiFetch(`/api/dashboard/clients/${c.id}`, { method: 'PATCH', body: { action: 'reset_2fa' } });
    setMsg(res.message);
    if (res.totp) {
      setAuthModal({ client: { ...c, totp_enabled: false }, totp: res.totp });
    }
    load();
  };

  const resetPassword = async (c) => {
    const newPassword = generatePassword(14);
    if (!window.confirm(`Generate a new password for "${c.username}"?`)) return;
    const res = await apiFetch(`/api/dashboard/clients/${c.id}`, { method: 'PATCH', body: { action: 'reset_password', password: newPassword } });
    const authRes = await apiFetch(`/api/dashboard/clients/${c.id}/authenticator`).catch(() => null);
    setGuideModal({
      clientId: c.id,
      clientName: c.name,
      username: c.username,
      accessGuide: res.accessGuide,
      totp: authRes?.totp || null
    });
    setMsg(`Password reset for "${c.username}".`);
    load();
  };

  const toggleDisable = async (c) => {
    await apiFetch(`/api/dashboard/clients/${c.id}`, { method: 'PATCH', body: { action: 'toggle_disable' } });
    load();
  };

  const createInlineApp = async (onCreated) => {
    const cleanName = newAppName.trim();
    if (cleanName.length < 2) {
      setErr('Application name must be at least 2 characters.');
      return;
    }
    setCreatingApp(true);
    setErr('');
    try {
      const res = await apiFetch('/api/dashboard/apps', {
        method: 'POST',
        body: { name: cleanName, version: newAppVersion.trim() || '1.0' }
      });
      await loadApps();
      if (onCreated && res.app?.id) onCreated(res.app.id);
      setNewAppName('');
      setNewAppVersion('1.0');
      setMsg(`Application "${res.app.name}" created and selected.`);
    } catch (error) {
      setErr(error.message);
    } finally {
      setCreatingApp(false);
    }
  };

  const openEdit = (c) => {
    setErr('');
    setNewAppName('');
    setNewAppVersion('1.0');
    setEditModal({
      id: c.id,
      name: c.name,
      email: c.email,
      username: c.username,
      app_ids: [...(c.app_ids || [])]
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch(`/api/dashboard/clients/${editModal.id}`, {
        method: 'PATCH',
        body: {
          action: 'update_profile',
          name: editModal.name.trim(),
          email: editModal.email.trim(),
          username: editModal.username.trim(),
          appIds: editModal.app_ids
        }
      });
      setEditModal(null);
      setMsg(res.message || 'Client updated.');
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const saveApps = async (e) => {
    e.preventDefault();
    if (!appsModal) return;
    setErr('');
    try {
      await apiFetch(`/api/dashboard/clients/${appsModal.id}`, {
        method: 'PATCH',
        body: { action: 'update_apps', appIds: appsModal.app_ids }
      });
      setAppsModal(null);
      setMsg('Updated assigned applications.');
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete client login "${c.username}" permanently?`)) return;
    await apiFetch(`/api/dashboard/clients/${c.id}`, { method: 'DELETE' });
    setMsg(`Deleted client "${c.username}".`);
    load();
  };

  const copyText = (text, key) => {
    navigator.clipboard?.writeText(text || '').catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(''), 1500);
  };

  const downloadGuide = () => {
    const blob = new Blob([guideModal?.accessGuide || ''], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'adam-auth-client-access-guide.txt';
    a.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">Clients</h1>
            <p className="xa-sub">Create client logins with mandatory Google Authenticator verification and exportable access guides.</p>
          </div>
          <button type="button" className="xa-tbtn xa-tbtn--primary" onClick={openCreate}>
            <UserPlus size={14} /> Create client
          </button>
        </div>
      </div>

      {msg && <div className="xa-inline-toast ok">{msg}</div>}
      {err && <div className="xa-inline-toast err">{err}</div>}

      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head">
          <div>
            <h2 className="xa-card-title">Client accounts ({clients.length})</h2>
            <p className="xa-card-sub">Every client must verify with Google Authenticator after entering their email/username and password.</p>
          </div>
          <button type="button" className="xa-tbtn xa-tbtn--sm" onClick={() => load().catch(() => {})}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        <div className="xa-table-wrap">
          <table className="xa-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Username</th>
                <th>Assigned Apps</th>
                <th>2FA</th>
                <th>Status</th>
                <th>Created</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {clients.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ color: '#71717a' }}>No client logins yet. Click &ldquo;Create client&rdquo; to add one.</td>
                </tr>
              )}
              {clients.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontWeight: 600, color: '#fafafa' }}>{c.name}</div>
                    <div style={{ fontSize: 11.5, color: '#71717a' }}>{c.email}</div>
                  </td>
                  <td className="xa-mono" style={{ color: '#e4e4e7' }}>{c.username}</td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {(c.app_names || []).length === 0 && <span className="xa-badge xa-badge--muted">None</span>}
                      {(c.app_names || []).map((n) => (
                        <span key={n} className="xa-badge xa-badge--sky">{n}</span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span className={`xa-badge ${c.totp_enabled ? 'xa-badge--emerald' : 'xa-badge--amber'}`}>
                      {c.totp_enabled ? 'ACTIVE' : 'SETUP PENDING'}
                    </span>
                  </td>
                  <td>
                    <span className={`xa-badge ${c.disabled ? 'xa-badge--rose' : 'xa-badge--emerald'}`}>
                      {c.disabled ? 'DISABLED' : 'ACTIVE'}
                    </span>
                  </td>
                  <td style={{ fontSize: 12, color: '#9e9e9e', whiteSpace: 'nowrap' }}>{formatDate(c.created_at)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => openEdit(c)} title="Edit client details & apps">
                        <Pencil size={11} /> Edit
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => openAuthenticator(c)} title="View Google Authenticator QR & code">
                        <QrCode size={11} /> Auth code
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => { setNewAppName(''); setNewAppVersion('1.0'); setAppsModal({ ...c, app_ids: [...(c.app_ids || [])] }); }}>
                        Apps
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => reset2fa(c)} title="Reset Google Authenticator">
                        <ShieldCheck size={11} /> Reset 2FA
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => resetPassword(c)} title="Reset password">
                        <KeyRound size={11} /> Password
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => toggleDisable(c)}>
                        {c.disabled ? 'Enable' : 'Disable'}
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs xa-tbtn--danger" onClick={() => remove(c)}>
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create Client Modal */}
      {createOpen && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setCreateOpen(false)}>
          <form className="xa-cl-modal" onSubmit={createClient} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cl-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-cl-icon-tile">
                  <UserPlus size={17} strokeWidth={1.9} />
                </div>
                <div>
                  <h3>Create client login</h3>
                  <p>Assign applications and generate a copyable access guide.</p>
                </div>
              </div>
              <button type="button" className="xa-cl-close" onClick={() => setCreateOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="xa-cl-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label className="xa-cl-field">
                  <span className="xa-cl-label">Name</span>
                  <input className="xa-cl-input" required placeholder="e.g. ADAM CORP" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </label>
                <label className="xa-cl-field">
                  <span className="xa-cl-label">Username</span>
                  <input className="xa-cl-input" required minLength={3} placeholder="e.g. client01" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                </label>
              </div>

              <label className="xa-cl-field">
                <span className="xa-cl-label">Email</span>
                <input className="xa-cl-input" type="email" required placeholder="client@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>

              <div className="xa-cl-field">
                <span className="xa-cl-label">Password</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="xa-cl-input xa-mono" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" className="xa-cl-gen-btn" onClick={() => setForm((p) => ({ ...p, password: generatePassword(14) }))}>
                    Generate
                  </button>
                </div>
              </div>

              <div className="xa-cl-field">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="xa-cl-label">Assigned applications</span>
                  {apps.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, fontSize: 11.5 }}>
                      <button type="button" className="xa-cl-link" onClick={() => setForm((p) => ({ ...p, appIds: apps.map((a) => a.id) }))}>Select all</button>
                      <button type="button" className="xa-cl-link" onClick={() => setForm((p) => ({ ...p, appIds: [] }))}>Clear</button>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 130, overflowY: 'auto' }}>
                  {apps.length === 0 && <div style={{ fontSize: 12, color: '#71717a' }}>No applications yet — create one below.</div>}
                  {apps.map((a) => (
                    <label key={a.id} className="xa-cl-app-row">
                      <input
                        type="checkbox"
                        checked={form.appIds.includes(a.id)}
                        onChange={() => toggleFormApp(a.id)}
                        style={{ accentColor: '#1a73e8', width: 15, height: 15 }}
                      />
                      <span>{a.name}</span>
                    </label>
                  ))}
                </div>
                <InlineAddApp
                  name={newAppName}
                  version={newAppVersion}
                  busy={creatingApp}
                  onName={setNewAppName}
                  onVersion={setNewAppVersion}
                  onAdd={() => createInlineApp((newId) => setForm((p) => ({ ...p, appIds: [...new Set([...p.appIds, newId])] })))}
                />
              </div>
            </div>

            <div className="xa-cl-foot">
              <button type="button" className="xa-tbtn" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" className="xa-cl-submit-btn">
                <CheckCircle2 size={14} /> Create client
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Edit Client Modal */}
      {editModal && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setEditModal(null)}>
          <form className="xa-cl-modal" style={{ maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column' }} onSubmit={saveEdit} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cl-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-cl-icon-tile">
                  <Pencil size={16} strokeWidth={1.9} />
                </div>
                <div>
                  <h3>Edit client</h3>
                  <p>Update details and assigned applications for <strong>{editModal.username}</strong>.</p>
                </div>
              </div>
              <button type="button" className="xa-cl-close" onClick={() => setEditModal(null)}><X size={15} /></button>
            </div>
            <div className="xa-cl-body" style={{ overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label className="xa-cl-field">
                  <span className="xa-cl-label">Name</span>
                  <input className="xa-cl-input" required value={editModal.name} onChange={(e) => setEditModal({ ...editModal, name: e.target.value })} />
                </label>
                <label className="xa-cl-field">
                  <span className="xa-cl-label">Username</span>
                  <input className="xa-cl-input" required minLength={3} value={editModal.username} onChange={(e) => setEditModal({ ...editModal, username: e.target.value })} />
                </label>
              </div>
              <label className="xa-cl-field">
                <span className="xa-cl-label">Email</span>
                <input className="xa-cl-input" type="email" required value={editModal.email} onChange={(e) => setEditModal({ ...editModal, email: e.target.value })} />
              </label>

              <div className="xa-cl-field">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="xa-cl-label">Assigned applications</span>
                  {apps.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, fontSize: 11.5 }}>
                      <button type="button" className="xa-cl-link" onClick={() => setEditModal((p) => ({ ...p, app_ids: apps.map((a) => a.id) }))}>Select all</button>
                      <button type="button" className="xa-cl-link" onClick={() => setEditModal((p) => ({ ...p, app_ids: [] }))}>Clear</button>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                  {apps.length === 0 && <div style={{ fontSize: 12, color: '#71717a' }}>No applications yet — add one below.</div>}
                  {apps.map((a) => (
                    <label key={a.id} className="xa-cl-app-row">
                      <input
                        type="checkbox"
                        checked={editModal.app_ids.includes(a.id)}
                        onChange={() =>
                          setEditModal((prev) => ({
                            ...prev,
                            app_ids: prev.app_ids.includes(a.id)
                              ? prev.app_ids.filter((id) => id !== a.id)
                              : [...prev.app_ids, a.id]
                          }))
                        }
                        style={{ accentColor: '#1a73e8', width: 15, height: 15 }}
                      />
                      <span>{a.name}</span>
                    </label>
                  ))}
                </div>
                <InlineAddApp
                  name={newAppName}
                  version={newAppVersion}
                  busy={creatingApp}
                  onName={setNewAppName}
                  onVersion={setNewAppVersion}
                  onAdd={() => createInlineApp((newId) => setEditModal((p) => ({ ...p, app_ids: [...new Set([...p.app_ids, newId])] })))}
                />
              </div>
            </div>
            <div className="xa-cl-foot">
              <button type="button" className="xa-tbtn" onClick={() => setEditModal(null)}>Cancel</button>
              <button type="submit" className="xa-cl-submit-btn"><CheckCircle2 size={14} /> Save changes</button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Assign / Add Apps Modal */}
      {appsModal && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setAppsModal(null)}>
          <form className="xa-cl-modal" style={{ maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column' }} onSubmit={saveApps} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cl-head">
              <div>
                <h3>Assigned apps · {appsModal.username}</h3>
                <p>Select existing applications or create a new one right here.</p>
              </div>
              <button type="button" className="xa-cl-close" onClick={() => setAppsModal(null)}><X size={15} /></button>
            </div>
            <div className="xa-cl-body" style={{ overflowY: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="xa-cl-label">Applications ({appsModal.app_ids.length} selected)</span>
                {apps.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, fontSize: 11.5 }}>
                    <button type="button" className="xa-cl-link" onClick={() => setAppsModal((p) => ({ ...p, app_ids: apps.map((a) => a.id) }))}>Select all</button>
                    <button type="button" className="xa-cl-link" onClick={() => setAppsModal((p) => ({ ...p, app_ids: [] }))}>Clear</button>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                {apps.length === 0 && <div style={{ fontSize: 12, color: '#71717a' }}>No applications yet — add one below.</div>}
                {apps.map((a) => (
                  <label key={a.id} className="xa-cl-app-row">
                    <input
                      type="checkbox"
                      checked={appsModal.app_ids.includes(a.id)}
                      onChange={() =>
                        setAppsModal((prev) => ({
                          ...prev,
                          app_ids: prev.app_ids.includes(a.id)
                            ? prev.app_ids.filter((id) => id !== a.id)
                            : [...prev.app_ids, a.id]
                        }))
                      }
                      style={{ accentColor: '#1a73e8', width: 15, height: 15 }}
                    />
                    <span>{a.name}</span>
                  </label>
                ))}
              </div>
              <InlineAddApp
                name={newAppName}
                version={newAppVersion}
                busy={creatingApp}
                onName={setNewAppName}
                onVersion={setNewAppVersion}
                onAdd={() => createInlineApp((newId) => setAppsModal((p) => ({ ...p, app_ids: [...new Set([...p.app_ids, newId])] })))}
              />
            </div>
            <div className="xa-cl-foot">
              <button type="button" className="xa-tbtn" onClick={() => setAppsModal(null)}>Cancel</button>
              <button type="submit" className="xa-cl-submit-btn"><Plus size={14} /> Save access</button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Client Access Guide + Authenticator Modal */}
      {guideModal && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setGuideModal(null)}>
          <div className="xa-cl-modal" style={{ maxWidth: 540, maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cl-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-cl-icon-tile">
                  <ShieldCheck size={17} />
                </div>
                <div>
                  <h3>Client access guide</h3>
                  <p>Share login credentials and the Google Authenticator key below with the client.</p>
                </div>
              </div>
              <button type="button" className="xa-cl-close" onClick={() => setGuideModal(null)}><X size={15} /></button>
            </div>
            <div className="xa-cl-body" style={{ overflowY: 'auto' }}>
              <pre
                className="xa-mono"
                style={{
                  margin: 0,
                  padding: 16,
                  borderRadius: 10,
                  background: '#09090b',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#f4f4f5',
                  fontSize: 12.5,
                  lineHeight: 1.65,
                  whiteSpace: 'pre-wrap'
                }}
              >
                {guideModal.accessGuide}
              </pre>

              {guideModal.totp && (
                <TotpPanel
                  totp={guideModal.totp}
                  countdown={countdown}
                  copied={copied}
                  onCopy={copyText}
                />
              )}
            </div>
            <div className="xa-cl-foot">
              <button type="button" className="xa-tbtn" onClick={downloadGuide}>
                <Download size={14} /> Download .txt
              </button>
              <button type="button" className="xa-tbtn xa-tbtn--primary" onClick={() => copyText(guideModal.accessGuide, 'guide')}>
                {copied === 'guide' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy guide</>}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Authenticator Code Modal (opened anytime from table) */}
      {authModal && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setAuthModal(null)}>
          <div className="xa-cl-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cl-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-cl-icon-tile">
                  <QrCode size={17} />
                </div>
                <div>
                  <h3>Authenticator · {authModal.client.username}</h3>
                  <p>Google Authenticator QR code, setup key, and live 6-digit code.</p>
                </div>
              </div>
              <button type="button" className="xa-cl-close" onClick={() => setAuthModal(null)}><X size={15} /></button>
            </div>
            <div className="xa-cl-body">
              <TotpPanel
                totp={authModal.totp}
                countdown={countdown}
                copied={copied}
                onCopy={copyText}
              />
            </div>
            <div className="xa-cl-foot">
              <button type="button" className="xa-tbtn" onClick={() => setAuthModal(null)}>Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .xa-cl-modal {
          width: 100%;
          max-width: 492px;
          background: #0c0d11;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 16px;
          box-shadow: 0 32px 80px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.04);
          overflow: hidden;
          animation: xa-fade-up 220ms cubic-bezier(0.16, 1, 0.3, 1) backwards;
        }
        .xa-cl-head {
          padding: 18px 22px 15px;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .xa-cl-icon-tile {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: rgba(37, 99, 235, 0.16);
          border: 1px solid rgba(59, 130, 246, 0.35);
          color: #7cb3ff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .xa-cl-head h3 {
          margin: 0;
          font-family: var(--px-display);
          font-size: 17.5px;
          font-weight: 700;
          color: #fafafa;
        }
        .xa-cl-head p { margin: 4px 0 0; font-size: 12.5px; color: #8f96a3; }
        .xa-cl-close {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.04);
          color: #a1a1aa;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .xa-cl-close:hover { color: #fff; background: rgba(255, 255, 255, 0.1); }
        .xa-cl-body {
          padding: 18px 22px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .xa-cl-field { display: flex; flex-direction: column; gap: 6px; }
        .xa-cl-label { font-size: 12.5px; font-weight: 600; color: #f4f4f5; }
        .xa-cl-input {
          width: 100%;
          height: 38px;
          padding: 0 12px;
          border-radius: 9px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: #07080a;
          color: #fafafa;
          font-size: 13px;
          outline: none;
        }
        .xa-cl-input:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.25);
        }
        .xa-cl-gen-btn {
          flex-shrink: 0;
          height: 38px;
          padding: 0 14px;
          border-radius: 9px;
          border: 1px solid rgba(59, 130, 246, 0.42);
          background: rgba(30, 58, 138, 0.25);
          color: #93c5fd;
          font-family: var(--px-display);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .xa-cl-app-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.02);
          font-size: 13px;
          color: #e4e4e7;
          cursor: pointer;
        }
        .xa-cl-foot {
          padding: 13px 22px 17px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }
        .xa-cl-submit-btn {
          height: 36px;
          padding: 0 15px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: rgba(255, 255, 255, 0.08);
          color: #fafafa;
          font-family: var(--px-display);
          font-size: 12.5px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          cursor: pointer;
        }
        .xa-cl-submit-btn:hover { background: rgba(255, 255, 255, 0.14); }
        .xa-cl-link {
          border: 0;
          background: transparent;
          color: #93c5fd;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          padding: 0;
        }
        .xa-cl-link:hover { color: #dbeafe; text-decoration: underline; }
      `}</style>
    </div>
  );
}

function InlineAddApp({ name, version, busy, onName, onVersion, onAdd }) {
  return (
    <div
      style={{
        marginTop: 6,
        padding: 10,
        borderRadius: 9,
        border: '1px dashed rgba(255,255,255,0.14)',
        background: 'rgba(255,255,255,0.015)',
        display: 'flex',
        flexDirection: 'column',
        gap: 7
      }}
    >
      <span className="xa-mono" style={{ fontSize: 10, letterSpacing: '0.08em', color: '#8b92a0', textTransform: 'uppercase' }}>
        + Add new application
      </span>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        <input
          className="xa-cl-input"
          style={{ flex: '1 1 160px', height: 34, fontSize: 12.5 }}
          placeholder="App name (e.g. Adam Xiters)"
          value={name}
          onChange={(e) => onName(e.target.value)}
        />
        <input
          className="xa-cl-input xa-mono"
          style={{ width: 68, height: 34, fontSize: 12 }}
          placeholder="1.0"
          value={version}
          onChange={(e) => onVersion(e.target.value)}
        />
        <button
          type="button"
          className="xa-cl-gen-btn"
          style={{ height: 34, padding: '0 12px' }}
          disabled={busy || name.trim().length < 2}
          onClick={onAdd}
        >
          {busy ? 'Adding…' : 'Add app'}
        </button>
      </div>
    </div>
  );
}

function TotpPanel({ totp, countdown, copied, onCopy }) {
  const formattedCode = `${String(totp.currentCode || '').slice(0, 3)} ${String(totp.currentCode || '').slice(3)}`;
  return (
    <div
      style={{
        padding: 14,
        borderRadius: 12,
        border: '1px solid rgba(59,130,246,0.28)',
        background: 'rgba(30,58,138,0.10)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span className="xa-mono" style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.09em', color: '#93c5fd', textTransform: 'uppercase' }}>
          Google Authenticator
        </span>
        <span className="xa-mono" style={{ fontSize: 11, color: '#9e9e9e' }}>
          Refreshes in {countdown}s
        </span>
      </div>

      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ padding: 6, borderRadius: 8, background: '#fff', lineHeight: 0, flexShrink: 0 }}>
          <img src={totp.qrDataUrl} alt="Client Google Authenticator QR" width="112" height="112" style={{ display: 'block' }} />
        </div>

        <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div>
            <div style={{ fontSize: 11, color: '#8f96a3', marginBottom: 4 }}>Current 6-digit code</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="xa-mono" style={{ fontSize: 22, fontWeight: 600, letterSpacing: '0.12em', color: '#fafafa' }}>
                {formattedCode}
              </span>
              <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => onCopy(totp.currentCode, 'code')}>
                {copied === 'code' ? <Check size={11} /> : <Copy size={11} />}
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: '#8f96a3', marginBottom: 4 }}>Setup key</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <code
                className="xa-mono"
                style={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  padding: '6px 9px',
                  borderRadius: 7,
                  background: '#07080a',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: 11.5,
                  color: '#e4e4e7'
                }}
              >
                {totp.secret}
              </code>
              <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => onCopy(totp.secret, 'secret')}>
                {copied === 'secret' ? <Check size={11} /> : <Copy size={11} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
