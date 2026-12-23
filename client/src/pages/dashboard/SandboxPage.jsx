import React, { useState } from 'react';
import { Play, Terminal } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ACTIONS = [
  { id: 'init', label: 'init — Initialize session', needsSession: false },
  { id: 'license', label: 'license — Activate / sign in with key', needsSession: true },
  { id: 'login', label: 'login — Sign in user', needsSession: true },
  { id: 'register', label: 'register — Register with key', needsSession: true },
  { id: 'check', label: 'check — Verify session', needsSession: true },
  { id: 'var', label: 'var — Read global variable', needsSession: true },
  { id: 'fetchonline', label: 'fetchonline — List online users', needsSession: true },
  { id: 'log', label: 'log — Push event log', needsSession: true },
  { id: 'logout', label: 'logout — Terminate session', needsSession: true }
];

export default function SandboxPage() {
  const { activeApp } = useAuth();
  const [action, setAction] = useState('init');
  const [sessionId, setSessionId] = useState('');
  const [username, setUsername] = useState('alex.dev');
  const [password, setPassword] = useState('UserPass123!');
  const [key, setKey] = useState('ADAM-DEMO-2026-KEY1');
  const [hwid, setHwid] = useState('S-1-5-21-8F2A-91BC-E043');
  const [varid, setVarid] = useState('app.message');
  const [logMsg, setLogMsg] = useState('Sandbox heartbeat ping');
  const [resp, setResp] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!activeApp) return;
    setBusy(true);
    const payload = {
      type: action,
      name: activeApp.name,
      ownerid: activeApp.owner_id,
      ver: activeApp.version,
      ...(action !== 'init' ? { sessionid: sessionId } : {}),
      ...(action === 'license' || action === 'register' ? { key, hwid } : {}),
      ...(action === 'login' || action === 'register' ? { username, pass: password, hwid } : {}),
      ...(action === 'var' ? { varid } : {}),
      ...(action === 'log' ? { message: logMsg } : {})
    };
    try {
      const r = await fetch('/api/1.3/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await r.json();
      if (action === 'init' && json.sessionid) setSessionId(json.sessionid);
      setResp({
        status: r.status,
        signature: r.headers.get('x-adamcorp-signature') || '—',
        request: payload,
        body: json
      });
    } catch (err) {
      setResp({ status: 0, signature: '—', request: payload, body: { error: err.message } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <span className="eyebrow">LIVE REST API TESTER</span>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 500, letterSpacing: '-0.03em', margin: '6px 0 0' }}>
          API v1.3 Sandbox
        </h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 18 }}>
        <div className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label>
            <span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>ACTION TYPE</span>
            <select className="ac-input" value={action} onChange={(e) => setAction(e.target.value)}>
              {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </label>
          {action !== 'init' && (
            <label>
              <span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>SESSION ID (auto-filled after init)</span>
              <input className="ac-input mono" value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="Run type=init first" />
            </label>
          )}
          {(action === 'login' || action === 'register') && (
            <>
              <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>USERNAME</span><input className="ac-input" value={username} onChange={(e) => setUsername(e.target.value)} /></label>
              <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>PASSWORD</span><input className="ac-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            </>
          )}
          {(action === 'license' || action === 'register') && (
            <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>LICENSE KEY</span><input className="ac-input mono" value={key} onChange={(e) => setKey(e.target.value)} /></label>
          )}
          {(action === 'license' || action === 'login' || action === 'register') && (
            <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>HWID</span><input className="ac-input mono" value={hwid} onChange={(e) => setHwid(e.target.value)} /></label>
          )}
          {action === 'var' && (
            <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>VARIABLE KEY</span><input className="ac-input mono" value={varid} onChange={(e) => setVarid(e.target.value)} /></label>
          )}
          {action === 'log' && (
            <label><span className="mono" style={{ display: 'block', fontSize: 10, color: '#7d8594', marginBottom: 6 }}>LOG MESSAGE</span><input className="ac-input" value={logMsg} onChange={(e) => setLogMsg(e.target.value)} /></label>
          )}

          <button type="button" className="ac-btn blue" disabled={busy || !activeApp} onClick={run}>
            <Play size={14} /> {busy ? 'Sending…' : 'Execute POST /api/1.3/'}
          </button>
        </div>

        <div className="ac-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <Terminal size={15} color="#8badff" /> Response Inspector
            </span>
            {resp && (
              <span className={`ac-badge ${resp.status >= 200 && resp.status < 300 ? 'green' : 'red'}`}>
                HTTP {resp.status}
              </span>
            )}
          </div>
          {!resp ? (
            <div style={{ color: '#7d8594', fontSize: 13, padding: '28px 0' }}>
              Start by selecting <code>init</code> and clicking Execute. The live session ID will automatically populate for subsequent calls.
            </div>
          ) : (
            <>
              <div className="mono" style={{ fontSize: 10, color: '#7d8594', wordBreak: 'break-all' }}>
                X-AdamCorp-Signature: <span style={{ color: '#8badff' }}>{resp.signature.slice(0, 40)}…</span>
              </div>
              <pre className="mono" style={{ margin: 0, background: '#080a0e', border: '1px solid #22262f', borderRadius: 8, padding: 14, fontSize: 11.5, color: '#a6d7bb', overflowX: 'auto', maxHeight: 360 }}>
                {JSON.stringify(resp.body, null, 2)}
              </pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
