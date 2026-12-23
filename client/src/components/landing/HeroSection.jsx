import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import { BrandLogo, BrandShield } from '../BrandMark';

const FLOW_STEPS = [
  { id: '01', label: 'Identity authenticated' },
  { id: '02', label: 'License validated' },
  { id: '03', label: 'Session established' }
];

const LANGUAGES = ['C#', 'C++', 'Python', 'JavaScript', 'Java', 'PHP'];

export function SiteHeader({ onOpenApp }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="ac-header">
      <div className="ac-header-inner">
        <Link to="/" aria-label="ADAM CORP KEY AUTH home" onClick={() => setMenuOpen(false)}>
          <BrandLogo />
        </Link>

        <nav className={`ac-nav ${menuOpen ? 'open' : ''}`} aria-label="Primary navigation">
          <a href="/#platform" onClick={() => setMenuOpen(false)}>Platform</a>
          <a href="/#authentication" onClick={() => setMenuOpen(false)}>Authentication</a>
          <a href="/#developers" onClick={() => setMenuOpen(false)}>Developers</a>
          <a href="/#mobile" onClick={() => setMenuOpen(false)}>Mobile</a>
          <Link to="/blog" onClick={() => setMenuOpen(false)}>Blog</Link>
          <a href="/#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>
          <Link to="/docs" onClick={() => setMenuOpen(false)}>
            Documentation <ArrowUpRight size={13} />
          </Link>
        </nav>

        <div className="ac-nav-actions">
          <Link to="/app/login" className="ac-text-link" style={{ fontSize: 13, color: '#c4c8d1' }}>
            Sign in
          </Link>
          <Link to={onOpenApp || '/app/register'} className="ac-btn small">
            Get started <ArrowUpRight size={14} />
          </Link>
          <button
            type="button"
            className="ac-mobile-toggle"
            aria-label="Toggle menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function HeroSection() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % FLOW_STEPS.length);
    }, 2100);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <section className="ac-wrap ac-hero">
        <div>
          <span className="eyebrow">
            <span className="dot-green pulse" />
            THE ACCESS LAYER FOR YOUR SOFTWARE
          </span>

          <h1>
            You build it.
            <br />
            We keep access
            <span>under control.</span>
          </h1>

          <p className="lead">
            Authentication, licensing, and user management by ADAM CORP KEY AUTH. One platform
            between your software and everyone who uses it.
          </p>

          <div className="ac-hero-actions">
            <Link to="/app/register" className="ac-btn">
              Start building <ArrowUpRight size={15} />
            </Link>
            <a href="#platform" className="ac-text-link" style={{ color: '#c9ced8' }}>
              Explore the platform <ArrowDown size={14} />
            </a>
          </div>

          <div className="ac-hero-notes">
            <span>→ Developer-first</span>
            <span>→ Your app. Your rules.</span>
          </div>
        </div>

        <div className="ac-hero-art">
          <div className="ac-orbital outer" aria-hidden="true" />
          <div className="ac-orbital" aria-hidden="true" />

          <div className="ac-float-node client">
            <div>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#8e99aa' }}>
                YOUR APPLICATION
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: '#fff', marginTop: 2 }}>
                adamguard.exe
              </div>
            </div>
            <span className="dot-green pulse" />
          </div>

          <div className="ac-auth-core">
            <div className="ac-core-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BrandShield size={24} />
                <span className="mono" style={{ fontSize: 10.5, letterSpacing: '1.6px', color: '#e5e9f0' }}>
                  ADAM CORP
                </span>
              </div>
              <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 9.5, letterSpacing: '1.3px', color: '#a6d7bb' }}>
                <span className="dot-green pulse" /> LIVE
              </span>
            </div>

            <div style={{ marginTop: 20 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1.12, color: '#9ba2b0' }}>
                Every request.
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1.12, color: '#fff' }}>
                Verified.
              </div>
            </div>

            <div className="ac-core-steps">
              {FLOW_STEPS.map((s, idx) => (
                <div key={s.id} className={`ac-core-step ${idx === activeStep ? 'active' : ''}`}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="mono" style={{ fontSize: 10.5, color: idx === activeStep ? '#8badff' : '#6c7483' }}>
                      {s.id}
                    </span>
                    <span>{s.label}</span>
                  </span>
                  <ArrowRight size={13} color={idx === activeStep ? '#8badff' : '#5e6675'} />
                </div>
              ))}
            </div>

            <div className="ac-core-footer">
              <span style={{ color: '#a8b2c2' }}>access.granted</span>
              <span style={{ color: '#a6d7bb', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                200 OK <ArrowUpRight size={12} />
              </span>
            </div>
          </div>

          <div className="ac-float-node session">
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 7,
                background: '#18251f',
                border: '1px solid #2c4034',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#a6d7bb'
              }}
            >
              <ArrowRight size={14} />
            </div>
            <div>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#8e99aa' }}>
                SESSION ACTIVE
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: '#fff', marginTop: 2 }}>
                Ready to run.
              </div>
            </div>
            <span className="dot-green" />
          </div>

          <div className="ac-art-caption">
            <span>ILLUSTRATIVE REQUEST FLOW</span>
            <span>API / 1.3</span>
          </div>
        </div>
      </section>

      <div className="ac-wrap">
        <div className="ac-lang-band">
          <span className="mono" style={{ fontSize: 10, letterSpacing: '1.5px', color: '#7d8594' }}>
            EVERY LANGUAGE. ONE REST API.
          </span>
          <div className="ac-lang-list">
            {LANGUAGES.map((lang, idx) => (
              <React.Fragment key={lang}>
                <span>{lang}</span>
                {idx < LANGUAGES.length - 1 && <span className="star">✳</span>}
              </React.Fragment>
            ))}
          </div>
          <Link to="/docs" className="ac-text-link" style={{ fontSize: 12, color: '#9ca3af' }}>
            If it can make an HTTP request, it can use ADAM CORP. <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      <section id="platform" className="ac-wrap ac-section">
        <div className="ac-section-head">
          <div>
            <span className="eyebrow">01 / THE PLATFORM</span>
            <h2>
              The control room
              <span>for your application.</span>
            </h2>
          </div>
          <p>
            Keep users, licenses, and live sessions in one place. Less infrastructure to maintain.
            More room to build.
          </p>
        </div>

        <div className="ac-access-map">
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <span className="mono" style={{ fontSize: 10, letterSpacing: '1.5px', color: '#8e99aa' }}>
              ONE CONNECTED SYSTEM
            </span>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1.18, margin: '14px 0 16px' }}>
              Everything access depends on.
            </h3>
            <p style={{ color: '#92959d', maxWidth: 280, margin: 0 }}>
              Connect the identity, entitlement, and session behind every user.
            </p>
          </div>

          <div className="ac-access-items">
            <div className="ac-access-item">
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#7d8797' }}>
                01 / IDENTITY
              </span>
              <h4 style={{ fontSize: 20, fontWeight: 600, margin: '6px 0 8px', color: '#fff' }}>Users</h4>
              <p style={{ margin: 0, color: '#92959d', maxWidth: 430 }}>
                Give each user an identity. Choose the sign-in flow that fits your application.
              </p>
            </div>
            <div className="ac-access-item">
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#7d8797' }}>
                02 / ENTITLEMENT
              </span>
              <h4 style={{ fontSize: 20, fontWeight: 600, margin: '6px 0 8px', color: '#fff' }}>
                Licenses &amp; subscriptions
              </h4>
              <p style={{ margin: 0, color: '#92959d', maxWidth: 430 }}>
                Decide what a user can access and how long their subscription lasts.
              </p>
            </div>
            <div className="ac-access-item">
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#7d8797' }}>
                03 / CONNECTION
              </span>
              <h4 style={{ fontSize: 20, fontWeight: 600, margin: '6px 0 8px', color: '#fff' }}>Sessions</h4>
              <p style={{ margin: 0, color: '#92959d', maxWidth: 430 }}>
                Manage access after sign-in and end a session immediately when you need to.
              </p>
            </div>
          </div>
        </div>

        <div className="ac-cap-row">
          <div>
            <div className="mono" style={{ color: '#8badff', fontSize: 18, marginBottom: 14 }}>↳</div>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: '#fff', marginBottom: 6 }}>Know who&apos;s connected.</div>
            <div style={{ color: '#8b909b', fontSize: 13 }}>Inspect sessions and revoke access when you need to.</div>
          </div>
          <div>
            <div className="mono" style={{ color: '#8badff', fontSize: 18, marginBottom: 14 }}>⌑</div>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: '#fff', marginBottom: 6 }}>Make licensing yours.</div>
            <div style={{ color: '#8b909b', fontSize: 13 }}>Create masked keys and manage subscriptions from your dashboard.</div>
          </div>
          <div>
            <div className="mono" style={{ color: '#8badff', fontSize: 18, marginBottom: 14 }}>≡</div>
            <div style={{ fontWeight: 600, fontSize: 14.5, color: '#fff', marginBottom: 6 }}>Keep the full picture.</div>
            <div style={{ color: '#8b909b', fontSize: 13 }}>Application logs put activity, bans, and API errors in context.</div>
          </div>
        </div>
      </section>
    </>
  );
}
