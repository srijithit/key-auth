import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { BrandLogo, BrandShield } from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/app/overview');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const loginDemo = async (demoEmail, demoPass) => {
    setError('');
    setBusy(true);
    try {
      await login(demoEmail, demoPass);
      navigate('/app/overview');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in with your Owner, Manager, or Reseller account."
      footer={
        <span>
          New here?{' '}
          <Link to="/app/register" style={{ color: '#8badff', fontWeight: 500 }}>
            Create an owner account
          </Link>
        </span>
      }
    >
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <div className="ac-badge red" style={{ borderRadius: 8, padding: '9px 12px', whiteSpace: 'normal' }}>{error}</div>}
        <label>
          <span style={{ display: 'block', fontSize: 12, color: '#aeb5c2', marginBottom: 6 }}>Email address</span>
          <input className="ac-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@adamcorp.dev" />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 12, color: '#aeb5c2', marginBottom: 6 }}>Password</span>
          <input className="ac-input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••" />
        </label>
        <button className="ac-btn" type="submit" disabled={busy} style={{ width: '100%', justifyContent: 'space-between', marginTop: 6 }}>
          <span>{busy ? 'Signing in…' : 'Sign in'}</span>
          <ArrowUpRight size={15} />
        </button>
      </form>

      <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid #22262e', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="ac-btn ghost"
          disabled={busy}
          onClick={() => loginDemo('demo@adamcorp.dev', 'AdamCorp2026!')}
          style={{ width: '100%', justifyContent: 'space-between' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={15} color="#8badff" />
            Try Demo Account
          </span>
          <ArrowRight size={14} />
        </button>
        <div className="mono" style={{ fontSize: 10.5, color: '#717a8c', textAlign: 'center' }}>
          demo@adamcorp.dev · AdamCorp2026!
        </div>
        <div style={{ fontSize: 11.5, color: '#7d8594', textAlign: 'center', lineHeight: 1.5 }}>
          Managers &amp; Resellers: sign in above using the email and password created by your workspace owner in <strong>Team</strong>.
        </div>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(username, email, password);
      navigate('/app/overview');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your workspace."
      subtitle="Launch your first authenticated application in under a minute."
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/app/login" style={{ color: '#8badff', fontWeight: 500 }}>
            Sign in
          </Link>
        </span>
      }
    >
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <div className="ac-badge red" style={{ borderRadius: 8, padding: '9px 12px', whiteSpace: 'normal' }}>{error}</div>}
        <label>
          <span style={{ display: 'block', fontSize: 12, color: '#aeb5c2', marginBottom: 6 }}>Username</span>
          <input className="ac-input" type="text" required minLength={3} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="alex.dev" />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 12, color: '#aeb5c2', marginBottom: 6 }}>Email address</span>
          <input className="ac-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </label>
        <label>
          <span style={{ display: 'block', fontSize: 12, color: '#aeb5c2', marginBottom: 6 }}>Password (min 8 characters)</span>
          <input className="ac-input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a strong password" />
        </label>
        <button className="ac-btn blue" type="submit" disabled={busy} style={{ width: '100%', justifyContent: 'space-between', marginTop: 6 }}>
          <span>{busy ? 'Creating account…' : 'Create free account'}</span>
          <ArrowUpRight size={15} />
        </button>
      </form>
    </AuthShell>
  );
}

function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#090a0c',
        backgroundImage:
          'radial-gradient(ellipse at 50% 0%, rgba(21,93,252,0.16), transparent 55%), linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 36px 36px, 36px 36px',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <div style={{ padding: '24px 36px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/"><BrandLogo /></Link>
        <Link to="/docs" className="ac-text-link" style={{ fontSize: 12.5, color: '#9ca3af' }}>
          Documentation <ArrowUpRight size={13} />
        </Link>
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 20px 64px' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 440,
            background: '#111318',
            border: '1px solid #282d38',
            borderRadius: 14,
            padding: '34px 32px',
            boxShadow: '0 40px 80px rgba(0,0,0,0.65)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <BrandShield size={24} />
            <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#8badff' }}>
              DEVELOPER CONSOLE
            </span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em', margin: '0 0 8px' }}>
            {title}
          </h1>
          <p style={{ margin: '0 0 26px', color: '#8f96a3', fontSize: 13.5 }}>{subtitle}</p>
          {children}
          <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid #22262e', textAlign: 'center', fontSize: 12.5, color: '#8f96a3' }}>
            {footer}
          </div>
        </div>
      </div>
    </div>
  );
}
