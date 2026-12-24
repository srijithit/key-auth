import React, { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Copy } from 'lucide-react';
import { AdamAuthMark } from '../components/BrandMark';
import SpotlightCursor from '../components/SpotlightCursor';
import { useAuth } from '../context/AuthContext';

function EyeIconOn() {
  return (
    <svg className="aa-eye-on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function EyeIconOff() {
  return (
    <svg className="aa-eye-off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.6 10.6A3.2 3.2 0 0 0 12 15.2a3.2 3.2 0 0 0 3.2-3.2 3.2 3.2 0 0 0-.4-1.55" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6.7 6.8C4.2 8.3 2.5 10.6 2 12c0 0 3.5 7 10 7 2.1 0 3.9-.6 5.4-1.5M17.3 14.8c1.4-1 2.5-2.3 3.7-2.8 0 0-3.5-7-10-7-.9 0-1.8.1-2.6.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SignInGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  );
}

function BouncingLoader({ visible }) {
  if (!visible) return null;
  return (
    <div className="aa-boot-loader" aria-live="assertive" aria-busy="true" aria-label="Signing in">
      <svg className="aa-msg-loading" width="40" height="40" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
        <circle cx="4" cy="12" r="2" fill="currentColor">
          <animate id="aa_msg_a" begin="0;aa_msg_c.end+0.25s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
        </circle>
        <circle cx="12" cy="12" r="2" fill="currentColor">
          <animate begin="aa_msg_a.begin+0.1s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
        </circle>
        <circle cx="20" cy="12" r="2" fill="currentColor">
          <animate id="aa_msg_c" begin="aa_msg_a.begin+0.2s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
        </circle>
      </svg>
    </div>
  );
}

function TwoFactorStep({ challenge, rememberMe, onCancel, onVerified, setBusy }) {
  const { verify2fa } = useAuth();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const inputsRef = useRef([]);
  const submittingRef = useRef(false);

  const performVerify = async (code) => {
    if (submittingRef.current) return;
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    submittingRef.current = true;
    setError('');
    setSubmitting(true);
    setBusy(true);
    try {
      await verify2fa(challenge.challengeToken, code, rememberMe);
      onVerified();
    } catch (err) {
      setError(err.message);
      setDigits(['', '', '', '', '', '']);
      inputsRef.current[0]?.focus();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setBusy(false);
    }
  };

  const handleChange = (idx, raw) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => prev.map((d, i) => (i === idx ? '' : d)));
      return;
    }
    const next = [...digits];
    if (clean.length > 1) {
      for (let i = 0; i < clean.length && idx + i < 6; i++) {
        next[idx + i] = clean[i];
      }
      setDigits(next);
      const focusIdx = Math.min(5, idx + clean.length);
      inputsRef.current[focusIdx]?.focus();
    } else {
      next[idx] = clean;
      setDigits(next);
      if (idx < 5) inputsRef.current[idx + 1]?.focus();
    }

    const combined = next.join('');
    if (combined.length === 6 && /^\d{6}$/.test(combined)) {
      performVerify(combined);
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    inputsRef.current[Math.min(5, pasted.length - 1)]?.focus();
    if (pasted.length === 6) {
      performVerify(pasted);
    }
  };

  const submitCode = (e) => {
    e.preventDefault();
    performVerify(digits.join(''));
  };

  const copySecret = () => {
    if (!challenge.manualSecret) return;
    navigator.clipboard?.writeText(challenge.manualSecret).catch(() => {});
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 1500);
  };

  return (
    <>
      <div className="aa-shad-card__header">
        <h1 className="aa-shad-card__title">
          <SignInGlyph />
          {challenge.setupRequired ? 'Set up 2FA' : 'Verify code'}
        </h1>
        <p className="aa-shad-card__desc">
          {challenge.setupRequired
            ? 'Scan this QR code with Google Authenticator to continue.'
            : 'Complete two-factor authentication to continue.'}
        </p>
      </div>

      <div className="aa-shad-card__content">
        <form onSubmit={submitCode} autoComplete="off">
          <div className="aa-field-group">
            {error && (
              <div className="aa-error" role="alert">
                {error}
              </div>
            )}

            {challenge.setupRequired && challenge.qrDataUrl && (
              <div className="aa-qr-wrap">
                <div className="aa-qr-box">
                  <img src={challenge.qrDataUrl} alt="Google Authenticator QR code" width="168" height="168" />
                </div>
                <p className="aa-secret-hint">Or enter this setup key manually in Google Authenticator:</p>
                <button type="button" className="aa-secret" onClick={copySecret} title="Click to copy setup key">
                  <span>{challenge.manualSecret}</span>
                  {copiedSecret ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            )}

            <div className="aa-2fa-head">
              <div className="aa-2fa-title">Authenticator code</div>
              <p className="aa-2fa-sub">
                Open your authenticator app and enter the 6-digit code to finish signing in.
              </p>
            </div>

            <div className="aa-otp-slots" onPaste={handlePaste}>
              {digits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => { inputsRef.current[idx] = el; }}
                  type="text"
                  inputMode="numeric"
                  pattern="\d*"
                  maxLength={1}
                  autoFocus={idx === 0}
                  aria-label={`Digit ${idx + 1}`}
                  className="aa-otp-slot"
                  value={d}
                  onChange={(e) => handleChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                />
              ))}
            </div>

            <button type="submit" className="aa-shad-btn" disabled={submitting}>
              Verify &amp; sign in
            </button>

            <button type="button" className="aa-2fa-back" onClick={onCancel}>
              Cancel and sign in again
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

