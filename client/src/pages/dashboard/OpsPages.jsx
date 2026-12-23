import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch, formatDateTime } from '../../lib/api';

// ================= WEBHOOKS =================
export function WebhooksPage() {
  const { activeApp } = useAuth();
  const [hooks, setHooks] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [form, setForm] = useState({ name: '', url: '', events: ['login', 'register', 'license_redeem', 'ban'] });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/webhooks`);
    setHooks(res.webhooks || []);
    setDeliveries(res.deliveries || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/webhooks`, { method: 'POST', body: form });
      setForm({ name: '', url: '', events: ['login', 'register', 'license_redeem', 'ban'] });
      setMsg('Webhook created.');
      load();
    } catch (error) { setErr(error.message); }
  };

  const testHook = async (id) => {
    setMsg('Sending test webhook payload…');
    try {
      const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/webhooks/${id}/test`, { method: 'POST' });
      setMsg(`Test delivery finished · HTTP ${res.result.status || 'ERR'}`);
      load();
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Hdr eyebrow="INTEGRATIONS" title="Webhooks & Bots" />
      {msg && <div className="ac-badge blue" style={{ padding: '9px 12px', borderRadius: 8 }}>{msg}</div>}
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}

      <form onSubmit={add} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ flex: '1 1 180px' }}><span className="ac-lbl">Name</span><input className="ac-input" required placeholder="Discord Ops Alerts" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label style={{ flex: '2 1 280px' }}><span className="ac-lbl">Endpoint URL</span><input className="ac-input" required type="url" placeholder="https://discord.com/api/webhooks/..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Add Webhook</button>
      </form>

      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Name</th><th>URL</th><th>Events</th><th>Last Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>
            {hooks.map((h) => (
              <tr key={h.id}>
                <td style={{ fontWeight: 600, color: '#fff' }}>{h.name}</td>
                <td className="mono" style={{ fontSize: 11.5, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.url}</td>
                <td><div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{h.events.map((ev) => <span key={ev} className="ac-badge muted">{ev}</span>)}</div></td>
                <td><span className={`ac-badge ${h.last_status >= 200 && h.last_status < 300 ? 'green' : h.last_status ? 'amber' : 'muted'}`}>{h.last_status || 'Never'}</span></td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button type="button" className="ac-btn outline-xs" style={{ marginRight: 6 }} onClick={() => testHook(h.id)}><Send size={12} /> Test</button>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/webhooks/${h.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deliveries.length > 0 && (
        <div className="ac-panel ac-table-wrap">
          <div style={{ padding: '14px 18px', borderBottom: '1px solid #22262e', fontWeight: 600, fontSize: 13.5 }}>Recent Delivery Logs</div>
          <table className="ac-table">
            <thead><tr><th>Webhook</th><th>Event</th><th>Status</th><th>Time</th></tr></thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td>{d.webhook_name}</td>
                  <td className="mono" style={{ fontSize: 11.5 }}>{d.event}</td>
                  <td><span className={`ac-badge ${d.status_code >= 200 && d.status_code < 300 ? 'green' : 'red'}`}>{d.status_code || 'ERR'}</span></td>
                  <td style={{ fontSize: 12 }}>{formatDateTime(d.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

// ================= BLACKLISTS & WHITELISTS =================
export function RulesPage() {
  const { activeApp } = useAuth();
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ rule_type: 'blacklist', match_kind: 'ip', value: '', reason: '' });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/rules`);
    setRules(res.rules || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/rules`, { method: 'POST', body: form });
      setForm({ ...form, value: '', reason: '' });
      load();
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Hdr eyebrow="ACCESS POLICIES" title="Blacklists & Whitelists" />
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}
      <form onSubmit={add} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ width: 130 }}>
          <span className="ac-lbl">List</span>
          <select className="ac-input" value={form.rule_type} onChange={(e) => setForm({ ...form, rule_type: e.target.value })}>
            <option value="blacklist">Blacklist (Deny)</option>
            <option value="whitelist">Whitelist (Allow)</option>
          </select>
        </label>
        <label style={{ width: 120 }}>
          <span className="ac-lbl">Match Type</span>
          <select className="ac-input" value={form.match_kind} onChange={(e) => setForm({ ...form, match_kind: e.target.value })}>
            <option value="ip">IP</option>
            <option value="hwid">HWID</option>
            <option value="asn">ASN</option>
            <option value="country">Country</option>
          </select>
        </label>
        <label style={{ flex: '1 1 200px' }}><span className="ac-lbl">Value</span><input className="ac-input mono" required placeholder="203.0.113.55" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></label>
        <label style={{ flex: '1 1 200px' }}><span className="ac-lbl">Reason</span><input className="ac-input" placeholder="Abuse / VPN / Trusted office" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Add Rule</button>
      </form>
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Policy</th><th>Type</th><th>Value</th><th>Reason</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td><span className={`ac-badge ${r.rule_type === 'whitelist' ? 'green' : 'red'}`}>{r.rule_type}</span></td>
                <td className="mono" style={{ textTransform: 'uppercase', fontSize: 11 }}>{r.match_kind}</td>
                <td className="mono" style={{ color: '#fff' }}>{r.value}</td>
                <td style={{ color: '#9ca3af' }}>{r.reason || '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/rules/${r.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

// ================= CHATROOMS =================
export function ChatPage() {
  const { activeApp } = useAuth();
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState('general');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [newChan, setNewChan] = useState('');

  const load = useCallback(async (ch = activeChannel) => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/chat?channel=${encodeURIComponent(ch)}`);
    setChannels(res.channels || []);
    setActiveChannel(res.activeChannel || 'general');
    setMessages(res.messages || []);
  }, [activeApp?.id, activeChannel]);

  useEffect(() => { load().catch(() => {}); }, [activeApp?.id]);

  const sendMsg = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/chat/messages`, { method: 'POST', body: { channel: activeChannel, message: text } });
    setText('');
    load(activeChannel);
  };

  const addChannel = async (e) => {
    e.preventDefault();
    if (!newChan.trim()) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/chat/channels`, { method: 'POST', body: { name: newChan } });
    setNewChan('');
    load(newChan.trim().toLowerCase());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Hdr eyebrow="IN-APP COMMUNICATION" title="Chatrooms" />
      <div className="ac-panel" style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: 460, overflow: 'hidden' }}>
        <aside style={{ borderRight: '1px solid #22262e', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="mono" style={{ fontSize: 9.5, color: '#7d8594', letterSpacing: '1.3px' }}>CHANNELS</div>
          {channels.map((c) => (
            <button key={c.id} type="button" onClick={() => load(c.name)} className={`ac-btn small ${activeChannel === c.name ? 'blue' : 'ghost'}`} style={{ justifyContent: 'flex-start' }}>
              # {c.name}
            </button>
          ))}
          <form onSubmit={addChannel} style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
            <input className="ac-input" placeholder="new-channel" value={newChan} onChange={(e) => setNewChan(e.target.value)} style={{ padding: '6px 8px', fontSize: 12 }} />
            <button type="submit" className="ac-btn outline-xs"><Plus size={12} /></button>
          </form>
        </aside>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid #22262e', fontWeight: 600 }}># {activeChannel}</div>
          <div style={{ flex: 1, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto', maxHeight: 340 }}>
            {messages.length === 0 && <div style={{ color: '#7d8594', fontSize: 13 }}>No messages in #{activeChannel} yet.</div>}
            {messages.map((m) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '10px 14px', borderRadius: 9, background: m.is_admin ? 'rgba(21,93,252,0.1)' : '#14171f', border: `1px solid ${m.is_admin ? 'rgba(21,93,252,0.35)' : '#232833'}` }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 12.5, color: '#fff' }}>{m.author}</span>
                    {m.is_admin ? <span className="ac-badge blue">ADMIN</span> : null}
                    <span className="mono" style={{ fontSize: 10, color: '#717a8c' }}>{formatDateTime(m.created_at)}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#e2e6ee', marginTop: 4 }}>{m.message}</div>
                </div>
                <button type="button" className="ac-btn outline-xs" style={{ padding: 4 }} onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/chat/messages/${m.id}`, { method: 'DELETE' }); load(activeChannel); }}>
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={sendMsg} style={{ padding: 14, borderTop: '1px solid #22262e', display: 'flex', gap: 10 }}>
            <input className="ac-input" placeholder={`Message #${activeChannel} as admin…`} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="ac-btn blue small"><Send size={13} /> Send</button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ================= EVENT LOGS =================
export function LogsPage() {
  const { activeApp } = useAuth();
  const [logs, setLogs] = useState([]);
  const [level, setLevel] = useState('all');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/logs?level=${level}&q=${encodeURIComponent(q)}`);
    setLogs(res.logs || []);
  }, [activeApp?.id, level, q]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const clearAll = async () => {
    if (!window.confirm('Clear all event logs for this application?')) return;
    await apiFetch(`/api/dashboard/apps/${activeApp.id}/logs`, { method: 'DELETE' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <Hdr eyebrow="AUDIT TRAIL" title="Event Logs" />
        <button type="button" className="ac-btn outline-xs" onClick={clearAll}><Trash2 size={12} /> Clear Logs</button>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['all', 'info', 'warn', 'security', 'error'].map((lv) => (
            <button key={lv} type="button" className={`ac-btn small ${level === lv ? 'blue' : 'ghost'}`} style={{ textTransform: 'capitalize', padding: '6px 12px' }} onClick={() => setLevel(lv)}>
              {lv}
            </button>
          ))}
        </div>
        <input className="ac-input" style={{ width: 250 }} placeholder="Filter logs…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Level</th><th>Event</th><th>User</th><th>IP</th><th>Message</th><th>Time</th></tr></thead>
          <tbody>
            {logs.length === 0 && <tr><td colSpan={6} style={{ color: '#7d8594' }}>No logs found.</td></tr>}
            {logs.map((l) => (
              <tr key={l.id}>
                <td><span className={`ac-badge ${l.level === 'security' || l.level === 'error' ? 'red' : l.level === 'warn' ? 'amber' : 'blue'}`}>{l.level}</span></td>
                <td className="mono" style={{ fontSize: 11.5 }}>{l.event}</td>
                <td>{l.username || '—'}</td>
                <td className="mono" style={{ fontSize: 11.5 }}>{l.ip || '—'}</td>
                <td>{l.message}</td>
                <td style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{formatDateTime(l.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ================= TEAM =================
export function TeamPage() {
  const { activeApp } = useAuth();
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ display_name: '', email: '', role: 'reseller', key_quota: 100 });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!activeApp?.id) return;
    const res = await apiFetch(`/api/dashboard/apps/${activeApp.id}/team`);
    setMembers(res.members || []);
  }, [activeApp?.id]);

  useEffect(() => { load().catch(() => {}); }, [load]);

  const invite = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch(`/api/dashboard/apps/${activeApp.id}/team`, { method: 'POST', body: { ...form, key_quota: Number(form.key_quota) } });
      setForm({ display_name: '', email: '', role: 'reseller', key_quota: 100 });
      load();
    } catch (error) { setErr(error.message); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Hdr eyebrow="TEAM & RESELLERS" title="Team Management" />
      {err && <div className="ac-badge red" style={{ padding: '9px 12px', borderRadius: 8 }}>{err}</div>}
      <form onSubmit={invite} className="ac-panel" style={{ padding: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <label style={{ flex: '1 1 160px' }}><span className="ac-lbl">Display name</span><input className="ac-input" required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Partner Co" /></label>
        <label style={{ flex: '1 1 200px' }}><span className="ac-lbl">Email</span><input className="ac-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="partner@example.com" /></label>
        <label style={{ width: 130 }}>
          <span className="ac-lbl">Role</span>
          <select className="ac-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="reseller">Reseller</option>
            <option value="manager">Manager</option>
          </select>
        </label>
        <label style={{ width: 100 }}><span className="ac-lbl">Key Quota</span><input className="ac-input" type="number" min={0} value={form.key_quota} onChange={(e) => setForm({ ...form, key_quota: e.target.value })} /></label>
        <button type="submit" className="ac-btn blue small"><Plus size={14} /> Invite Member</button>
      </form>
      <div className="ac-panel ac-table-wrap">
        <table className="ac-table">
          <thead><tr><th>Member</th><th>Role</th><th>Key Quota</th><th>Status</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td><div style={{ fontWeight: 600, color: '#fff' }}>{m.display_name}</div><div style={{ fontSize: 11.5, color: '#788296' }}>{m.email}</div></td>
                <td><span className={`ac-badge ${m.role === 'manager' ? 'blue' : 'green'}`}>{m.role}</span></td>
                <td className="mono">{m.keys_used} / {m.key_quota}</td>
                <td><span className="ac-badge muted">{m.status}</span></td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" className="ac-btn outline-xs" onClick={async () => { await apiFetch(`/api/dashboard/apps/${activeApp.id}/team/${m.id}`, { method: 'DELETE' }); load(); }}><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.ac-lbl{display:block;font-size:11px;color:#9aa2b1;margin-bottom:5px}`}</style>
    </div>
  );
}

function Hdr({ eyebrow, title }) {
  return (
    <div>
      <span className="eyebrow">{eyebrow}</span>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>{title}</h1>
    </div>
  );
}
