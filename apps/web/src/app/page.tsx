import Link from "next/link";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import LandingMotion from "@/components/LandingMotion";
import "./landing.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });

const Icon = ({ d, color = "currentColor" }: { d: string; color?: string }) => (
  <svg fill="none" stroke={color} strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

const ROLES = [
  { role: "Chief Technology Officer", dept: "Engineering", color: "#c9e3f5", d: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4", desc: "Architecture reviews, security incident triage, PR approval, and engineering velocity.", wide: true },
  { role: "Chief Marketing Officer", dept: "Marketing", color: "#f0a77f", d: "M11 3.055A9.001 9.001 0 1020.945 13H11V3.055zM20.488 9H15V3.512A9.025 9.025 0 0120.488 9z", desc: "Brand positioning, multi-channel launch coordination, and growth metrics." },
  { role: "Chief Operating Officer", dept: "Operations", color: "#5fd3a0", d: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", desc: "SLA compliance, cross-functional execution cadence, and support ticket sweeps." },
  { role: "Chief Financial Officer", dept: "Finance", color: "#e8c46a", d: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z", desc: "Cash burn monitoring, Stripe MRR auditing, and treasury expense limits." },
  { role: "Chief of Staff", dept: "Executive", color: "#b9a4ff", d: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z", desc: "Founder priority tracking, daily briefings, and commitment reconciliation." },
  { role: "Product Manager", dept: "Product", color: "#8fd8e8", d: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2", desc: "Backlog prioritization, Linear roadmap specs, and customer feature feedback." },
  { role: "DevOps Engineer", dept: "Engineering", color: "#f28b9b", d: "M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10", desc: "Vercel deployments, preview builds, container logs, and health checks." },
  { role: "Customer Success Lead", dept: "Support", color: "#7fe0c4", d: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z", desc: "Inbound ticket resolution, client email correspondence, and issue triage.", wide: true },
];

const STEPS = [
  { actor: "Founder", action: "Initiate quarterly product release and customer migration." },
  { actor: "Product Lead", action: "Synthesizes requirements and opens sprint epics in Linear." },
  { actor: "CTO", action: "Audits repository dependencies, sets CI bounds, and delegates pull requests." },
  { actor: "Software Engineer", action: "Implements bugfixes, validates test proofs in E2B sandbox." },
  { actor: "Chief of Staff", action: "Updates operational ledger and posts briefings to Slack #leadership." },
  { actor: "Governance Guardrail", action: "Founder approval required before production release or treasury transfer.", gate: true },
];

const INTEGRATIONS = ["GitHub", "Slack", "Gmail", "Notion", "Linear", "Google Calendar", "HubSpot", "Stripe", "Intercom", "Vercel", "Sentry", "Discord", "Zendesk", "E2B Sandbox"];

const SECURITY = [
  { title: "Granular Authority Scopes", d: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z", desc: "Configure read, write, and execute permissions individually per employee. Scope boundaries prevent tool cross-talk." },
  { title: "Human Founder Gates", d: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", desc: "High-risk tool invocations pause execution and await explicit founder approval before continuing." },
  { title: "Cryptographic Audit Logs", d: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01", desc: "Every tool invocation and decision is signed and indexed with actor ID, timestamp, and verification hash." },
  { title: "Company Isolation", d: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m3 0v-4a1 1 0 011-1h2a1 1 0 011 1v4m-4 0h4", desc: "Multi-tenant architecture enforces strict data isolation across company workspaces and memory databases." },
  { title: "AES-256 Token Encryption", d: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z", desc: "OAuth tokens are encrypted at rest with hardware-backed encryption keys and never exposed in frontend code." },
  { title: "Zero Placeholders", d: "M13 10V3L4 14h7v7l9-11h-7z", desc: "Live APIs, real Solana testnet settlement, real background schedulers, and verified event triggers." },
];

const FAQ = [
  { q: "How do AI employees access our internal tools?", a: "AI employees connect through standard OAuth 2.0. Each employee is assigned only the specific permission scopes required for their role, and tokens are encrypted with AES-256-GCM." },
  { q: "Can an employee act without permission?", a: "No. High-risk operations such as code deployments, financial transactions, or external emails are automatically trapped in human approval queues." },
  { q: "How does onboarding work?", a: "Onboarding sets up your workspace as an active company: you specify your domain, link your GitHub repository, connect operational services, and deploy an executive team." },
  { q: "What LLM backends are supported?", a: "Clone utilizes high-performance models including Anthropic Claude, OpenAI GPT-4o, and Mistral with structured tool-calling pipelines." },
];

const STATEMENT =
  "Most AI tools wait for a prompt. Clone gives you a team that already knows its role, remembers yesterday, respects its limits, and quietly gets the work done.";

const Arrow = () => (
  <svg className="lp-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

const STARS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 53) % 70}%`,
  delay: `${(i % 7) * 0.6}s`,
}));

export default function LandingPage() {
  const heroWords: { t: string; serif?: boolean; clay?: boolean; br?: boolean }[] = [
    { t: "Hire" }, { t: "an" }, { t: "AI", serif: true, clay: true }, { t: "team", serif: true, clay: true, br: true },
    { t: "that" }, { t: "actually" }, { t: "ships." },
  ];

  return (
    <div className={`lp ${geist.variable} ${geistMono.variable} ${serif.variable}`}>
      <LandingMotion />

      {/* Nav */}
      <nav className="lp-nav" aria-label="Main navigation">
        <Link href="/" className="lp-brand" id="nav-brand">
          <span className="lp-logo">c</span>
          Clone
        </Link>
        <div className="lp-nav-links">
          <a href="#employees" id="nav-employees">Employees</a>
          <a href="#workflow" id="nav-workflow">Workflow</a>
          <a href="#integrations" id="nav-integrations">Integrations</a>
          <a href="#security" id="nav-security">Security</a>
          <a href="#faq" id="nav-faq">FAQ</a>
        </div>
        <div className="lp-nav-actions">
          <Link href="/login" className="lp-btn lp-btn-ghost" id="nav-signin">Sign in</Link>
          <Link href="/signup" className="lp-btn lp-btn-light" id="nav-get-started">Get started</Link>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-hero-bg" aria-hidden="true">
            <div className="lp-aurora a1" />
            <div className="lp-aurora a2" />
            <div className="lp-aurora a3" />
            <div className="lp-grid" />
            <div className="lp-stars">
              {STARS.map((s, i) => (
                <span key={i} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
              ))}
            </div>
          </div>

          <div className="lp-container">
            <div className="lp-beam lp-rise" style={{ animationDelay: "0.1s" }}>
              <span className="lp-beam-tag">Early access</span>
              Trusted by 500+ tech companies
            </div>

            <h1 id="hero-title" className="lp-h1">
              {heroWords.map((w, i) => (
                <span key={i}>
                  <span
                    className={`lp-word ${w.serif ? "lp-serif-i" : ""} ${w.clay ? "lp-clay-text" : ""}`}
                    style={{ animationDelay: `${0.25 + i * 0.09}s` }}
                  >
                    {w.t}
                  </span>
                  {w.br ? <br /> : " "}
                </span>
              ))}
            </h1>

            <p className="lp-lead lp-rise" style={{ animationDelay: "0.9s" }}>
              Provision executive leadership and functional AI teams with verified roles, shared memory,
              and cryptographic authority boundaries — integrated with the stack you already run.
            </p>

            <div className="lp-hero-actions lp-rise" style={{ animationDelay: "1.05s" }}>
              <Link href="/signup" className="lp-btn lp-btn-metal lp-btn-lg" id="hero-cta-primary">
                Create your organization <Arrow />
              </Link>
              <a href="#workflow" className="lp-btn lp-btn-outline lp-btn-lg" id="hero-cta-secondary">
                See how it works
              </a>
            </div>

            <div className="lp-hero-meta lp-rise lp-mono" style={{ animationDelay: "1.2s" }}>
              <span><i className="lp-dot" /> All systems operational</span>
              <span>SOC-ready audit ledger</span>
              <span>Human-in-the-loop by default</span>
            </div>

            {/* Product preview */}
            <div className="lp-stage">
              <div className="lp-stage-glow" />
              <div className="lp-float-card f1">
                <small className="lp-mono">APPROVAL REQUIRED</small>
                <strong style={{ fontWeight: 500 }}>Deploy v2.4 → production</strong>
                <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                  <span className="lp-chip" style={{ color: "#5fd3a0", borderColor: "rgba(95,211,160,.3)" }}>Approve</span>
                  <span className="lp-chip">Review</span>
                </div>
              </div>
              <div className="lp-float-card f2">
                <small className="lp-mono">LEDGER · SIGNED</small>
                <span className="lp-mono" style={{ color: "var(--fg-2)" }}>0x9f3a…c71e</span>
              </div>

              <div className="lp-window">
                <div className="lp-winbar">
                  <i /><i /><i />
                  <div className="lp-url lp-mono">🔒 app.clone.ai/overview</div>
                </div>
                <div className="lp-app">
                  <div className="lp-side">
                    {["Overview", "AI Employees", "Teams", "Tasks", "Workflows", "Integrations", "Approvals", "Activity"].map((item, i) => (
                      <div key={item} className={i === 0 ? "on" : ""}><b />{item}</div>
                    ))}
                  </div>
                  <div className="lp-main">
                    <div className="lp-stats">
                      {[
                        { label: "Active teammates", value: "5", tag: "● online" },
                        { label: "Tasks in flight", value: "3", tag: "running" },
                        { label: "Pending approvals", value: "2", tag: "action" },
                      ].map((s) => (
                        <div key={s.label} className="lp-stat">
                          <small>{s.label}</small>
                          <strong>{s.value}</strong>
                          <em>{s.tag}</em>
                        </div>
                      ))}
                    </div>
                    <div className="lp-feed">
                      {[
                        { name: "Sarah Chen", role: "Chief Technology Officer", status: "Reviewing PR #142", c: "#c9e3f5" },
                        { name: "Maya Patel", role: "Chief Marketing Officer", status: "Drafting launch memo", c: "#f0a77f" },
                        { name: "David Vance", role: "Chief Operating Officer", status: "Triaging backlog", c: "#5fd3a0" },
                      ].map((e, i) => (
                        <div key={e.name} className="lp-row" style={{ animationDelay: `${1.6 + i * 0.18}s` }}>
                          <div className="lp-row-l">
                            <div className="lp-av" style={{ background: e.c }}>{e.name.split(" ").map((n) => n[0]).join("")}</div>
                            <div><strong>{e.name}</strong><span>{e.role}</span></div>
                          </div>
                          <span className="lp-chip"><span className="lp-bar" />{e.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Integrations marquee */}
        <section id="integrations" aria-label="Integrations">
          <div className="lp-marquee">
            <div className="lp-marquee-track">
              {[...INTEGRATIONS, ...INTEGRATIONS].map((app, i) => (
                <span key={i} className="lp-marquee-item"><i />{app}</span>
              ))}
            </div>
          </div>
        </section>

        {/* Statement */}
        <section className="lp-section" aria-label="Manifesto">
          <div className="lp-container">
            <p className="lp-eyebrow lp-reveal">Why Clone</p>
            <p className="lp-statement lp-serif" style={{ marginTop: 28 }}>
              {STATEMENT.split(" ").map((w, i) => (
                <span key={i} className="w">{w} </span>
              ))}
            </p>
          </div>
        </section>

        {/* Roles */}
        <section id="employees" className="lp-section" style={{ paddingTop: 40 }} aria-labelledby="roles-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">The org chart</p>
                <h2 id="roles-title" className="lp-h2">
                  Every seat, <span className="lp-serif-i lp-clay-text">filled.</span>
                  <br /><span className="lp-muted">From C-suite to support.</span>
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Provision specialized AI employees with predefined scopes, spending boundaries,
                and authenticated operational tooling.
              </p>
            </div>

            <div className="lp-bento">
              {ROLES.map((r, i) => (
                <article key={r.role} className={`lp-card lp-reveal ${r.wide ? "wide" : ""}`} style={{ ["--d" as string]: `${(i % 4) * 80}ms` }}>
                  <div className="lp-card-icon"><Icon d={r.d} color={r.color} /></div>
                  <h3>{r.role}</h3>
                  <div className="lp-dept">{r.dept}</div>
                  <p>{r.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="lp-section" aria-labelledby="flow-title">
          <div className="lp-container lp-flow">
            <div className="lp-flow-sticky">
              <div className="lp-reveal">
                <p className="lp-eyebrow">Delegated execution</p>
                <h2 id="flow-title" className="lp-h2">
                  One mandate.
                  <br /><span className="lp-serif-i lp-silver-text">A whole team</span> in motion.
                </h2>
                <p className="lp-sub">
                  Assign a goal to your executive team and watch autonomous, cross-tool coordination unfold —
                  always under human-in-the-loop governance.
                </p>
              </div>
              <div className="lp-orbit-wrap lp-reveal" style={{ ["--d" as string]: "150ms" }} aria-hidden="true">
                <div className="lp-ring" />
                <div className="lp-ring r2" />
                <div className="lp-ring r3" />
                <div className="lp-orbit">
                  {["GitHub", "Slack", "Linear", "Stripe", "Notion", "Vercel"].map((n, i) => {
                    const a = (i / 6) * Math.PI * 2;
                    return (
                      <div key={n} className="lp-node" style={{ left: `${50 + 50 * Math.cos(a)}%`, top: `${50 + 50 * Math.sin(a)}%` }}>
                        <span>{n}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="lp-orbit rev">
                  {["CTO", "CMO", "COO", "CFO"].map((n, i) => {
                    const a = (i / 4) * Math.PI * 2 + 0.4;
                    return (
                      <div key={n} className="lp-node lp-mono" style={{ left: `${50 + 50 * Math.cos(a)}%`, top: `${50 + 50 * Math.sin(a)}%`, color: "var(--clay-2)" }}>
                        <span>{n}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="lp-core">c</div>
              </div>
            </div>

            <div className="lp-steps">
              <div className="lp-steps-progress" />
              {STEPS.map((s, i) => (
                <div key={s.actor} className={`lp-step ${s.gate ? "gate" : ""}`}>
                  <div className="lp-step-n">{String(i + 1).padStart(2, "0")}</div>
                  <div className="lp-step-body">
                    <small>{s.actor}</small>
                    <p>{s.action}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="lp-section" aria-labelledby="sec-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">Trust architecture</p>
                <h2 id="sec-title" className="lp-h2">
                  Autonomy, <span className="lp-serif-i lp-clay-text">with receipts.</span>
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Every sensitive action is protected by founder gates, verifiable ledger signatures,
                and strict tenant boundaries.
              </p>
            </div>

            <div className="lp-sec lp-reveal">
              {SECURITY.map((s, i) => (
                <div key={s.title} className="lp-sec-item">
                  <span className="n">{String(i + 1).padStart(2, "0")}</span>
                  <Icon d={s.d} />
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>

            <div className="lp-term lp-mono">
              <div className="lp-term-head"><span>audit.ledger — live</span><span>tenant: acme-inc</span></div>
              <div className="lp-term-body">
                {[
                  { t: "09:41:02", a: "cto.sarah", m: "github.pull_request.approve #142", s: "signed", c: "ok" },
                  { t: "09:41:19", a: "cfo.alex", m: "stripe.payout.create $12,400", s: "awaiting founder", c: "wait" },
                  { t: "09:42:07", a: "cos.jordan", m: "slack.post #leadership daily-brief", s: "signed", c: "ok" },
                  { t: "09:42:44", a: "devops.kai", m: "vercel.deploy preview/feat-billing", s: "signed", c: "ok" },
                ].map((l, i) => (
                  <div key={i} className="lp-term-line" style={{ transitionDelay: `${i * 160}ms` }}>
                    <span className="hash hide-sm">{l.t}</span>
                    <span className="hide-sm">{l.a}</span>
                    <span>{l.m}</span>
                    <span className={l.c}>{l.s}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="lp-section" aria-labelledby="faq-title">
          <div className="lp-container lp-faq">
            <div className="lp-reveal">
              <p className="lp-eyebrow">Questions</p>
              <h2 id="faq-title" className="lp-h2">
                Asked <span className="lp-serif-i">often.</span>
              </h2>
            </div>
            <div className="lp-reveal" style={{ ["--d" as string]: "120ms" }}>
              {FAQ.map((f, i) => (
                <details key={f.q} id={`faq-${i}`}>
                  <summary>{f.q}<span className="lp-plus" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="lp-section" style={{ paddingTop: 20 }} aria-labelledby="cta-title">
          <div className="lp-container">
            <div className="lp-cta lp-reveal">
              <div className="lp-grid" aria-hidden="true" />
              <p className="lp-eyebrow" style={{ justifyContent: "center" }}>Ready when you are</p>
              <h2 id="cta-title" style={{ marginTop: 20 }}>
                Launch your
                <br /><span className="lp-serif-i lp-clay-text">AI organization.</span>
              </h2>
              <p className="lp-lead">Deploy your workspace and configure your executive team in minutes.</p>
              <div className="lp-hero-actions">
                <Link href="/signup" className="lp-btn lp-btn-metal lp-btn-lg" id="cta-primary">Create organization <Arrow /></Link>
                <Link href="/login" className="lp-btn lp-btn-outline lp-btn-lg" id="cta-signin">Sign in</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div>
              <Link href="/" className="lp-brand"><span className="lp-logo">c</span>Clone</Link>
              <p style={{ marginTop: 16, maxWidth: 280, color: "var(--fg-2)", fontSize: 14, lineHeight: 1.6 }}>
                The operating system for AI employees.
              </p>
            </div>
            <div><h4>Product</h4><ul><li><a href="#employees">Employees</a></li><li><a href="#workflow">Workflow</a></li><li><a href="#integrations">Integrations</a></li></ul></div>
            <div><h4>Trust</h4><ul><li><a href="#security">Security</a></li><li><a href="#">Privacy</a></li><li><a href="#">Terms</a></li></ul></div>
            <div><h4>Account</h4><ul><li><Link href="/login">Sign in</Link></li><li><Link href="/signup">Get started</Link></li><li><a href="#faq">FAQ</a></li></ul></div>
          </div>
          <div className="lp-wordmark lp-serif-i" aria-hidden="true">clone</div>
          <div className="lp-footer-bottom lp-mono">
            <span>© 2026 Clone AI Inc. All rights reserved.</span>
            <span>Built for enterprise execution.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
