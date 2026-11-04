import Link from "next/link";
import LandingMotion from "@/components/LandingMotion";
import LottiePlayer from "@/components/LottiePlayer";
import LandingWorkflowTabs from "@/components/LandingWorkflowTabs";
import LandingIntegrationGrid from "@/components/LandingIntegrationGrid";
import "./landing.css";

/* DiceBear avatars — circular illustrated people */
const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;

/* Official brand marks (gilbarbara/logos via jsDelivr) */
const LOGO = (file: string) => `https://cdn.jsdelivr.net/gh/gilbarbara/logos/logos/${file}.svg`;

type Brand = { name: string; file?: string; invert?: boolean; wordmark?: boolean };
const BRAND: Record<string, Brand> = {
  GitHub: { name: "GitHub", file: "github-icon", invert: true },
  Slack: { name: "Slack", file: "slack-icon" },
  Gmail: { name: "Gmail", file: "google-gmail" },
  "Google Drive": { name: "Google Drive", file: "google-drive" },
  YouTube: { name: "YouTube", file: "youtube-icon" },
  "Google Sheets": { name: "Google Sheets", file: "google-sheets" },
  Notion: { name: "Notion", file: "notion-icon", invert: true },
  Linear: { name: "Linear", file: "linear-icon" },
  "Google Calendar": { name: "Google Calendar", file: "google-calendar" },
  HubSpot: { name: "HubSpot", file: "hubspot", wordmark: true },
  Stripe: { name: "Stripe", file: "stripe", wordmark: true },
  Canva: { name: "Canva", file: "canva" },
  TikTok: { name: "TikTok", file: "tiktok-icon", invert: true },
  Instagram: { name: "Instagram", file: "instagram-icon" },
  X: { name: "X", file: "twitter", invert: true },
  Intercom: { name: "Intercom", file: "intercom-icon" },
  Vercel: { name: "Vercel", file: "vercel-icon", invert: true },
  Sentry: { name: "Sentry", file: "sentry-icon" },
  Discord: { name: "Discord", file: "discord-icon" },
  Zendesk: { name: "Zendesk", file: "zendesk-icon", invert: true },
  "E2B Sandbox": { name: "E2B Sandbox" },
};

function BrandMark({ name, showName = true }: { name: string; showName?: boolean }) {
  const b = BRAND[name];
  if (!b?.file) return (<><span className="lp-e2b">E2B</span>{showName && <span>Sandbox</span>}</>);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO(b.file)} alt={`${b.name} logo`} className={`lp-logo-img ${b.invert ? "invert" : ""} ${b.wordmark ? "wordmark" : ""}`} loading="lazy" />
      {showName && !b.wordmark && <span>{b.name}</span>}
    </>
  );
}

