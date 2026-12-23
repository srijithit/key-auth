import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';
import { BrandLogo } from '../BrandMark';
import { apiFetch } from '../../lib/api';

const FALLBACK_POSTS = [
  {
    slug: 'getting-started-with-adam-corp-key-auth',
    category: 'TUTORIAL',
    read_time: '8 MIN READ',
    title: 'Getting Started with ADAM CORP KEY AUTH: A Complete Guide',
    excerpt: 'Learn how to integrate ADAM CORP KEY AUTH into your application in just a few minutes.'
  },
  {
    slug: 'ai-generated-authentication-security-risk',
    category: 'BUSINESS',
    read_time: '8 MIN READ',
    title: 'Why AI-Generated Authentication Systems Are A Security Risk',
    excerpt: 'A closer look at the security risks of relying on ad-hoc authentication code.'
  },
  {
    slug: 'discord-telegram-bot-integration',
    category: 'TUTORIAL',
    read_time: '2 MIN READ',
    title: 'How to integrate Discord and Telegram Bots',
    excerpt: 'Connect outbound webhooks and Seller API commands to keep your team informed.'
  }
];

const VOICES = [
  {
    index: '01',
    tag: 'PRODUCT & SUPPORT',
    quote: 'Switched all our desktop tools to ADAM CORP KEY AUTH — key generation, HWID lock, and live revocation just work.',
    author: 'nexis',
    role: 'ADAM CORP User'
  },
  {
    index: '02',
    tag: 'STRONG SUPPORT',
    quote: 'The signed REST API and built-in sandbox cut our licensing integration time from a week to an afternoon.',
    author: 'JohnDoe',
    role: 'ADAM CORP User'
  },
  {
    index: '03',
    tag: 'BEST FOR KEYS',
    quote: 'Cleanest dashboard for managing masked license batches, resellers, and webhook alerts.',
    author: 'Tai',
    role: 'ADAM CORP User'
  }
];

const MARQUEE_QUOTES = [
  { text: 'Super fast API and clean dashboard for managing active desktop sessions.', author: 'Mian' },
  { text: 'Masked license generation and atomic redemption saved us from double-use bugs.', author: 'nexis' },
  { text: 'Webhook delivery logs make Discord ops alerts trivial to debug.', author: 'JohnDoe' },
  { text: 'Best platform for making keys & auth for your software products.', author: 'Tai' },
  { text: 'Great developer ergonomics and transparent, fair pricing.', author: 'Leonard' },
  { text: 'Built-in reseller roles and Seller API fit our checkout workflow seamlessly.', author: 'Yazz' }
];

const FAQS = [
  {
    q: 'What is ADAM CORP KEY AUTH?',
    a: 'ADAM CORP KEY AUTH is a full-stack authentication and software licensing platform. It lets you manage users, licenses, active sessions, variables, files, webhooks, and access rules through a REST API and developer dashboard.'
  },
  {
    q: 'Can I use my own login interface?',
    a: 'Yes. Your desktop, CLI, or web app calls /api/1.3/ directly using your own UI. Every response includes an HMAC-SHA256 signature header.'
  },
  {
    q: 'Does it support license-only authentication?',
    a: 'Yes. Call type=license to activate an unused key atomically and bind the device HWID, or pair keys with username/password registration.'
  },
  {
    q: 'Where do I start integrating?',
    a: 'Create a free account (or try the seeded demo workspace), open the Applications tab to copy your name, ownerid, and version, and test live calls in the API Sandbox or Documentation.'
  },
  {
    q: 'Can I manage access after a user signs in?',
    a: 'Yes. Inspect active connections under Sessions, revoke individual sessions or terminate all at once, reset HWIDs, and push IP/HWID blacklist rules in real time.'
  }
];

