import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserRound,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { apiFetch, formatDate, formatDateTime } from '../../lib/api';

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultExpirationValue() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setSeconds(0, 0);
  return toLocalDateTimeInput(d);
}

function generateStrongPassword(length = 14) {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => charset[b % charset.length]).join('');
}

function FieldLabel({ htmlFor, text, tip }) {
  return (
    <label className="xa-cu-label" htmlFor={htmlFor}>
      <span>{text}</span>
      <span className="xa-cu-tip" title={tip} aria-label={tip}>
        <HelpCircle size={13} strokeWidth={1.75} />
      </span>
    </label>
  );
}

export default function UsersPage() {
  const { activeApp } = useAuth();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [revealPrivacy, setRevealPrivacy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [form, setForm] = useState({
    username: '',
    password: '',
    expiresAt: defaultExpirationValue(),
    hwidAffected: true
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/users?q=${encodeURIComponent(q)}`);
    setUsers(res.users || []);
    setPage(1);
  }, [activeApp?.id, q]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  const openCreateModal = () => {
    setForm({
      username: '',
      password: '',
      expiresAt: defaultExpirationValue(),
      hwidAffected: true
    });
    setCreateOpen(true);
  };

  const createUser = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const expiresIso = form.expiresAt ? new Date(form.expiresAt).toISOString() : '';
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/users`, {
        method: 'POST',
        body: {
          username: form.username.trim(),
          password: form.password,
          subscription: 'default',
          expiresAt: expiresIso,
          hwidAffected: Boolean(form.hwidAffected)
        }
      });
      setCreateOpen(false);
      setMsg(`User "${form.username.trim()}" created.`);
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const act = async (userId, action) => {
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/users/${userId}`, { method: 'PATCH', body: { action, days: 30 } });
    load();
  };

  const remove = async (userId) => {
    if (!window.confirm('Delete this user permanently?')) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/users/${userId}`, { method: 'DELETE' });
    load();
  };

  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const slice = users.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">Users</h1>
            <p className="xa-sub">Manage registered accounts for this application — create, extend, or ban with confidence.</p>
          </div>
        </div>
      </div>

      {msg && <div className="xa-inline-toast ok">{msg}</div>}
      {err && <div className="xa-inline-toast err">{err}</div>}

      {/* Action Toolbar Card */}
      <div className="xa-card" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="xa-tbtn xa-tbtn--primary" onClick={openCreateModal}>
          <Plus size={14} /> Create User
        </button>
        <button type="button" className="xa-tbtn" onClick={() => setRevealPrivacy((v) => !v)}>
          {revealPrivacy ? <EyeOff size={14} /> : <Eye size={14} />}
          {revealPrivacy ? 'Hide HWID/IP' : 'Reveal HWID/IP'}
        </button>
        <button type="button" className="xa-tbtn" onClick={() => load().catch(() => {})}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Main Data Table Card */}
      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head">
          <div>
            <h2 className="xa-card-title">Registered users</h2>
            <p className="xa-card-sub">Search, ban, and manage accounts for the selected app. Hover HWID or IP to temporarily unblur.</p>
          </div>
          <div style={{ position: 'relative', width: 240 }}>
            <Search size={13} color="#71717a" style={{ position: 'absolute', left: 10, top: 10 }} />
            <input
              className="xa-input"
              style={{ minHeight: 32, paddingLeft: 30, fontSize: 12.5 }}
              placeholder="Search user, email, HWID…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="xa-table-wrap">
          <table className="xa-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>HWID</th>
                <th>IP</th>
                <th>Created</th>
                <th>Last login</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {slice.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ color: '#71717a' }}>No registered users found.</td>
                </tr>
              )}
              {slice.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 600, color: '#fafafa' }}>{u.username}</div>
                    <div style={{ fontSize: 11, color: '#71717a' }}>{u.subscription}</div>
                  </td>
                  <td className={`xa-mono ${revealPrivacy ? '' : 'xa-blur-cell'}`} style={{ fontSize: 11.5, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.hwid || 'Unbound'}
                  </td>
                  <td className={`xa-mono ${revealPrivacy ? '' : 'xa-blur-cell'}`} style={{ fontSize: 11.5 }}>
                    {u.ip || '—'}
                  </td>
                  <td style={{ fontSize: 12, color: '#9e9e9e', whiteSpace: 'nowrap' }}>{formatDate(u.created_at)}</td>
                  <td style={{ fontSize: 12, color: '#9e9e9e', whiteSpace: 'nowrap' }}>{formatDateTime(u.last_login)}</td>
                  <td>
                    <span className={`xa-badge ${u.banned ? 'xa-badge--rose' : 'xa-badge--emerald'}`}>
                      {u.banned ? 'BANNED' : 'ACTIVE'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" title="Reset HWID" onClick={() => act(u.id, 'reset_hwid')}>
                        <RotateCcw size={11} /> HWID
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => act(u.id, 'extend')}>+30d</button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => act(u.id, u.banned ? 'unban' : 'ban')}>
                        <Ban size={11} /> {u.banned ? 'Unban' : 'Ban'}
                      </button>
                      <button type="button" className="xa-tbtn xa-tbtn--xs xa-tbtn--danger" onClick={() => remove(u.id)}>
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div style={{ padding: '12px 18px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontFamily: 'var(--px-font)', fontSize: 12, fontWeight: 400, color: '#71717a' }}>
            Showing {users.length ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, users.length)} of {users.length} records
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="xa-tbtn xa-tbtn--xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={13} />
            </button>
            <span className="xa-tbtn xa-tbtn--xs xa-tbtn--active xa-num" style={{ minWidth: 28 }}>{page}</span>
            <button type="button" className="xa-tbtn xa-tbtn--xs" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </section>

      {/* Create User Modal (cloned design) */}
      {createOpen && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setCreateOpen(false)}>
          <form className="xa-cu-modal" onSubmit={createUser} onClick={(e) => e.stopPropagation()}>
            <div className="xa-cu-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-cu-icon-tile">
                  <UserRound size={17} strokeWidth={1.9} />
                </div>
                <div>
                  <h3>Create user</h3>
                  <p>Username, password, and expiration — clean and fast.</p>
                </div>
              </div>
              <button type="button" className="xa-cu-close" onClick={() => setCreateOpen(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>

            <div className="xa-cu-body">
              <div className="xa-cu-field">
                <FieldLabel
                  htmlFor="cu-username"
                  text="Username"
                  tip="Unique login username for this application (min 3 characters)."
                />
                <input
                  id="cu-username"
                  className="xa-cu-input"
                  type="text"
                  required
                  minLength={3}
                  autoFocus
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="e.g. player01"
                />
              </div>

              <div className="xa-cu-field">
                <FieldLabel
                  htmlFor="cu-password"
                  text="Password"
                  tip="Account password (min 6 characters). Click Generate for a random password."
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="cu-password"
                    className="xa-cu-input"
                    type="text"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    className="xa-cu-gen-btn"
                    onClick={() => setForm((prev) => ({ ...prev, password: generateStrongPassword(14) }))}
                  >
                    Generate
                  </button>
                </div>
              </div>

              <div className="xa-cu-field">
                <FieldLabel
                  htmlFor="cu-expiration"
                  text="Expiration"
                  tip="Date and time when this user account expires."
                />
                <input
                  id="cu-expiration"
                  className="xa-cu-input xa-cu-datetime"
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                />
              </div>

              <div className="xa-cu-check-row">
                <label className="xa-cu-check-label">
                  <input
                    type="checkbox"
                    className="xa-cu-checkbox"
                    checked={form.hwidAffected}
                    onChange={(e) => setForm({ ...form, hwidAffected: e.target.checked })}
                  />
                  <span>HWID Affected</span>
                </label>
                <span className="xa-cu-tip" title="Bind and enforce hardware ID (HWID) verification on login." aria-label="Bind and enforce hardware ID verification on login.">
                  <HelpCircle size={13} strokeWidth={1.75} />
                </span>
              </div>
            </div>

            <div className="xa-cu-foot">
              <button type="button" className="xa-tbtn" onClick={() => setCreateOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="xa-cu-submit-btn">
                <CheckCircle2 size={14} /> Create user
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      <style>{`
        .xa-cu-modal {
          width: 100%;
          max-width: 472px;
          background: #0c0d11;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 16px;
          box-shadow: 0 32px 80px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.04);
          overflow: hidden;
          animation: xa-fade-up 220ms cubic-bezier(0.16, 1, 0.3, 1) backwards;
        }
        .xa-cu-head {
          padding: 20px 22px 16px;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .xa-cu-icon-tile {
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
        .xa-cu-head h3 {
          margin: 0;
          font-family: var(--px-display);
          font-size: 18px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #fafafa;
          line-height: 1.2;
        }
        .xa-cu-head p {
          margin: 4px 0 0;
          font-size: 12.5px;
          color: #8f96a3;
          line-height: 1.4;
        }
        .xa-cu-close {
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
          flex-shrink: 0;
          transition: all 140ms ease;
        }
        .xa-cu-close:hover {
          color: #fff;
          background: rgba(255, 255, 255, 0.1);
        }
        .xa-cu-body {
          padding: 20px 22px 18px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .xa-cu-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .xa-cu-label {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 600;
          color: #f4f4f5;
        }
        .xa-cu-tip {
          color: #71717a;
          display: inline-flex;
          align-items: center;
          cursor: help;
        }
        .xa-cu-tip:hover {
          color: #a1a1aa;
        }
        .xa-cu-input {
          width: 100%;
          height: 40px;
          padding: 0 12px;
          border-radius: 9px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: #07080a;
          color: #fafafa;
          font-family: var(--px-font);
          font-size: 13px;
          outline: none;
          transition: border-color 140ms ease, box-shadow 140ms ease;
        }
        .xa-cu-input::placeholder {
          color: #71717a;
        }
        .xa-cu-input:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.28);
        }
        .xa-cu-datetime {
          color-scheme: dark;
          font-variant-numeric: tabular-nums;
        }
        .xa-cu-gen-btn {
          flex-shrink: 0;
          height: 40px;
          padding: 0 16px;
          border-radius: 9px;
          border: 1px solid rgba(59, 130, 246, 0.42);
          background: rgba(30, 58, 138, 0.25);
          color: #93c5fd;
          font-family: var(--px-display);
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        }
        .xa-cu-gen-btn:hover {
          background: rgba(37, 99, 235, 0.36);
          border-color: rgba(96, 165, 250, 0.65);
          color: #dbeafe;
        }
        .xa-cu-check-row {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding-top: 2px;
        }
        .xa-cu-check-label {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          font-size: 12.5px;
          font-weight: 600;
          color: #f4f4f5;
          cursor: pointer;
          user-select: none;
        }
        .xa-cu-checkbox {
          width: 16px;
          height: 16px;
          accent-color: #1a73e8;
          cursor: pointer;
          border-radius: 4px;
        }
        .xa-cu-foot {
          padding: 14px 22px 18px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }
        .xa-cu-submit-btn {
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
          transition: background 140ms ease, border-color 140ms ease;
        }
        .xa-cu-submit-btn:hover {
          background: rgba(255, 255, 255, 0.14);
          border-color: rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </div>
  );
}