const ROLES = [
  { role: "Chief Technology Officer", dept: "Engineering", name: "Sarah Chen", lottie: "/lottie/cto.json", seed: "Sarah", tone: "#dbeafe", wave: "🚀", desc: "Architecture reviews, security incident triage, PR approval, and engineering velocity.", tools: ["GitHub", "Linear", "Vercel", "Sentry"], wide: true },
  { role: "Chief Marketing Officer", dept: "Marketing", name: "Maya Patel", lottie: "/lottie/cmo.json", seed: "Maya", tone: "#fce7f3", wave: "📣", desc: "Brand positioning, multi-channel launch coordination, and growth metrics.", tools: ["Canva", "YouTube", "TikTok", "X"] },
  { role: "Chief Operating Officer", dept: "Operations", name: "David Vance", lottie: "/lottie/coo.json", seed: "David", tone: "#d1fae5", wave: "⚙️", desc: "SLA compliance, cross-functional execution cadence, and support ticket sweeps.", tools: ["Google Calendar", "Slack", "Google Drive"] },
  { role: "Chief Financial Officer", dept: "Finance", name: "Alex Rivera", lottie: "/lottie/cfo.json", seed: "Alex", tone: "#fef9c3", wave: "📊", desc: "Cash burn monitoring, Stripe MRR auditing, and treasury expense limits.", tools: ["Stripe", "Google Sheets"] },
  { role: "Chief of Staff", dept: "Executive", name: "Jordan Lee", lottie: "/lottie/cos.json", seed: "Jordan", tone: "#ede9fe", wave: "👋", desc: "Founder priority tracking, daily briefings, and commitment reconciliation.", tools: ["Slack", "Google Drive", "Notion"] },
  { role: "Product Manager", dept: "Product", name: "Priya Sharma", lottie: "/lottie/pm.json", seed: "Priya", tone: "#cffafe", wave: "🗺️", desc: "Backlog prioritization, Linear roadmap specs, and customer feature feedback.", tools: ["Linear", "Notion", "GitHub"] },
  { role: "DevOps Engineer", dept: "Engineering", name: "Kai Tanaka", lottie: "/lottie/devops.json", seed: "Kai", tone: "#fee2e2", wave: "🛠️", desc: "Vercel deployments, preview builds, container logs, and health checks.", tools: ["Vercel", "GitHub", "E2B Sandbox"] },
  { role: "Customer Success Lead", dept: "Support", name: "Lena Woods", lottie: "/lottie/cs.json", seed: "Lena", tone: "#fef3c7", wave: "💬", desc: "Inbound ticket resolution, client email correspondence, and issue triage.", tools: ["Gmail", "HubSpot", "Zendesk"], wide: true },
];

/* Hand-drawn security glyphs (no stock icon sets) */
const GLYPHS = [
  // scopes: nested brackets with key dot
  <svg key="g0" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="6" y="6" width="36" height="36" rx="10" opacity=".35" /><rect x="14" y="14" width="20" height="20" rx="6" opacity=".7" /><circle cx="24" cy="24" r="3.5" className="fill-acc" stroke="none" /></svg>,
  // founder gate: two pillars and a pause bar
  <svg key="g1" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M10 42V14a14 14 0 0 1 28 0v28" opacity=".5" /><path d="M20 22v12M28 22v12" className="acc" strokeWidth="3" strokeLinecap="round" /><path d="M4 42h40" /></svg>,
  // ledger: chained hash blocks
  <svg key="g2" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="18" width="12" height="12" rx="3" opacity=".5" /><rect x="18" y="18" width="12" height="12" rx="3" opacity=".75" /><rect x="32" y="18" width="12" height="12" rx="3" className="acc" /><path d="M16 24h2M30 24h2" /><path d="M36 24l2 2 3-4" className="acc" /></svg>,
  // isolation: separated hex cells
  <svg key="g3" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 6l9 5v10l-9 5-9-5V11z" opacity=".5" /><path d="M34 6l9 5v10l-9 5-9-5V11z" opacity=".5" /><path d="M24 22l9 5v10l-9 5-9-5V27z" className="acc" /></svg>,
  // encryption: orbiting key ring
  <svg key="g4" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><g className="spin"><circle cx="24" cy="24" r="18" strokeDasharray="3 5" opacity=".5" /><circle cx="42" cy="24" r="2.5" className="fill-acc" stroke="none" /></g><circle cx="24" cy="20" r="5" /><path d="M24 25v9M24 30h4" className="acc" strokeLinecap="round" /></svg>,
  // live: waveform pulse
  <svg key="g5" className="lp-glyph" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 24h8l4-10 6 22 6-28 5 16h11" className="acc" strokeLinejoin="round" strokeLinecap="round" /><path d="M4 40h40" opacity=".3" /></svg>,
];

const STEPS = [
  { actor: "Founder", action: "Initiate quarterly product release and customer migration." },
  { actor: "Product Lead", action: "Synthesizes requirements and opens sprint epics in Linear." },
  { actor: "CTO", action: "Audits repository dependencies, sets CI bounds, and delegates pull requests." },
  { actor: "Software Engineer", action: "Implements bugfixes, validates test proofs in E2B sandbox." },
  { actor: "Chief of Staff", action: "Updates operational ledger and posts briefings to Slack #leadership." },
  { actor: "Governance Guardrail", action: "Founder approval required before production release or treasury transfer.", gate: true },
];

