import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const GROUPS = [
  {
    id: '01',
    name: 'Access & identity',
    count: '03 CAPABILITIES',
    heading: 'Who gets in. What they can use.',
    sub: 'Pair accounts with tokens, manage subscriptions, and stay in control of active sessions.',
    cards: [
      {
        tag: '01 / TOKENS & ACCOUNTS',
        title: 'The account. The token. The right access.',
        desc: 'Require a token alongside a user account to access your program. Keep identity and token-based access working together.',
        tall: true,
        visual: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '12px 14px' }}>
              <div className="mono" style={{ fontSize: 8.5, letterSpacing: '1.3px', color: '#778193' }}>USER ACCOUNT</div>
              <div className="mono" style={{ fontSize: 12.5, color: '#eef2f7', marginTop: 4 }}>alex.dev</div>
            </div>
            <div style={{ textAlign: 'center', color: '#5c6678', fontSize: 13 }}>+</div>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '12px 14px' }}>
              <div className="mono" style={{ fontSize: 8.5, letterSpacing: '1.3px', color: '#778193' }}>ACCESS TOKEN</div>
              <div className="mono" style={{ fontSize: 12.5, color: '#8badff', marginTop: 4 }}>•••• — •••• — 8F2A</div>
            </div>
            <div className="ac-badge blue" style={{ justifyContent: 'center', padding: '8px 12px', borderRadius: 7 }}>
              → Program access granted
            </div>
          </div>
        )
      },
      {
        tag: '02 / USER SUBSCRIPTIONS',
        title: 'Give access a timeline.',
        desc: 'Manage subscriptions for individual users and control which parts of your program they can access, and for how long.',
        visual: (
          <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#fff' }}>Professional</span>
              <span className="ac-badge green">Active</span>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: '#1e2430', overflow: 'hidden' }}>
              <div style={{ width: '74%', height: '100%', background: 'linear-gradient(90deg,#155dfc,#8badff)' }} />
            </div>
            <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, color: '#6b7485', marginTop: 8 }}>
              <span>SUBSCRIPTION ACCESS</span>
              <span>MANAGED BY YOU</span>
            </div>
          </div>
        )
      },
      {
        tag: '03 / SESSION MANAGEMENT',
        title: 'Stay in control after login.',
        desc: 'Monitor active connections and revoke sessions when access needs to end.',
        visual: (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '12px 14px' }}>
            <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: '#d7dce5' }}>
              <span className="dot-green pulse" /> session.active
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: '#8badff' }}>Connected</span>
          </div>
        )
      }
    ]
  },
  {
    id: '02',
    name: 'Application toolkit',
    count: '03 CAPABILITIES',
    heading: 'Give your program more to work with.',
    sub: 'Store values, connect external services, and deliver files through one platform.',
    cards: [
      {
        tag: '04 / GLOBAL & USER VARIABLES',
        title: 'Your data. The right scope.',
        desc: 'Share application-wide values with global variables, or keep values specific to an individual user.',
        tall: true,
        visual: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: 14 }}>
              <span className="ac-badge blue">GLOBAL</span>
              <div className="mono" style={{ fontSize: 12, color: '#e5e9f0', marginTop: 8 }}>app.message</div>
              <div className="mono" style={{ fontSize: 10.5, color: '#788296', marginTop: 3 }}>&quot;All systems nominal&quot;</div>
            </div>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: 14 }}>
              <span className="ac-badge muted">USER</span>
              <div className="mono" style={{ fontSize: 12, color: '#e5e9f0', marginTop: 8 }}>user.preference</div>
              <div className="mono" style={{ fontSize: 10.5, color: '#788296', marginTop: 3 }}>&quot;dark-compact&quot;</div>
            </div>
          </div>
        )
      },
      {
        tag: '05 / WEBHOOKS',
        title: 'Connect your workflow.',
        desc: 'Connect your application to external services through HMAC-signed webhooks and real-time delivery logs.',
        visual: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11.5, fontFamily: 'var(--font-mono)' }}>
            <span style={{ color: '#dbe1ec' }}>your.app</span>
            <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg,#155dfc,#8badff,#2a3140)' }} />
            <span style={{ color: '#8badff' }}>webhook</span>
          </div>
        )
      },
      {
        tag: '06 / FILE DOWNLOADS',
        title: 'Deliver what users need.',
        desc: 'Upload and serve authenticated files directly through the API or download URLs.',
        visual: (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '12px 14px' }}>
            <span className="mono" style={{ fontSize: 11.5, color: '#d7dce5' }}>application-files</span>
            <span className="mono" style={{ fontSize: 9.5, color: '#a6d7bb' }}>READY TO DOWNLOAD</span>
          </div>
        )
      }
    ]
  },
  {
    id: '03',
    name: 'Rules & communication',
    count: '03 CAPABILITIES',
    heading: 'Keep your application connected.',
    sub: 'Bring conversations, access rules, and application events into your workflow.',
    cards: [
      {
        tag: '09 / EVENT LOGGING',
        title: 'Activity, where you follow it.',
        desc: 'Log application events to your dashboard and Discord so your team can keep track of what matters.',
        tall: true,
        visual: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="mono" style={{ fontSize: 11, color: '#d4dbe7' }}>Application event</span>
              <span className="ac-badge blue">→ Dashboard</span>
            </div>
            <div style={{ background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="mono" style={{ fontSize: 11, color: '#d4dbe7' }}>Security alert</span>
              <span className="ac-badge green">→ Discord</span>
            </div>
          </div>
        )
      },
      {
        tag: '07 / CHATROOMS',
        title: 'Keep the conversation in-app.',
        desc: 'Use chatrooms to let users exchange messages directly from your program.',
        visual: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ alignSelf: 'flex-start', background: '#19202d', border: '1px solid #2c374c', borderRadius: 8, padding: '6px 12px', fontSize: 12 }}>
              Anyone online?
            </div>
            <div style={{ alignSelf: 'flex-end', background: 'rgba(21,93,252,0.18)', border: '1px solid rgba(21,93,252,0.45)', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: '#dce6ff' }}>
              Right here.
            </div>
          </div>
        )
      },
      {
        tag: '08 / BLACKLISTS & WHITELISTS',
        title: 'Set the conditions.',
        desc: 'Blacklist an IP, ASN, country code, or HWID. Whitelist trusted IPs to bypass restrictions.',
        visual: (
          <div style={{ display: 'flex', gap: 10 }}>
            <span className="ac-badge green">Whitelist · Allow</span>
            <span className="ac-badge red">Blacklist · Deny</span>
          </div>
        )
      }
    ]
  },
  {
    id: '04',
    name: 'Web & team',
    count: '02 CAPABILITIES',
    heading: 'Control beyond the client.',
    sub: 'Connect your program to the web panel and bring Managers and Resellers into your workflow.',
    cards: [
      {
        tag: '10 / WEB PANEL & LOADER',
        title: 'A web panel. A program in your control.',
        desc: 'Let users and admins control access from the browser. Connect actions in the dashboard with the program running on their device.',
        visual: (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '16px 18px' }}>
            <span className="mono" style={{ fontSize: 10.5, color: '#e5e9f0' }}>WEB PANEL</span>
            <span style={{ display: 'flex', gap: 6 }}>
              <span className="dot-blue" />
              <span className="dot-blue" style={{ opacity: 0.6 }} />
              <span className="dot-blue" style={{ opacity: 0.3 }} />
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: '#8badff' }}>YOUR PROGRAM</span>
          </div>
        )
      },
      {
        tag: '11 / TEAM MANAGEMENT',
        title: 'Bring the right people in.',
        desc: 'Manage your team with roles for Managers and Resellers. Organize key quotas for the people helping you run and sell your software.',
        visual: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '10px 14px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
                <span className="ac-badge blue">M</span> Manager
              </span>
              <span className="mono" style={{ fontSize: 9.5, color: '#8badff' }}>MANAGE</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0c0f15', border: '1px solid #252b36', borderRadius: 8, padding: '10px 14px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
                <span className="ac-badge green">R</span> Reseller
              </span>
              <span className="mono" style={{ fontSize: 9.5, color: '#a6d7bb' }}>SELL</span>
            </div>
          </div>
        )
      }
    ]
  }
];

