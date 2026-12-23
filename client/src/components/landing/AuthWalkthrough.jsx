import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import { BrandShield } from '../BrandMark';

const FLOWS = [
  {
    id: '01',
    tab: 'Username & password',
    icon: '↳',
    title: 'Welcome back.',
    subtitle: 'Sign in to continue to your application.',
    cta: 'Sign in',
    fields: [
      { label: 'Username', placeholder: 'alex.dev', demoVal: 'alex.dev', type: 'text' },
      { label: 'Password', placeholder: '••••••••••••', demoVal: '••••••••••••', type: 'password' },
      { label: '2FA code (if enabled)', placeholder: '6-digit code', demoVal: '482910', type: 'text' }
    ]
  },
  {
    id: '02',
    tab: 'License key',
    icon: '⌑',
    title: 'Your key. Your access.',
    subtitle: 'Activate your application with a license key.',
    cta: 'Activate license',
    fields: [
      { label: 'License key', placeholder: 'ADAM-PRO9-8F2A-4K7L', demoVal: 'ADAM-DEMO-2026-KEY1', type: 'text' },
      { label: '2FA code (if enabled)', placeholder: 'Optional authenticator code', demoVal: '', type: 'text' }
    ]
  },
  {
    id: '03',
    tab: 'Email one-time code',
    icon: '✉',
    title: 'An easier way in.',
    subtitle: 'Receive a one-time code in your inbox.',
    cta: 'Send one-time code',
    fields: [
      { label: 'Email address', placeholder: 'you@company.com', demoVal: 'alex@adamcorp.dev', type: 'email' }
    ]
  },
  {
    id: '04',
    tab: 'Magic link',
    icon: '↗',
    title: 'Skip the password.',
    subtitle: 'Sign in with a link sent to your email.',
    cta: 'Send magic link',
    fields: [
      { label: 'Email address', placeholder: 'you@company.com', demoVal: 'team@adamcorp.dev', type: 'email' }
    ]
  }
];

export function AuthWalkthrough() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Demo running · no information is sent');
  const [values, setValues] = useState({});

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % FLOWS.length);
      setStatusMsg('Demo running · no information is sent');
    }, 4200);
    return () => clearInterval(id);
  }, [paused]);

  const flow = FLOWS[active];

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatusMsg(`Simulated "${flow.cta}" succeeded · 200 OK (no data left your browser)`);
  };

  return (
    <section id="authentication" className="ac-auth-band ac-section">
      <div className="ac-wrap ac-auth-grid">
        <div>
          <span className="eyebrow">02 / AUTHENTICATION</span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: 'clamp(32px, 3.6vw, 44px)', letterSpacing: '-0.04em', lineHeight: 1.15, margin: '14px 0 18px' }}>
            One platform.
            <br />
            More ways in.
          </h2>
          <p style={{ color: '#92959d', maxWidth: 420, marginBottom: 32 }}>
            A login flow should fit your product. Choose how users sign in, then manage their access
            from the same place.
          </p>

          <div role="tablist" aria-label="Authentication methods">
            {FLOWS.map((item, idx) => (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active === idx}
                className={`ac-auth-tab ${active === idx ? 'active' : ''}`}
                onClick={() => {
                  setActive(idx);
                  setStatusMsg('Interactive preview · no information is sent');
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <span className="mono" style={{ fontSize: 10.5, color: active === idx ? '#8badff' : '#5e6573' }}>
                    {item.id}
                  </span>
                  <span>{item.tab}</span>
                </span>
                <ArrowUpRight size={15} color={active === idx ? '#8badff' : '#555c68'} />
              </button>
            ))}
          </div>
        </div>

        <div className="ac-login-stage">
          <span className="ac-stage-plus" style={{ top: -8, left: -5 }}>+</span>
          <span className="ac-stage-plus" style={{ bottom: -8, right: -5 }}>+</span>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 9.5, letterSpacing: '1.4px', color: '#a8b0bf' }}>
              <span className={`dot-green ${paused ? '' : 'pulse'}`} />
              {paused ? 'PAUSED' : 'LIVE WALKTHROUGH'}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#8badff',
                fontSize: 11.5,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer'
              }}
            >
              {paused ? <>Resume demo <Play size={12} /></> : <>Pause demo <Pause size={12} /></>}
            </button>
          </div>

          <form className="ac-login-card" onSubmit={handleSubmit}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
              <BrandShield size={24} />
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7d8594' }}>
                YOUR APP, POWERED BY ADAM CORP
              </span>
            </div>

            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#1c222d',
                border: '1px solid #2e3748',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#8badff',
                fontSize: 16,
                marginBottom: 16
              }}
            >
              {flow.icon}
            </div>

            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600, margin: '0 0 6px', letterSpacing: '-0.02em' }}>
              {flow.title}
            </h3>
            <p style={{ margin: '0 0 22px', color: '#8e95a3', fontSize: 12.5 }}>{flow.subtitle}</p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {flow.fields.map((f) => {
                const key = `${flow.id}-${f.label}`;
                return (
                  <label key={key} style={{ display: 'block' }}>
                    <span style={{ display: 'block', fontSize: 11.5, color: '#aeb5c2', marginBottom: 6 }}>
                      {f.label}
                    </span>
                    <input
                      type={f.type}
                      className="ac-demo-input"
                      placeholder={f.placeholder}
                      value={values[key] ?? (paused ? '' : f.demoVal)}
                      onChange={(e) => {
                        setPaused(true);
                        setValues((prev) => ({ ...prev, [key]: e.target.value }));
                      }}
                    />
                  </label>
                );
              })}
            </div>

            <button type="submit" className="ac-btn" style={{ width: '100%', justifyContent: 'space-between', marginTop: 22 }}>
              <span>{flow.cta}</span>
              <ArrowUpRight size={15} />
            </button>

            <div className="mono" style={{ textAlign: 'center', fontSize: 10, color: statusMsg.includes('200 OK') ? '#a6d7bb' : '#717887', marginTop: 12 }}>
              {statusMsg}
            </div>

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #232730', textAlign: 'center', fontSize: 11, color: '#78808f' }}>
              ◇ Authentication on your terms
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