const INTEGRATIONS = ["GitHub", "Slack", "Gmail", "Google Drive", "YouTube", "Google Sheets", "Linear", "Notion", "HubSpot", "Stripe", "Canva", "TikTok", "Instagram", "X", "Vercel", "Sentry", "Discord", "E2B Sandbox"];

const SECURITY = [
  { title: "Granular Authority Scopes", desc: "Configure read, write, and execute permissions individually per employee. Scope boundaries prevent tool cross-talk." },
  { title: "Human Founder Gates", desc: "High-risk tool invocations pause execution and await explicit founder approval before continuing." },
  { title: "Cryptographic Audit Logs", desc: "Every tool invocation and decision is signed and indexed with actor ID, timestamp, and verification hash." },
  { title: "Company Isolation", desc: "Multi-tenant architecture enforces strict data isolation across company workspaces and memory databases." },
  { title: "AES-256 Token Encryption", desc: "OAuth tokens are encrypted at rest with hardware-backed encryption keys and never exposed in frontend code." },
  { title: "Zero Placeholders", desc: "Live APIs, real Solana testnet settlement, real background schedulers, and verified event triggers." },
];

const FAQ = [
  { q: "What does 'the company that runs itself' actually mean?", a: "It means every function — engineering, marketing, ops, finance — has a dedicated operator that already knows its role, your stack, and its limits. You set direction; your operators handle execution." },
  { q: "Can an operator act without my permission?", a: "Never on high-stakes actions. Deployments, financial transactions, and external communications automatically pause for founder approval. You define the gates; your operators respect them." },
  { q: "How do operators access our tools?", a: "Via standard OAuth 2.0. Each operator is granted only the permission scopes its role requires — nothing more. Tokens are encrypted with AES-256-GCM and never exposed in the frontend." },
  { q: "How quickly can we get up and running?", a: "Most teams are live within five minutes. Connect your workspace, link your tools, and your operators are briefed from shared company memory on day one." },
];

