import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageBreadcrumb } from '../../components/DashboardLayout';
import { apiFetch, formatDate, getToken } from '../../lib/api';

const UNIT_SECONDS = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
  weeks: 7 * 86400,
  months: 30 * 86400,
  years: 365 * 86400,
  lifetime: 0
};

const DURATION_OPTIONS = [
  { value: 'seconds', label: 'Seconds' },
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
  { value: 'years', label: 'Years' },
  { value: 'lifetime', label: 'Lifetime' }
];

const KEY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function buildPreviewKey(mask, amount = 1, avoidSet = null) {
  const clean = String(mask || '').trim();
  if (!clean) return '—';
  const effective = Number(amount) > 1 && !clean.includes('*') ? `${clean}-****-****` : clean;
  const hasWildcard = effective.includes('*');

  const roll = () => {
    const bytes = new Uint8Array(effective.length);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < effective.length; i++) {
      const ch = effective[i];
      out += ch === '*' ? KEY_CHARS[bytes[i] % KEY_CHARS.length] : ch;
    }
    return out;
  };

  let candidate = roll();
  if (hasWildcard && avoidSet) {
    let attempts = 0;
    while (avoidSet.has(candidate) && attempts < 20) {
      candidate = roll();
      attempts++;
    }
  }
  return candidate;
}

function buildAutoMask(appName) {
  const prefix = String(appName || 'ADAM')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 18) || 'ADAM';
  return `${prefix}-****-****-****`;
}

function formatDuration(sec) {
  const s = Number(sec || 0);
  if (s <= 0) return 'Lifetime';
  if (s % (365 * 86400) === 0) return `${s / (365 * 86400)} Year(s)`;
  if (s % (30 * 86400) === 0) return `${s / (30 * 86400)} Month(s)`;
  if (s % (7 * 86400) === 0) return `${s / (7 * 86400)} Week(s)`;
  if (s % 86400 === 0) return `${Math.round(s / 86400)} Day(s)`;
  if (s % 3600 === 0) return `${Math.round(s / 3600)} Hour(s)`;
  if (s % 60 === 0) return `${Math.round(s / 60)} Min(s)`;
  return `${s} Sec(s)`;
}