export function LoginPage() {
  const { login, account, loading } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && account) {
    return <Navigate to="/app/overview" replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await login(identifier.trim(), password, rememberMe);
      if (res?.requires2fa) {
        setChallenge(res);
      } else {
        navigate('/app/overview');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell busy={busy}>
      {challenge ? (
        <TwoFactorStep
          challenge={challenge}
          rememberMe={rememberMe}
          setBusy={setBusy}
          onCancel={() => {
            setChallenge(null);
            setError('');
          }}
          onVerified={() => navigate('/app/overview')}
        />
      ) : (
        <>
          <div className="aa-shad-card__header">
            <h1 className="aa-shad-card__title">
              <SignInGlyph />
              Sign in
            </h1>
            <p className="aa-shad-card__desc">Use your email and password to continue.</p>
          </div>

          <div className="aa-shad-card__content">
            <form onSubmit={submit} id="aa-login-form" autoComplete="on">
              <div className="aa-field-group">
                {error && (
                  <div className="aa-error" role="alert">
                    {error}
                  </div>
                )}

                <div className="aa-field">
                  <label className="aa-field__label" htmlFor="username">
                    Email or username
                  </label>
                  <input
                    type="text"
                    id="username"
                    name="username"
                    placeholder="you@example.com"
                    autoComplete="username"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck="false"
                    className="aa-shad-input"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                  />
                </div>

                <div className="aa-field">
                  <label className="aa-field__label" htmlFor="password">
                    Password
                  </label>
                  <div className="aa-pass-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      placeholder="Password"
                      autoComplete="current-password"
                      className="aa-shad-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={`aa-pass-toggle ${showPassword ? 'is-shown' : ''}`}
                      id="aa-pass-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <EyeIconOn />
                      <EyeIconOff />
                    </button>
                  </div>
                </div>

                <div className="aa-remember">
                  <input
                    type="checkbox"
                    id="remember"
                    name="remember"
                    value="1"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <label htmlFor="remember">Remember me</label>
                </div>

                <button name="login" type="submit" className="aa-shad-btn" disabled={busy}>
                  Sign in
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, account, loading } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && account) {
    return <Navigate to="/app/overview" replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await register(username.trim(), email.trim(), password);
      if (res?.requires2fa) {
        setChallenge(res);
      } else {
        navigate('/app/overview');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell busy={busy}>
      {challenge ? (
        <TwoFactorStep
          challenge={challenge}
          rememberMe={true}
          setBusy={setBusy}
          onCancel={() => {
            setChallenge(null);
            setError('');
          }}
          onVerified={() => navigate('/app/overview')}
        />
      ) : (
        <>
          <div className="aa-shad-card__header">
            <h1 className="aa-shad-card__title">
              <SignInGlyph />
              Create account
            </h1>
            <p className="aa-shad-card__desc">Set up your ADAM Auth workspace to continue.</p>
          </div>

          <div className="aa-shad-card__content">
            <form onSubmit={submit} autoComplete="on">
              <div className="aa-field-group">
                {error && (
                  <div className="aa-error" role="alert">
                    {error}
                  </div>
                )}

                <div className="aa-field">
                  <label className="aa-field__label" htmlFor="reg-username">
                    Username
                  </label>
                  <input
                    type="text"
                    id="reg-username"
                    placeholder="username"
                    autoComplete="username"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck="false"
                    className="aa-shad-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    minLength={3}
                    required
                  />
                </div>

                <div className="aa-field">
                  <label className="aa-field__label" htmlFor="reg-email">
                    Email
                  </label>
                  <input
                    type="email"
                    id="reg-email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="aa-shad-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="aa-field">
                  <label className="aa-field__label" htmlFor="reg-password">
                    Password
                  </label>
                  <div className="aa-pass-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="reg-password"
                      placeholder="Password"
                      autoComplete="new-password"
                      className="aa-shad-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className={`aa-pass-toggle ${showPassword ? 'is-shown' : ''}`}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <EyeIconOn />
                      <EyeIconOff />
                    </button>
                  </div>
                </div>

                <button type="submit" className="aa-shad-btn" disabled={busy}>
                  Create account
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </AuthShell>
  );
}

function AuthShell({ children, busy = false }) {
  return (
    <div className="aa-login-root">
      <div className="aa-grid-bg" aria-hidden="true" />
      <SpotlightCursor />

      <div className="aa-login-stage">
        <div className="aa-login-stack">
          <div className="aa-login-brand">
            <span className="aa-login-brand__logo">
              <AdamAuthMark size={48} />
            </span>
            <h2 className="aa-login-brand__name">ADAM Auth</h2>
            <p className="aa-login-brand__tag">Secure licensing platform</p>
          </div>

          <div className="aa-shad-card">{children}</div>
        </div>
      </div>

      <BouncingLoader visible={busy} />

      <style>{`
        .aa-login-root {
          --aa-login-bg: #000000;
          --aa-login-width: 26rem;
          --aa-card-bg: hsl(0 0% 6%);
          --aa-card-border: hsl(0 0% 14.9%);
          --aa-card-fg: hsl(0 0% 98%);
          --aa-muted: hsl(0 0% 63.9%);
          --aa-input-bg: hsl(0 0% 6%);
          --aa-input-border: hsl(0 0% 14.9%);
          --aa-ring: hsl(0 0% 83.1%);
          --aa-primary: hsl(0 0% 98%);
          --aa-primary-fg: hsl(0 0% 9%);
          position: relative;
          min-height: 100vh;
          min-height: 100dvh;
          background: var(--aa-login-bg);
          color: var(--aa-card-fg);
          font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          overflow-x: hidden;
          -webkit-font-smoothing: antialiased;
        }

        .aa-grid-bg {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
          width: 100%;
          height: 100%;
          background: #000000;
          background-image: radial-gradient(circle, rgba(255, 255, 255, 0.2) 1.5px, transparent 1.5px);
          background-size: 30px 30px;
          background-position: 0 0;
          transform: translateZ(0);
          backface-visibility: hidden;
          isolation: isolate;
          contain: layout paint style;
        }

        .aa-login-stage {
          position: relative;
          z-index: 10;
          box-sizing: border-box;
          width: 100%;
          min-height: 100vh;
          min-height: 100dvh;
          min-height: 100svh;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow-x: hidden;
          overflow-y: auto;
          padding:
            max(1.25rem, env(safe-area-inset-top, 0px))
            max(1.25rem, env(safe-area-inset-right, 0px))
            max(1.25rem, env(safe-area-inset-bottom, 0px))
            max(1.25rem, env(safe-area-inset-left, 0px));
        }

        .aa-login-stack {
          position: relative;
          width: min(100%, var(--aa-login-width));
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.35rem;
          animation: aa-login-in 0.55s cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @keyframes aa-login-in {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .aa-login-brand {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.625rem;
          width: 100%;
          text-align: center;
        }

        .aa-login-brand__logo {
          width: 3rem;
          height: 3rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 0.625rem;
          background: #000000;
          overflow: hidden;
        }

        .aa-login-brand__name {
          margin: 0;
          font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
          font-size: 1.5rem;
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.1;
          color: hsl(0 0% 98%);
        }

        .aa-login-brand__tag {
          margin: 0;
          font-size: 0.68rem;
          font-weight: 500;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: hsl(0 0% 52%);
        }

        .aa-shad-card {
          width: 100%;
          border-radius: 0.625rem;
          border: 1px solid var(--aa-card-border);
          background: hsl(0 0% 5% / 0.92);
          color: var(--aa-card-fg);
          box-shadow:
            0 0 0 1px hsl(0 0% 100% / 0.04),
            0 20px 50px hsl(0 0% 0% / 0.45);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }

        .aa-shad-card__header {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          padding: 1.75rem 1.75rem 0;
        }

        .aa-shad-card__title {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin: 0;
          font-size: 1.625rem;
          font-weight: 600;
          line-height: 1;
          letter-spacing: -0.025em;
          color: var(--aa-card-fg);
        }

        .aa-shad-card__title svg {
          width: 1rem;
          height: 1rem;
          color: var(--aa-muted);
          flex-shrink: 0;
        }

        .aa-shad-card__desc {
          margin: 0;
          font-size: 0.875rem;
          line-height: 1.25rem;
          color: var(--aa-muted);
        }

        .aa-shad-card__content {
          padding: 1.35rem 1.75rem 1.75rem;
        }

        .aa-field-group {
          display: flex;
          flex-direction: column;
          gap: 1.125rem;
        }

        .aa-error {
          padding: 0.625rem 0.75rem;
          border-radius: 0.375rem;
          border: 1px solid hsl(0 84.2% 60.2% / 0.4);
          background: hsl(0 84.2% 60.2% / 0.1);
          color: hsl(0 90% 80%);
          font-size: 0.84rem;
          line-height: 1.4;
        }

        .aa-field {
          display: flex;
          flex-direction: column;
          gap: 0.375rem;
        }

        .aa-field__label {
          font-size: 0.875rem;
          font-weight: 500;
          line-height: 1;
          color: var(--aa-card-fg);
        }

        .aa-shad-input {
          display: flex;
          width: 100%;
          height: 2.75rem;
          box-sizing: border-box;
          border-radius: 0.375rem;
          border: 1px solid var(--aa-input-border);
          background: var(--aa-input-bg);
          padding: 0.625rem 0.875rem;
          font-size: 0.9375rem;
          line-height: 1.25rem;
          color: var(--aa-card-fg);
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .aa-shad-input::placeholder { color: var(--aa-muted); }
        .aa-shad-input:hover { border-color: hsl(0 0% 22%); }
        .aa-shad-input:focus {
          border-color: var(--aa-ring);
          box-shadow: 0 0 0 2px hsl(0 0% 98% / 0.12);
        }

        .aa-pass-wrap { position: relative; }
        .aa-pass-wrap .aa-shad-input { padding-right: 2.5rem; }

        .aa-pass-toggle {
          position: absolute;
          top: 50%;
          right: 0.5rem;
          transform: translateY(-50%);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.75rem;
          height: 1.75rem;
          padding: 0;
          border: 0;
          border-radius: 0.25rem;
          background: transparent;
          color: var(--aa-muted);
          cursor: pointer;
        }
        .aa-pass-toggle:hover { color: var(--aa-card-fg); background: hsl(0 0% 14.9%); }
        .aa-pass-toggle svg { width: 1rem; height: 1rem; }
        .aa-pass-toggle .aa-eye-off { display: none; }
        .aa-pass-toggle.is-shown .aa-eye-on { display: none; }
        .aa-pass-toggle.is-shown .aa-eye-off { display: block; }

        .aa-remember {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          user-select: none;
        }
        .aa-remember input {
          width: 1rem;
          height: 1rem;
          margin: 0;
          accent-color: var(--aa-card-fg);
          cursor: pointer;
        }
        .aa-remember label { font-size: 0.875rem; color: var(--aa-muted); cursor: pointer; }

        .aa-shad-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 2.5rem;
          padding: 0 1rem;
          border: 0;
          border-radius: 0.375rem;
          background: var(--aa-primary);
          color: var(--aa-primary-fg);
          font-size: 0.9375rem;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;
        }
        .aa-shad-btn:hover:not(:disabled) {
          background: hsl(0 0% 92%);
          transform: translateY(-1px);
          box-shadow: 0 8px 24px hsl(0 0% 0% / 0.35);
        }
        .aa-shad-btn:disabled { opacity: 0.7; cursor: not-allowed; }

        /* 2FA Step (exact xiter.in design) */
        .aa-2fa-head {
          text-align: center;
          margin-top: 0.15rem;
        }
        .aa-2fa-title {
          margin: 0 0 0.4rem;
          font-size: 0.96rem;
          font-weight: 600;
          color: var(--aa-card-fg);
        }
        .aa-2fa-sub {
          margin: 0;
          font-size: 0.84rem;
          line-height: 1.45;
          color: var(--aa-muted);
        }

        .aa-qr-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.65rem;
          margin-bottom: 0.25rem;
        }
        .aa-qr-box {
          padding: 0.65rem;
          border-radius: 0.5rem;
          background: #ffffff;
          line-height: 0;
        }
        .aa-qr-box img {
          display: block;
          width: 168px;
          height: 168px;
        }
        .aa-secret-hint {
          margin: 0;
          font-size: 0.74rem;
          color: var(--aa-muted);
          text-align: center;
        }
        .aa-secret {
          width: 100%;
          box-sizing: border-box;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 0.78rem;
          letter-spacing: 0.1em;
          color: var(--aa-card-fg);
          background: hsl(0 0% 8%);
          border: 1px solid var(--aa-card-border);
          border-radius: 0.375rem;
          padding: 0.65rem 0.75rem;
          word-break: break-all;
          cursor: pointer;
        }
        .aa-secret:hover { border-color: hsl(0 0% 28%); }

        .aa-otp-slots {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 0.5rem;
          width: 100%;
          margin: 0 auto 0.2rem;
        }
        .aa-otp-slot {
          width: 100%;
          height: 2.85rem;
          box-sizing: border-box;
          text-align: center;
          font-size: 1.15rem;
          font-weight: 600;
          color: var(--aa-card-fg);
          background: var(--aa-input-bg);
          border: 1px solid var(--aa-input-border);
          border-radius: 0.375rem;
          outline: none;
          padding: 0;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .aa-otp-slot:focus {
          border-color: var(--aa-ring);
          box-shadow: 0 0 0 2px hsl(0 0% 98% / 0.12);
        }

        .aa-2fa-back {
          display: block;
          width: 100%;
          text-align: center;
          margin: 0.1rem 0 0;
          padding: 0.2rem;
          border: 0;
          background: transparent;
          font-size: 0.84rem;
          color: var(--aa-muted);
          cursor: pointer;
        }
        .aa-2fa-back:hover { color: var(--aa-card-fg); }

        .aa-boot-loader {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.55);
          pointer-events: all;
        }
        .aa-msg-loading { width: 2.75rem; height: 2.75rem; color: #fff; }

        @media (max-width: 420px) {
          .aa-login-root { --aa-login-width: min(22rem, 100%); }
          .aa-otp-slots { gap: 0.35rem; }
          .aa-otp-slot { height: 2.55rem; font-size: 1rem; }
        }
      `}</style>
    </div>
  );
}