export function VoicesPricingFaq() {
  const [posts, setPosts] = useState(FALLBACK_POSTS);
  const [voiceIdx, setVoiceIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [billing, setBilling] = useState('yearly');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    apiFetch('/api/public/blog')
      .then((res) => {
        if (res?.posts?.length) setPosts(res.posts.slice(0, 3));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (carouselPaused) return undefined;
    const step = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          setVoiceIdx((v) => (v + 1) % VOICES.length);
          return 0;
        }
        return p + 1.5;
      });
    }, 105);
    return () => clearInterval(step);
  }, [carouselPaused]);

  const currentVoice = VOICES[voiceIdx];
  const jumpVoice = (idx) => {
    setVoiceIdx((idx + VOICES.length) % VOICES.length);
    setProgress(0);
  };

  return (
    <>
      {/* 07 BLOG */}
      <section id="blog" className="ac-wrap ac-section">
        <div className="ac-section-head" style={{ alignItems: 'center' }}>
          <div>
            <span className="eyebrow">07 / FROM THE BLOG</span>
            <h2>Stay in the loop.</h2>
          </div>
          <Link to="/blog" className="ac-text-link">
            All articles <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="ac-blog-grid">
          {posts.map((post, idx) => (
            <Link key={post.slug} to={`/blog/${post.slug}`} className="ac-blog-card">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
                  <span className="ac-blog-index">0{idx + 1}</span>
                  <ArrowUpRight size={15} color="#636d7e" />
                </div>
                <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#8badff' }}>
                  {post.category} · {post.read_time}
                </span>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 500, letterSpacing: '-0.02em', lineHeight: 1.3, margin: '12px 0 10px', color: '#fff' }}>
                  {post.title}
                </h3>
                <p style={{ margin: 0, color: '#8d94a3', fontSize: 13 }}>{post.excerpt}</p>
              </div>
              <span className="ac-text-link" style={{ fontSize: 12.5, marginTop: 22 }}>
                Read article <ArrowUpRight size={13} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section id="testimonials" className="ac-wrap ac-section">
        <div className="ac-section-head">
          <div>
            <span className="eyebrow">CUSTOMER VOICES / IN THEIR OWN WORDS</span>
            <h2>
              Good software.
              <span>Even better company.</span>
            </h2>
          </div>
          <div>
            <div className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#8badff', marginBottom: 6 }}>
              ● FROM THE ADAM CORP COMMUNITY
            </div>
            <p>Developers, makers, and teams. Here&apos;s what building with ADAM CORP KEY AUTH feels like.</p>
          </div>
        </div>

        <div className="ac-spotlight">
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRight: '1px solid rgba(255,255,255,0.06)', paddingRight: 24 }}>
            <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#8e99aa' }}>
              THE CUSTOMER PERSPECTIVE
            </span>
            <div style={{ fontSize: 64, lineHeight: 1, color: '#155dfc', fontFamily: 'Georgia, serif', margin: '18px 0' }}>
              “
            </div>
            <div className="mono" style={{ fontSize: 11, color: '#aeb9ca' }}>
              <span style={{ fontSize: 24, fontFamily: 'var(--font-display)', color: '#fff', fontWeight: 500 }}>
                {currentVoice.index}
              </span>{' '}
              / 0{VOICES.length} VOICES
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 28 }}>
            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#8badff' }}>
                {currentVoice.tag}
              </span>
              <blockquote style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(22px, 2.6vw, 32px)', fontWeight: 500, letterSpacing: '-0.025em', lineHeight: 1.3, margin: '14px 0 0', color: '#f2f4f8' }}>
                {currentVoice.quote}
              </blockquote>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(21,93,252,0.18)', border: '1px solid rgba(21,93,252,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: '#8badff' }}>
                  {currentVoice.author[0].toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: '#fff' }}>{currentVoice.author}</div>
                  <div style={{ fontSize: 11.5, color: '#8e99aa' }}>{currentVoice.role}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="ac-btn outline-xs" aria-label="Previous testimonial" onClick={() => jumpVoice(voiceIdx - 1)}>
                  <ArrowLeft size={14} />
                </button>
                <button type="button" className="ac-btn outline-xs" aria-label="Pause or play testimonials" onClick={() => setCarouselPaused((p) => !p)}>
                  {carouselPaused ? <Play size={14} /> : <Pause size={14} />}
                </button>
                <button type="button" className="ac-btn outline-xs" aria-label="Next testimonial" onClick={() => jumpVoice(voiceIdx + 1)}>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="ac-progress-line" style={{ width: `${progress}%` }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18 }}>
          {VOICES.map((v, i) => (
            <button
              key={v.index}
              type="button"
              aria-label={`Show voice ${v.index}`}
              onClick={() => jumpVoice(i)}
              style={{
                width: voiceIdx === i ? 24 : 7,
                height: 6,
                borderRadius: 99,
                border: 'none',
                background: voiceIdx === i ? '#155dfc' : '#2f384a',
                cursor: 'pointer',
                transition: 'all 0.25s ease'
              }}
            />
          ))}
        </div>

        <div className="ac-marquee-wrap">
          <div className={`ac-marquee-track ${carouselPaused ? 'paused' : ''}`}>
            {[...MARQUEE_QUOTES, ...MARQUEE_QUOTES].map((q, idx) => (
              <div key={`${q.author}-${idx}`} className="ac-marquee-card">
                <div style={{ color: '#466198', fontSize: 18, lineHeight: 1, marginBottom: 8 }}>“</div>
                <div style={{ fontSize: 13, color: '#d7dce5', lineHeight: 1.55, marginBottom: 14 }}>{q.text}</div>
                <div className="mono" style={{ fontSize: 10.5, color: '#7e889b' }}>
                  {q.author} · ADAM CORP User
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 08 PRICING */}
      <section id="pricing" className="ac-wrap ac-section" style={{ textAlign: 'center' }}>
        <span className="eyebrow">08 / SIMPLE PLANS</span>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(34px, 3.8vw, 46px)', fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.15, margin: '14px 0 12px' }}>
          A clear plan for your next build.
        </h2>
        <p style={{ color: '#92959d', margin: 0 }}>
          From your first integration to managing software sales. Choose your starting point.
        </p>

        <div className="ac-billing-toggle" role="group" aria-label="Billing cycle">
          <button type="button" className={billing === 'monthly' ? 'active' : ''} onClick={() => setBilling('monthly')}>
            Monthly
          </button>
          <button type="button" className={billing === 'yearly' ? 'active' : ''} onClick={() => setBilling('yearly')}>
            Yearly
            <span className="mono" style={{ fontSize: 9, background: 'rgba(21,93,252,0.28)', color: '#a8c3ff', padding: '2px 6px', borderRadius: 4 }}>
              Better value
            </span>
          </button>
        </div>

        <div className="ac-pricing-grid" style={{ textAlign: 'left' }}>
          <div className="ac-plan-col">
            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7d8594' }}>EXPLORE</span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 500, margin: '8px 0 8px' }}>Tester</h3>
              <p style={{ color: '#8f96a3', fontSize: 13, minHeight: 42 }}>Evaluate the platform and test your integration.</p>
              <div className="ac-plan-price" style={{ marginTop: 22 }}>Free</div>
              <div style={{ fontSize: 11.5, color: '#7d8594', marginTop: 8 }}>No payment required to explore</div>
              <Link to="/app/register" className="ac-btn ghost" style={{ width: '100%', marginTop: 24 }}>
                Start exploring <ArrowUpRight size={14} />
              </Link>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#707887', margin: '28px 0 14px' }}>
                START WITH THE ESSENTIALS
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: '#c4cad5' }}>
                <li>10 Users</li>
                <li>All Auth Methods</li>
                <li>Token System</li>
                <li>Hash Checks</li>
                <li>Client Two Factor Authentication</li>
                <li>Custom Domains</li>
              </ul>
            </div>
          </div>

          <div className="ac-plan-col featured">
            <div>
              <span className="ac-badge blue" style={{ marginBottom: 14 }}>◈ THE BUILDING BLOCK</span>
              <div><span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#8badff' }}>BUILD</span></div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 500, margin: '8px 0 8px' }}>Developer</h3>
              <p style={{ color: '#9aa4b6', fontSize: 13, minHeight: 42 }}>Authentication and licensing for your application.</p>
              <div className="ac-plan-price" style={{ marginTop: 22 }}>
                {billing === 'yearly' ? '$14.99' : '$2.99'}
                <span style={{ fontSize: 14, color: '#8f99ab', fontWeight: 400, letterSpacing: 0 }}>
                  {' '}/ {billing === 'yearly' ? 'year' : 'month'}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: '#8fa0bd', marginTop: 8 }}>
                {billing === 'yearly' ? 'Billed yearly' : 'Billed monthly'}
              </div>
              <Link to="/app/register" className="ac-btn blue" style={{ width: '100%', marginTop: 24 }}>
                Choose Developer <ArrowUpRight size={14} />
              </Link>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#8badff', margin: '28px 0 14px' }}>
                BUILT FOR YOUR APPLICATION
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: '#e4eaf5' }}>
                <li>Everything in Tester +</li>
                <li>10,000 Users</li>
                <li>Team Management</li>
                <li>Customer Panel</li>
                <li>Function Management</li>
              </ul>
            </div>
          </div>

          <div className="ac-plan-col">
            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7d8594' }}>GROW</span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 500, margin: '8px 0 8px' }}>Seller</h3>
              <p style={{ color: '#8f96a3', fontSize: 13, minHeight: 42 }}>Connect application access with your sales workflow.</p>
              <div className="ac-plan-price" style={{ marginTop: 22 }}>
                {billing === 'yearly' ? '$24.99' : '$4.99'}
                <span style={{ fontSize: 14, color: '#8f99ab', fontWeight: 400, letterSpacing: 0 }}>
                  {' '}/ {billing === 'yearly' ? 'year' : 'month'}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: '#7d8594', marginTop: 8 }}>
                {billing === 'yearly' ? 'Billed yearly' : 'Billed monthly'}
              </div>
              <Link to="/app/register" className="ac-btn ghost" style={{ width: '100%', marginTop: 24 }}>
                Choose Seller <ArrowUpRight size={14} />
              </Link>
              <div className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#707887', margin: '28px 0 14px' }}>
                EXTEND YOUR WORKFLOW
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: '#c4cad5' }}>
                <li>Everything in Developer +</li>
                <li>Chatrooms</li>
                <li>Discord Bot Access</li>
                <li>Telegram Bot Access</li>
                <li>Seller API Access</li>
              </ul>
            </div>
          </div>
        </div>

        <p style={{ fontSize: 12, color: '#7d8594', marginTop: 22 }}>
          No credit card required for free plan.{' '}
          <Link to="/app/settings" style={{ color: '#8badff', textDecoration: 'underline' }}>
            Manage plan in dashboard
          </Link>
        </p>
      </section>

      {/* 09 FAQ */}
      <section id="faq" className="ac-wrap ac-section">
        <div className="ac-faq-grid">
          <div>
            <span className="eyebrow">09 / GOOD QUESTIONS</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(32px, 3.5vw, 42px)', fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.15, margin: '14px 0 22px' }}>
              A few things worth knowing.
            </h2>
            <Link to="/docs" className="ac-text-link">
              Go deeper in the docs <ArrowUpRight size={14} />
            </Link>
          </div>

          <div style={{ borderTop: '1px solid #23272e' }}>
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="ac-faq-item">
                  <button
                    type="button"
                    className="ac-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span className={`ac-faq-plus ${isOpen ? 'open' : ''}`}>+</span>
                  </button>
                  {isOpen && (
                    <div style={{ paddingBottom: 22, color: '#92959d', fontSize: 14, lineHeight: 1.65 }}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="ac-final-cta">
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 680, margin: '0 auto' }}>
          <span className="eyebrow">
            <span className="dot-green" /> YOUR NEXT BUILD STARTS HERE
          </span>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(36px, 4.4vw, 52px)', fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1.12, margin: '18px 0 32px' }}>
            Make something great.
            <span style={{ display: 'block', color: '#8f96a3' }}>We&apos;ll handle the access.</span>
          </h2>
          <Link to="/app/register" className="ac-btn">
            Get started with ADAM CORP <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="ac-watermark" aria-hidden="true">ADAM CORP</div>
      </section>

      {/* FOOTER */}
      <SiteFooter />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="ac-footer">
      <div className="ac-wrap">
        <div className="ac-footer-top">
          <div>
            <Link to="/"><BrandLogo /></Link>
            <p style={{ color: '#8f939c', fontSize: 13, maxWidth: 280, margin: '18px 0 14px', lineHeight: 1.6 }}>
              Authentication. Licensing. Control. The access layer for your next build.
            </p>
            <span className="mono" style={{ fontSize: 10.5, color: '#6b707a' }}>
              Built around your application.
            </span>
          </div>

          <div className="ac-footer-cols">
            <div>
              <h4>Platform</h4>
              <ul>
                <li><a href="/#authentication">Authentication</a></li>
                <li><a href="/#features">Application features</a></li>
                <li><a href="/#policies">Access controls</a></li>
              </ul>
            </div>
            <div>
              <h4>Developers</h4>
              <ul>
                <li><Link to="/docs">Documentation ↗</Link></li>
                <li><a href="/#developers">API &amp; integration</a></li>
                <li><Link to="/blog">Developer blog ↗</Link></li>
                <li><Link to="/app/sandbox">API Sandbox ↗</Link></li>
              </ul>
            </div>
            <div>
              <h4>Explore</h4>
              <ul>
                <li><a href="/#mobile">Mobile apps</a></li>
                <li><a href="/#testimonials">Customer voices</a></li>
                <li><a href="/#pricing">Plans &amp; pricing</a></li>
                <li><Link to="/app/login">Demo Account ↗</Link></li>
              </ul>
            </div>
            <div>
              <h4>Your account</h4>
              <ul>
                <li><Link to="/app/login">Sign in ↗</Link></li>
                <li><Link to="/app/register">Get started ↗</Link></li>
                <li><Link to="/terms">Terms &amp; Conditions ↗</Link></li>
                <li><Link to="/privacy">Privacy Policy ↗</Link></li>
                <li><Link to="/gdpr">GDPR ↗</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 26, fontSize: 12, color: '#787c85', flexWrap: 'wrap', gap: 12 }}>
          <span>© 2026 ADAM CORP KEY AUTH. All rights reserved.</span>
          <a href="#top" className="ac-text-link" style={{ fontSize: 12, color: '#9ca0aa' }}>
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