export default function LicensesPage() {
  const { activeApp } = useAuth();
  const [licenses, setLicenses] = useState([]);
  const [subs, setSubs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [timeModal, setTimeModal] = useState(null); // { mode: 'extend' | 'deduct', value: 1, unit: 'days' }
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    amount: 1,
    mask: 'ADAM-****-****-****',
    subscription: 'default',
    level: 1,
    durationUnit: 'lifetime',
    durationValue: 1,
    note: ''
  });
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');

  const [previewKey, setPreviewKey] = useState('');
  const seenKeysRef = useRef(new Set());

  const refreshPreview = useCallback((maskVal, amountVal) => {
    const avoid = new Set(seenKeysRef.current);
    for (const l of licenses) {
      if (l?.key_value) avoid.add(l.key_value);
    }
    const next = buildPreviewKey(maskVal, amountVal, avoid);
    if (next && next !== '—') seenKeysRef.current.add(next);
    setPreviewKey(next);
  }, [licenses]);

  const openCreateModal = () => {
    const defaultSub = subs[0];
    const autoMask = buildAutoMask(activeApp?.name);
    setForm((prev) => ({
      ...prev,
      amount: 1,
      mask: autoMask,
      subscription: defaultSub?.name || 'default',
      level: defaultSub?.level || 1,
      durationUnit: 'lifetime',
      durationValue: 1,
      note: ''
    }));
    refreshPreview(autoMask, 1);
    setCreateOpen(true);
  };

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const [licRes, subRes] = await Promise.all([
      apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses?status=${filter}&q=${encodeURIComponent(q)}`),
      apiFetch(`/api/dashboard/apps/${activeApp.id}/subscriptions`)
    ]);
    setLicenses(licRes.licenses || []);
    setSubs(subRes.subscriptions || []);
    setSelectedIds([]);
  }, [activeApp?.id, filter, q]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [load]);

  const visibleLicenses = useMemo(() => licenses.slice(0, pageSize), [licenses, pageSize]);
  const allSelected = visibleLicenses.length > 0 && visibleLicenses.every((l) => selectedIds.includes(l.id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(visibleLicenses.map((l) => l.id));
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const flashNotice = (text) => {
    setErr('');
    setNotice(text);
  };

  const generate = async (e) => {
    e.preventDefault();
    setErr('');
    setNotice('');
    try {
      const unitSec = UNIT_SECONDS[form.durationUnit] ?? 0;
      const val = Math.max(1, Number(form.durationValue || 1));
      const durationSeconds = form.durationUnit === 'lifetime' ? 0 : val * unitSec;
      const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses`, {
        method: 'POST',
        body: {
          amount: Math.min(100, Math.max(1, Number(form.amount || 1))),
          mask: String(form.mask || '').trim() || buildAutoMask(activeApp?.name),
          subscription: form.subscription || 'default',
          level: Number(form.level || 1),
          durationSeconds,
          note: form.note || ''
        }
      });
      flashNotice(`Generated ${res.licenses.length} license key(s).`);
      setCreateOpen(false);
      load();
    } catch (error) {
      setErr(error.message);
    }
  };

  const act = async (id, action, extra = {}) => {
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, {
      method: 'PATCH',
      body: { action, ...extra }
    });
    load();
  };

  const remove = async (id) => {
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, { method: 'DELETE' });
    load();
  };

  const runBulkAction = async (action, label, extra = {}) => {
    if (!selectedIds.length || !activeApp?.id) return;
    setBusy(true);
    setErr('');
    try {
      await Promise.all(
        selectedIds.map((id) =>
          apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, {
            method: 'PATCH',
            body: { action, ...extra }
          })
        )
      );
      flashNotice(`${label} (${selectedIds.length} key${selectedIds.length === 1 ? '' : 's'}).`);
      await load();
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  const submitTimeModal = async (e) => {
    e.preventDefault();
    if (!timeModal || !selectedIds.length) return;
    const amount = Math.max(1, Number(timeModal.value || 1));
    const unitSec = UNIT_SECONDS[timeModal.unit] || 86400;
    const seconds = amount * unitSec;
    const isExtend = timeModal.mode === 'extend';
    setTimeModal(null);
    await runBulkAction(
      isExtend ? 'extend' : 'deduct',
      isExtend ? `Added ${amount} ${timeModal.unit}` : `Deducted ${amount} ${timeModal.unit}`,
      { seconds }
    );
  };

  const bulkCopy = () => {
    const text = licenses.filter((l) => selectedIds.includes(l.id)).map((l) => l.key_value).join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    flashNotice(`Copied ${selectedIds.length} key(s) to clipboard.`);
  };

  const bulkDelete = async () => {
    if (!selectedIds.length || !activeApp?.id) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected key(s)?`)) return;
    setBusy(true);
    setErr('');
    try {
      await Promise.all(
        selectedIds.map((id) =>
          apiFetch(`/api/dashboard/apps/${activeApp.id}/licenses/${id}`, { method: 'DELETE' })
        )
      );
      flashNotice(`Deleted ${selectedIds.length} key(s).`);
      await load();
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const url = `/api/dashboard/apps/${activeApp.id}/licenses-export`;
    fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `licenses-${activeApp.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
        a.click();
      });
  };

  const copyKey = (lic) => {
    navigator.clipboard?.writeText(lic.key_value).catch(() => {});
    setCopiedId(lic.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PageBreadcrumb appName={activeApp?.name} />
        <div className="xa-page-head">
          <div>
            <h1 className="xa-h1">Licenses</h1>
            <p className="xa-sub">Create and manage keys. Duration starts when the client first logs in with the key.</p>
          </div>
        </div>
      </div>

      {notice && <div className="xa-inline-toast ok">{notice}</div>}
      {err && <div className="xa-inline-toast err">{err}</div>}

      {/* Top Action Toolbar Card */}
      <div className="xa-card" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button type="button" className="xa-tbtn xa-tbtn--primary" onClick={openCreateModal}>
          <Plus size={14} /> Create Keys
        </button>
        <button type="button" className="xa-tbtn" disabled={!selectedIds.length} onClick={() => setTimeModal({ mode: 'extend', value: 30, unit: 'days' })}>
          <Clock size={14} /> Add Time
        </button>
        <button type="button" className="xa-tbtn" onClick={exportCsv}>
          <Download size={14} /> Export
        </button>
        <button type="button" className="xa-tbtn xa-tbtn--danger" disabled={!selectedIds.length} onClick={bulkDelete}>
          <Trash2 size={14} /> Delete
        </button>

        <div style={{ marginLeft: 'auto' }} className="xa-pill-row">
          {['all', 'unused', 'used', 'paused', 'banned', 'expired'].map((st) => (
            <button
              key={st}
              type="button"
              className={`xa-pill ${filter === st ? 'active' : ''}`}
              style={{ textTransform: 'capitalize' }}
              onClick={() => setFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Data Table Card */}
      <section className="xa-card" style={{ overflow: 'hidden' }}>
        <div className="xa-card-head" style={{ borderBottom: 0, paddingBottom: 12 }}>
          <div>
            <h2 className="xa-card-title">Total keys</h2>
            <p className="xa-card-sub">Unused keys keep their full duration until first login. Select rows for bulk actions.</p>
          </div>
        </div>

        {/* Bulk Selection Bar (appears when >= 1 key selected) */}
        {selectedIds.length > 0 && (
          <div style={{ padding: '0 18px 14px' }}>
            <div className="xa-bulk-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="xa-bulk-count xa-num">{selectedIds.length}</span>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: '#fafafa' }}>selected</span>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  onClick={() => setSelectedIds([])}
                  disabled={busy}
                >
                  Clear
                </button>
              </div>

              <div className="xa-bulk-actions">
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  disabled={busy}
                  onClick={() => setTimeModal({ mode: 'extend', value: 30, unit: 'days' })}
                >
                  <Plus size={13} /> Add time
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm xa-tbtn--danger"
                  disabled={busy}
                  onClick={() => setTimeModal({ mode: 'deduct', value: 30, unit: 'days' })}
                >
                  <Minus size={13} /> Deduct time
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  disabled={busy}
                  onClick={bulkCopy}
                >
                  <Copy size={13} /> Copy
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  disabled={busy}
                  onClick={() => runBulkAction('pause', 'Paused')}
                >
                  <Pause size={13} /> Pause selected
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  disabled={busy}
                  onClick={() => runBulkAction('unpause', 'Unpaused')}
                >
                  <Play size={13} /> Unpause selected
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm xa-tbtn--danger"
                  disabled={busy}
                  onClick={() => runBulkAction('ban', 'Banned')}
                >
                  <Ban size={13} /> Ban selected
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm"
                  disabled={busy}
                  onClick={() => runBulkAction('unban', 'Unbanned')}
                >
                  Unban selected
                </button>
                <button
                  type="button"
                  className="xa-tbtn xa-tbtn--sm xa-tbtn--danger"
                  disabled={busy}
                  onClick={bulkDelete}
                >
                  <Trash2 size={13} /> Delete selected
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inner Show / Search Toolbar */}
        <div style={{ padding: '0 18px 14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              padding: '10px 14px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(255,255,255,0.02)'
            }}
          >
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: 'var(--px-font)', fontSize: 12, fontWeight: 600, color: '#9e9e9e' }}>
              Show
              <select
                className="xa-input"
                style={{ width: 68, minHeight: 34, padding: '4px 10px', fontSize: 16, fontWeight: 600, fontFamily: 'var(--px-font)' }}
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--px-font)', fontSize: 12, fontWeight: 600, color: '#9e9e9e' }}>Search:</span>
              <div style={{ position: 'relative', width: 220 }}>
                <Search size={13} color="#71717a" style={{ position: 'absolute', left: 10, top: 10 }} />
                <input
                  className="xa-input"
                  style={{ minHeight: 34, paddingLeft: 30, fontSize: 12.5 }}
                  placeholder="Search keys or notes…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="xa-table-wrap">
          <table className="xa-table">
            <thead>
              <tr>
                <th style={{ width: 42 }}>
                  <input
                    type="checkbox"
                    className="xa-row-check"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all keys"
                  />
                </th>
                <th>Key</th>
                <th>Created</th>
                <th>Generated By</th>
                <th>Duration</th>
                <th>Note</th>
                <th>Used On</th>
                <th>Used By</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleLicenses.length === 0 && (
                <tr><td colSpan={10} style={{ color: '#71717a' }}>No license keys match your filter.</td></tr>
              )}
              {visibleLicenses.map((lic) => {
                const isSelected = selectedIds.includes(lic.id);
                return (
                  <tr key={lic.id} style={isSelected ? { background: 'rgba(26, 115, 232, 0.06)' } : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        className="xa-row-check"
                        checked={isSelected}
                        onChange={() => toggleRow(lic.id)}
                        aria-label={`Select key ${lic.key_value}`}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <code className="xa-mono" style={{ fontSize: 11, fontWeight: 500, color: '#fafafa' }}>{lic.key_value}</code>
                        <button
                          type="button"
                          className="xa-tbtn xa-tbtn--xs"
                          style={{ height: 22, padding: '0 6px' }}
                          onClick={() => copyKey(lic)}
                          title="Copy key"
                        >
                          {copiedId === lic.id ? <Check size={10} /> : <Copy size={10} />}
                        </button>
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: '#d4d4d8', whiteSpace: 'nowrap' }}>{formatDate(lic.created_at)}</td>
                    <td style={{ fontSize: 12.5, color: '#d4d4d8', whiteSpace: 'nowrap' }}>{lic.created_by || 'admin'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div className="xa-num" style={{ fontSize: 12.5, fontWeight: 600, color: '#fafafa' }}>
                        {formatDuration(lic.duration_seconds)}
                      </div>
                      <div style={{ fontFamily: 'var(--px-font)', fontSize: 11.5, fontWeight: 400, lineHeight: '14px', color: '#71717a' }}>
                        Expires: {lic.used_at ? formatDate(lic.expires_at) : 'On first login'}
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: '#d4d4d8' }}>{lic.note || '—'}</td>
                    <td style={{ fontSize: 12, color: '#d4d4d8', whiteSpace: 'nowrap' }}>{lic.used_at ? formatDate(lic.used_at) : '—'}</td>
                    <td style={{ fontSize: 12.5, color: '#fafafa' }}>{lic.used_by || '—'}</td>
                    <td>
                      <span
                        className={`xa-badge ${
                          lic.status === 'unused'
                            ? 'xa-badge--emerald'
                            : lic.status === 'banned'
                              ? 'xa-badge--rose'
                              : lic.status === 'paused' || lic.status === 'expired'
                                ? 'xa-badge--amber'
                                : 'xa-badge--muted'
                        }`}
                      >
                        {lic.status === 'unused' ? 'FREE' : lic.status.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => act(lic.id, 'extend', { days: 30 })}>+30d</button>
                        <button
                          type="button"
                          className="xa-tbtn xa-tbtn--xs"
                          onClick={() => act(lic.id, lic.status === 'banned' ? 'unban' : 'ban')}
                        >
                          <Ban size={11} /> {lic.status === 'banned' ? 'Unban' : 'Ban'}
                        </button>
                        <button type="button" className="xa-tbtn xa-tbtn--xs xa-tbtn--danger" onClick={() => remove(lic.id)}>
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Deduct Time Modal */}
      {timeModal && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setTimeModal(null)}>
          <form className="xa-dialog" onSubmit={submitTimeModal} onClick={(e) => e.stopPropagation()}>
            <div className="xa-dialog-head">
              <h3>{timeModal.mode === 'extend' ? 'Add time to selected keys' : 'Deduct time from selected keys'}</h3>
              <button type="button" className="xa-tbtn xa-tbtn--xs" onClick={() => setTimeModal(null)}><X size={14} /></button>
            </div>
            <div className="xa-dialog-body">
              <p style={{ margin: 0, fontSize: 13, color: '#9e9e9e' }}>
                Applies to <strong style={{ color: '#fafafa' }}>{selectedIds.length}</strong> selected key{selectedIds.length === 1 ? '' : 's'}.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  <span className="xa-lbl">Amount</span>
                  <input
                    className="xa-input"
                    type="number"
                    min={1}
                    required
                    value={timeModal.value}
                    onChange={(e) => setTimeModal({ ...timeModal, value: e.target.value })}
                  />
                </label>
                <label>
                  <span className="xa-lbl">Unit</span>
                  <select
                    className="xa-input"
                    value={timeModal.unit}
                    onChange={(e) => setTimeModal({ ...timeModal, unit: e.target.value })}
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months (30d)</option>
                    <option value="years">Years (365d)</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="xa-dialog-foot">
              <button type="button" className="xa-tbtn xa-tbtn--sm" onClick={() => setTimeModal(null)}>Cancel</button>
              <button
                type="submit"
                className={`xa-tbtn xa-tbtn--sm ${timeModal.mode === 'extend' ? 'xa-tbtn--primary' : 'xa-tbtn--danger'}`}
              >
                {timeModal.mode === 'extend' ? 'Add time' : 'Deduct time'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Create Licenses Modal (cloned design) */}
      {createOpen && createPortal(
        <div className="xa-dialog-backdrop" onClick={() => setCreateOpen(false)}>
          <form className="xa-lic-modal" onSubmit={generate} onClick={(e) => e.stopPropagation()}>
            <div className="xa-lic-modal-head">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div className="xa-lic-icon-tile">
                  <KeyRound size={17} strokeWidth={2} />
                </div>
                <div>
                  <h3>Create licenses</h3>
                  <p>
                    Generate keys for <strong>{activeApp?.name || 'Application'}</strong>. Duration starts on first client login.
                  </p>
                </div>
              </div>
              <button type="button" className="xa-lic-close" onClick={() => setCreateOpen(false)} aria-label="Close">
                <X size={15} />
              </button>
            </div>

            <div className="xa-lic-modal-body">
              {/* BATCH section */}
              <div className="xa-lic-section">
                <div className="xa-lic-sec-tag">BATCH</div>
                <label className="xa-lic-label" htmlFor="lic-amount">Amount</label>
                <input
                  id="lic-amount"
                  className="xa-lic-input xa-lic-amount"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={form.amount}
                  onChange={(e) => {
                    const nextAmount = e.target.value;
                    setForm({ ...form, amount: nextAmount });
                    refreshPreview(form.mask, nextAmount);
                  }}
                />
                <div className="xa-lic-hint">1–100 keys per batch</div>
              </div>

              {/* KEY FORMAT section */}
              <div className="xa-lic-section">
                <div className="xa-lic-sec-tag">KEY FORMAT</div>
                <label className="xa-lic-label" htmlFor="lic-mask">Key mask</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="lic-mask"
                    className="xa-lic-input xa-mono"
                    type="text"
                    required
                    value={form.mask}
                    onChange={(e) => {
                      const nextMask = e.target.value.replace(/[^a-zA-Z0-9*_-]/g, '').toUpperCase();
                      setForm({ ...form, mask: nextMask });
                      refreshPreview(nextMask, form.amount);
                    }}
                    placeholder="ADAM-****-****-****"
                  />
                  <button
                    type="button"
                    className="xa-lic-auto-btn"
                    onClick={() => {
                      const autoMask = buildAutoMask(activeApp?.name);
                      setForm((prev) => ({ ...prev, mask: autoMask }));
                      refreshPreview(autoMask, form.amount);
                    }}
                  >
                    AUTO
                  </button>
                </div>

                <div className="xa-lic-preview">
                  <span className="xa-lic-preview-tag">PREVIEW</span>
                  <span className="xa-mono" style={{ color: '#fafafa', fontSize: 12.5, letterSpacing: '0.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {previewKey}
                  </span>
                </div>

                <div className="xa-lic-hint" style={{ lineHeight: 1.5 }}>
                  <div><span className="xa-lic-accent">*</span> = random. For amount &gt; 1, random parts are added automatically if missing.</div>
                  <div>Separators <span className="xa-lic-accent">-</span> / <span className="xa-lic-accent">_</span> allowed.</div>
                </div>
              </div>

              {/* DETAILS section */}
              <div className="xa-lic-section">
                <div className="xa-lic-sec-tag">DETAILS</div>
                <label className="xa-lic-label" htmlFor="lic-note">
                  Note <span style={{ color: '#71717a', fontWeight: 400 }}>(optional)</span>
                </label>
                <input
                  id="lic-note"
                  className="xa-lic-input"
                  type="text"
                  placeholder="Internal note..."
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                  <div>
                    <label className="xa-lic-label" htmlFor="lic-unit">Duration unit</label>
                    <select
                      id="lic-unit"
                      className="xa-lic-input xa-lic-select"
                      value={form.durationUnit}
                      onChange={(e) => setForm({ ...form, durationUnit: e.target.value })}
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="xa-lic-label" htmlFor="lic-val">Duration value</label>
                    <input
                      id="lic-val"
                      className="xa-lic-input xa-lic-amount"
                      type="number"
                      min={1}
                      disabled={form.durationUnit === 'lifetime'}
                      value={form.durationValue}
                      onChange={(e) => setForm({ ...form, durationValue: e.target.value })}
                      style={form.durationUnit === 'lifetime' ? { opacity: 0.65 } : undefined}
                    />
                  </div>
                </div>

                <div className="xa-lic-hint">
                  Example: 7 days activates when the client first logs in with that key.
                </div>
              </div>
            </div>

            <div className="xa-lic-modal-foot">
              <button type="button" className="xa-tbtn" onClick={() => setCreateOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="xa-lic-gen-btn">
                <CheckCircle2 size={14} /> Generate keys
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      <style>{`
        .xa-bulk-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 16px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.09);
          background: rgba(16, 18, 24, 0.92);
        }
        .xa-bulk-count {
          width: 24px;
          height: 24px;
          border-radius: 999px;
          background: #1a73e8;
          color: #ffffff;
          font-size: 12px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .xa-bulk-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .xa-row-check {
          width: 16px;
          height: 16px;
          accent-color: #1a73e8;
          cursor: pointer;
          border-radius: 4px;
        }

        /* Create Licenses Modal */
        .xa-lic-modal {
          width: 100%;
          max-width: 492px;
          max-height: calc(100vh - 32px);
          display: flex;
          flex-direction: column;
          background: #0c0d11;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 16px;
          box-shadow: 0 32px 80px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.04);
          overflow: hidden;
          animation: xa-fade-up 220ms cubic-bezier(0.16, 1, 0.3, 1) backwards;
        }
        .xa-lic-modal-head {
          padding: 16px 20px 14px;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .xa-lic-icon-tile {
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
        .xa-lic-modal-head h3 {
          margin: 0;
          font-family: var(--px-display);
          font-size: 18px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #fafafa;
          line-height: 1.2;
        }
        .xa-lic-modal-head p {
          margin: 4px 0 0;
          font-size: 12.5px;
          color: #8f96a3;
          line-height: 1.4;
        }
        .xa-lic-modal-head p strong {
          color: #fafafa;
          font-weight: 600;
        }
        .xa-lic-close {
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
        .xa-lic-close:hover {
          color: #fff;
          background: rgba(255, 255, 255, 0.1);
        }
        .xa-lic-modal-body {
          padding: 14px 20px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .xa-lic-section {
          background: rgba(255, 255, 255, 0.018);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          padding: 13px 15px;
        }
        .xa-lic-sec-tag {
          font-family: var(--px-mono);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.1em;
          color: #8b92a0;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .xa-lic-label {
          display: block;
          font-size: 12.5px;
          font-weight: 600;
          color: #f4f4f5;
          margin-bottom: 5px;
        }
        .xa-lic-input {
          width: 100%;
          height: 38px;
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
        .xa-lic-input::placeholder {
          color: #71717a;
        }
        .xa-lic-input:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.25);
        }
        .xa-lic-select {
          cursor: pointer;
          appearance: auto;
        }
        .xa-lic-select option {
          background: #0c0d11;
          color: #fafafa;
        }
        .xa-lic-amount {
          font-variant-numeric: tabular-nums;
          font-weight: 600;
        }
        .xa-lic-auto-btn {
          flex-shrink: 0;
          height: 38px;
          padding: 0 16px;
          border-radius: 9px;
          border: 1px solid rgba(59, 130, 246, 0.42);
          background: rgba(30, 58, 138, 0.25);
          color: #93c5fd;
          font-family: var(--px-display);
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.05em;
          cursor: pointer;
          transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        }
        .xa-lic-auto-btn:hover {
          background: rgba(37, 99, 235, 0.36);
          border-color: rgba(96, 165, 250, 0.65);
          color: #dbeafe;
        }
        .xa-lic-preview {
          margin-top: 9px;
          padding: 8px 13px;
          border-radius: 9px;
          border: 1px dashed rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.015);
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 36px;
        }
        .xa-lic-preview-tag {
          font-family: var(--px-mono);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.09em;
          color: #71717a;
          flex-shrink: 0;
        }
        .xa-lic-hint {
          margin-top: 8px;
          font-size: 11.5px;
          color: #71717a;
        }
        .xa-lic-accent {
          color: #60a5fa;
          font-family: var(--px-mono);
          font-weight: 600;
        }
        .xa-lic-modal-foot {
          padding: 12px 20px 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }
        .xa-lic-gen-btn {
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
        .xa-lic-gen-btn:hover {
          background: rgba(255, 255, 255, 0.14);
          border-color: rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </div>
  );
}