const STATEMENT =
  "Most companies are limited by the people they can afford to hire. Lloura removes that ceiling — every role, filled with a relentless operator that remembers everything, respects its limits, and ships without being micromanaged.";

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
    { t: "Build" }, { t: "the" }, { t: "company", serif: true, clay: true }, { t: "that", serif: true, clay: true, br: true },
    { t: "runs" }, { t: "itself." },
  ];

  return (
    <div className="lp">
      <LandingMotion />

      {/* Nav */}
      <nav className="lp-nav" aria-label="Main navigation">
        <Link href="/" className="lp-brand" id="nav-brand">
          <span className="lp-logo">Ll</span>
          Lloura
        </Link>
        <div className="lp-nav-links">
          <a href="#employees" id="nav-employees">Employees</a>
          <a href="#workflow" id="nav-workflow">Workflows</a>
          <a href="#integrations" id="nav-integrations">Integrations</a>
          <a href="#security" id="nav-security">Security</a>
          <a href="#faq" id="nav-faq">FAQ</a>
        </div>
        <div className="lp-nav-actions">
          <Link href="/login" className="lp-btn lp-btn-ghost" id="nav-signin">Sign in</Link>
          <Link href="/signup" className="lp-btn lp-btn-dark" id="nav-get-started">Get started</Link>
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
              <span className="lp-beam-tag">Lloura 2.0</span>
              Autonomous AI Workforce Operating System
            </div>

            <h1 id="hero-title" className="lp-h1">
              {heroWords.map((w, i) => (
                <span key={i}>
                  <span
                    className={`lp-word ${w.serif ? "lp-serif-i" : ""} ${w.clay ? "lp-accent-text" : ""}`}
                    style={{ animationDelay: `${0.25 + i * 0.09}s` }}
                  >
                    {w.t}
                  </span>
                  {w.br ? <br /> : " "}
                </span>
              ))}
            </h1>

            <p className="lp-lead lp-rise" style={{ animationDelay: "0.9s" }}>
              Give every function in your company a dedicated operator — one that knows your stack, stays in scope,
              and executes autonomously across 18+ tools without being micromanaged.
            </p>

            <div className="lp-hero-actions lp-rise" style={{ animationDelay: "1.05s" }}>
              <Link href="/signup" className="lp-btn lp-btn-accent lp-btn-lg" id="hero-cta-primary">
                Deploy your AI workforce <Arrow />
              </Link>
              <a href="#workflow" className="lp-btn lp-btn-outline lp-btn-lg" id="hero-cta-secondary">
                See interactive workflows
              </a>
            </div>

            <div className="lp-hero-meta lp-rise lp-mono" style={{ animationDelay: "1.2s" }}>
              <span><i className="lp-dot" /> All operators online</span>
              <span>18+ Native tool connections</span>
              <span>Founder approval gates</span>
              <span>Zero prompt leakage</span>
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
                  <div className="lp-url lp-mono">🔒 app.lloura.ai/overview</div>
                </div>
                <div className="lp-preview-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://res.cloudinary.com/dsaqsxtup/image/upload/v1793705177/Screenshot_2026-11-03_at_3.20.45_AM_t1clzy.png"
                    alt="Lloura AI Platform Overview"
                    className="lp-preview-img"
                    loading="eager"
                  />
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
                <span key={i} className="lp-marquee-item"><BrandMark name={app} /></span>
              ))}
            </div>
          </div>
        </section>

        {/* Statement / Manifesto */}
        <section className="lp-section" aria-label="Manifesto">
          <div className="lp-container">
            <p className="lp-eyebrow lp-reveal">Why Lloura</p>
            <p className="lp-statement lp-serif" style={{ marginTop: 28 }}>
              {STATEMENT.split(" ").map((w, i) => (
                <span key={i} className="w">{w} </span>
              ))}
            </p>
          </div>
        </section>

        {/* Interactive Workflows (Composio Style Flow) */}
        <section id="workflow" className="lp-section alt" aria-labelledby="flow-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">Autonomous execution</p>
                <h2 id="flow-title" className="lp-h2">
                  One mandate.<br />
                  <span className="lp-serif-i lp-accent-text">Cross-tool coordination</span> unfolds.
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Switch between departments to see how Lloura operators execute real multi-step tasks across your SaaS stack — pausing only when human founder judgment is required.
              </p>
            </div>

            {/* Interactive Tabbed Workflow Console */}
            <LandingWorkflowTabs />

            {/* Timeline overview below tabs */}
            <div className="lp-flow mt-16 pt-12 border-t border-slate-200/80">
              <div className="lp-flow-sticky">
                <div className="lp-reveal">
                  <p className="lp-eyebrow">Deterministic Pipeline</p>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
                    Every step signed. Every decision traceable.
                  </h3>
                  <p className="lp-sub text-sm mt-3">
                    Operators work from shared company memory, strictly adhering to role scopes and security boundaries.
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
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><BrandMark name={n} showName={!BRAND[n]?.wordmark} /></span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="lp-orbit rev">
                    {["CTO", "CMO", "COO", "CFO"].map((n, i) => {
                      const a = (i / 4) * Math.PI * 2 + 0.4;
                      return (
                        <div key={n} className="lp-node lp-mono">
                          <span>{n}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="lp-core">Ll</div>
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
          </div>
        </section>

        {/* Roles / Org Chart with Lottie Character Illustrations */}
        <section id="employees" className="lp-section" aria-labelledby="roles-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">The org chart</p>
                <h2 id="roles-title" className="lp-h2">
                  Every seat,<br />
                  <span className="lp-serif-i lp-accent-text">fully staffed.</span>
                  <br /><span className="lp-muted">From C-suite to support, covered.</span>
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Each AI employee ships with predefined authority scopes, authenticated tool access, and specialized domain heuristics — animated, intelligent, and ready on day one.
              </p>
            </div>

            <div className="lp-bento">
              {ROLES.map((r, i) => (
                <article
                  key={r.role}
                  className={`lp-card lp-reveal ${r.wide ? "wide" : ""}`}
                  style={{ ["--d" as string]: `${(i % 4) * 80}ms`, ["--bob-delay" as string]: `${i * -0.7}s` } as React.CSSProperties}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="lp-status-pill text-[10.5px] mb-1">
                        <span className="lp-pulse-dot" />
                        Active Operator
                      </span>
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">{r.role}</h3>
                      <div className="lp-dept font-mono text-[11px] font-semibold">{r.dept} · {r.name}</div>
                    </div>
                    {/* Animated Lottie character badge */}
                    <div className="lp-card-lottie-badge shrink-0">
                      <LottiePlayer src={r.lottie} className="w-14 h-14" loop autoplay />
                    </div>
                  </div>

                  <p className="mt-3 text-[13px] leading-relaxed text-slate-600 flex-1">{r.desc}</p>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5 items-center">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 mr-1">Tools:</span>
                    {r.tools.map((tool) => (
                      <span key={tool} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-slate-50 border border-slate-200/70 text-slate-700">
                        <BrandMark name={tool} showName={true} />
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Integration Catalog Matrix (Composio Style) */}
        <section className="lp-section alt" aria-label="Integration Catalog">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">Enterprise Stack</p>
                <h2 className="lp-h2">
                  18+ Native Integrations.<br />
                  <span className="lp-serif-i lp-accent-text">Zero custom code.</span>
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Filter our real OAuth integrations by department. Every connection comes with token encryption at rest, permission sandboxing, and zero front-end exposure.
              </p>
            </div>

            {/* Filterable Tool Grid */}
            <LandingIntegrationGrid />
          </div>
        </section>

        {/* Security & Governance */}
        <section id="security" className="lp-section" aria-labelledby="sec-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div className="lp-reveal">
                <p className="lp-eyebrow">Trust architecture</p>
                <h2 id="sec-title" className="lp-h2">
                  Autonomy, <span className="lp-serif-i lp-accent-text">with receipts.</span>
                </h2>
              </div>
              <p className="lp-sub lp-reveal" style={{ ["--d" as string]: "120ms" }}>
                Autonomy without accountability is risk. Every action is gated, signed, and traceable —
                so you always know what ran, who authorized it, and why.
              </p>
            </div>

            <div className="lp-sec lp-reveal">
              {SECURITY.map((s, i) => (
                <div key={s.title} className="lp-sec-item">
                  <span className="n">{String(i + 1).padStart(2, "0")}</span>
                  {GLYPHS[i]}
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
              <p className="lp-eyebrow" style={{ justifyContent: "center" }}>Ship without more headcount</p>
              <h2 id="cta-title" style={{ marginTop: 20 }}>
                Your company,
                <br /><span className="lp-serif-i lp-accent-text">running itself.</span>
              </h2>
              <p className="lp-lead">Set up your workspace and deploy your first operators in under five minutes.</p>
              <div className="lp-hero-actions">
                <Link href="/signup" className="lp-btn lp-btn-accent lp-btn-lg" id="cta-primary">Create organization <Arrow /></Link>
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
              <Link href="/" className="lp-brand"><span className="lp-logo">Ll</span>Lloura</Link>
              <p style={{ marginTop: 16, maxWidth: 280, color: "var(--ink-2)", fontSize: 14, lineHeight: 1.6 }}>
                Autonomous operations infrastructure for companies that want to scale without limits.
              </p>
            </div>
            <div><h4>Product</h4><ul><li><a href="#employees">Employees</a></li><li><a href="#workflow">Workflow</a></li><li><a href="#integrations">Integrations</a></li></ul></div>
            <div><h4>Trust</h4><ul><li><a href="#security">Security</a></li><li><a href="#">Privacy</a></li><li><a href="#">Terms</a></li></ul></div>
            <div><h4>Account</h4><ul><li><Link href="/login">Sign in</Link></li><li><Link href="/signup">Get started</Link></li><li><a href="#faq">FAQ</a></li></ul></div>
          </div>
          <div className="lp-wordmark" aria-hidden="true">lloura</div>
          <div className="lp-footer-bottom lp-mono">
            <span>© 2026 Lloura AI Inc. All rights reserved.</span>
            <span>Built for enterprise execution.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