export function FeatureExplorer() {
  const [activeIdx, setActiveIdx] = useState(0);
  const group = GROUPS[activeIdx];

  return (
    <section id="features" className="ac-wrap ac-section">
      <div className="ac-section-head">
        <div>
          <span className="eyebrow">03 / APPLICATION FEATURES</span>
          <h2>
            The building blocks.
            <span>One connected platform.</span>
          </h2>
        </div>
        <p>
          Explore the tools behind your application. From controlling access to connecting your
          team, every part has a place.
        </p>
      </div>

      <div className="ac-explorer">
        <aside className="ac-explorer-rail">
          <div>
            <div className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7d8594', padding: '0 8px 14px' }}>
              EXPLORE THE PLATFORM
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {GROUPS.map((g, i) => (
                <button
                  key={g.id}
                  type="button"
                  className={`ac-rail-btn ${activeIdx === i ? 'active' : ''}`}
                  onClick={() => setActiveIdx(i)}
                >
                  <div style={{ display: 'flex', gap: 10 }}>
                    <span className="mono" style={{ fontSize: 10, color: activeIdx === i ? '#8badff' : '#5e6573', paddingTop: 2 }}>
                      {g.id}
                    </span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{g.name}</div>
                      <div className="mono" style={{ fontSize: 9, letterSpacing: '1px', color: '#6f7787', marginTop: 3 }}>
                        {g.count}
                      </div>
                    </div>
                  </div>
                  {activeIdx === i && <ArrowUpRight size={14} color="#8badff" />}
                </button>
              ))}
            </div>
          </div>

          <div style={{ padding: '20px 8px 4px', borderTop: '1px solid #1d212b', marginTop: 24 }}>
            <div style={{ fontSize: 11.5, color: '#7d8594', marginBottom: 10 }}>
              11 capabilities. Built to work together.
            </div>
            <Link to="/docs" className="ac-text-link" style={{ fontSize: 12, color: '#8badff' }}>
              Open documentation <ArrowUpRight size={13} />
            </Link>
          </div>
        </aside>

        <div className="ac-explorer-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div>
              <span className="mono" style={{ fontSize: 9.5, letterSpacing: '1.5px', color: '#7d8799' }}>
                {group.id} / {group.name.toUpperCase()}
              </span>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, letterSpacing: '-0.03em', margin: '10px 0 8px' }}>
                {group.heading}
              </h3>
              <p style={{ margin: 0, color: '#8e95a3', fontSize: 13.5, maxWidth: 500 }}>{group.sub}</p>
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 300, color: '#394252', whiteSpace: 'nowrap' }}>
              {group.id} <span style={{ fontSize: 12, color: '#586173' }}>/ 04</span>
            </span>
          </div>

          <div className="ac-bento" style={group.cards.length === 2 ? { gridTemplateColumns: '1fr 1fr' } : undefined}>
            {group.cards.map((card) => (
              <div key={card.tag} className={`ac-bento-card ${card.tall ? 'tall' : ''}`}>
                <div>
                  <span className="mono" style={{ fontSize: 9, letterSpacing: '1.4px', color: '#6e788a' }}>
                    {card.tag}
                  </span>
                  <h4 style={{ fontFamily: 'var(--font-display)', fontSize: card.tall ? 26 : 19, fontWeight: 500, letterSpacing: '-0.025em', lineHeight: 1.2, margin: '10px 0 10px', color: '#fff' }}>
                    {card.title}
                  </h4>
                  <p style={{ margin: 0, color: '#8e95a3', fontSize: 13 }}>{card.desc}</p>
                </div>
                {card.visual}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, fontSize: 12, color: '#7d8594', flexWrap: 'wrap', gap: 12 }}>
        <span>One platform. Connected capabilities.</span>
        <Link to="/docs" className="ac-text-link" style={{ fontSize: 12 }}>
          Explore the documentation <ArrowUpRight size={13} />
        </Link>
      </div>
    </section>
  );
}
