import Link from "next/link";
import LandingMotion from "@/components/LandingMotion";
import LottiePlayer from "@/components/LottiePlayer";
import LandingWorkflowTabs from "@/components/LandingWorkflowTabs";
import LandingIntegrationGrid from "@/components/LandingIntegrationGrid";
import StickyScrollFounderStack from "@/components/StickyScrollFounderStack";
import HeroMatrixWaveRibbon from "@/components/HeroMatrixWaveRibbon";
import { LlouraLogoMark } from "@/components/LlouraLogo";
import "./landing.css";

/* Illustrated avatars */
const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;

/* Official brand marks */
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
  Vercel: { name: "Vercel", file: "vercel-icon", invert: true },
  Sentry: { name: "Sentry", file: "sentry-icon" },
  "E2B Sandbox": { name: "E2B Sandbox" },
};

function BrandMark({ name, showName = true }: { name: string; showName?: boolean }) {
  const b = BRAND[name];
  if (!b?.file) return (<span className="lp-mono text-[11px] text-slate-300">E2B</span>);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={LOGO(b.file)}
        alt={`${b.name} logo`}
        className={`w-3.5 h-3.5 object-contain inline-block ${b.invert ? "brightness-200" : ""}`}
        loading="lazy"
      />
      {showName && !b.wordmark && <span className="text-xs uppercase tracking-wider">{b.name}</span>}
    </>
  );
}

const DASHBOARD_CAPABILITIES = [
  {
    num: "01",
    title: "Build & Ship Software",
    dept: "Engineering",
    operator: "Sarah (CTO) & Kai (DevOps)",
    desc: "Reviews your code changes, catches hidden bugs before users see them, and gets your updates safely ready to ship.",
    tools: ["GitHub", "Linear", "Vercel", "Sentry"],
  },
  {
    num: "02",
    title: "Design & Social Growth",
    dept: "Marketing",
    operator: "Maya Patel (CMO)",
    desc: "Creates eye-catching launch graphics in Canva, publishes YouTube videos, and writes engaging announcement posts across X and LinkedIn.",
    tools: ["Canva", "YouTube", "TikTok", "X"],
  },
  {
    num: "03",
    title: "Revenue & Cash Runway",
    dept: "Finance",
    operator: "Alex Rivera (CFO)",
    desc: "Watches your Stripe sales in real-time, alerts you to cancellations, and shows you exactly how many months of cash you have left.",
    tools: ["Stripe", "Google Sheets", "Slack"],
  },
  {
    num: "04",
    title: "Calendar & Company Files",
    dept: "Operations",
    operator: "David (COO) & Jordan (Chief of Staff)",
    desc: "Fixes double-bookings on Google Calendar, organizes your messy Google Drive files, and delivers a quick morning recap.",
    tools: ["Google Calendar", "Google Drive", "Notion", "Slack"],
  },
  {
    num: "05",
    title: "You Hold the Keys",
    dept: "Founder Control",
    operator: "Human-in-the-Loop Gate",
    desc: "Your AI team does the heavy lifting, but big moves—like sending money, releasing software, or publishing posts—always wait for your one-tap approval.",
    tools: ["Slack", "Linear", "Vercel"],
  },
  {
    num: "06",
    title: "Bank-Grade Privacy",
    dept: "Security",
    operator: "Encrypted Vault",
    desc: "Your connected accounts and private company data are locked with top-tier encryption. Nothing is ever shared or leaked.",
    tools: ["GitHub", "Stripe", "E2B Sandbox"],
  },
];

const ROLES = [
  { role: "Chief Technology Officer", dept: "Engineering", name: "Sarah Chen", lottie: "/lottie/cto.json", seed: "Sarah", desc: "Reviews your code, catches bugs early, and keeps your product fast and reliable.", tools: ["GitHub", "Linear", "Vercel", "Sentry"], wide: true },
  { role: "Chief Marketing Officer", dept: "Marketing", name: "Maya Patel", lottie: "/lottie/cmo.json", seed: "Maya", desc: "Creates graphics, writes engaging posts, and helps bring in your next 1,000 customers.", tools: ["Canva", "YouTube", "TikTok", "X"] },
  { role: "Chief Operating Officer", dept: "Operations", name: "David Vance", lottie: "/lottie/coo.json", seed: "David", desc: "Clears your calendar, answers routine questions, and keeps all your company docs organized.", tools: ["Google Calendar", "Slack", "Google Drive"] },
  { role: "Chief Financial Officer", dept: "Finance", name: "Alex Rivera", lottie: "/lottie/cfo.json", seed: "Alex", desc: "Monitors daily sales, watches expenses, and protects your company cash runway.", tools: ["Stripe", "Google Sheets"] },
  { role: "Chief of Staff", dept: "Executive", name: "Jordan Hayes", lottie: "/lottie/cos.json", seed: "Jordan", desc: "Prepares your morning summary so you start every day with clarity on what to do next.", tools: ["Slack", "Google Drive", "Notion"] },
  { role: "Head of Product", dept: "Product", name: "Marcus Brody", lottie: "/lottie/pm.json", seed: "Marcus", desc: "Listens to customer feedback and turns ideas into clear, organized product plans.", tools: ["Linear", "Notion", "GitHub"] },
  { role: "Lead DevOps Engineer", dept: "Engineering", name: "Kai Tanaka", lottie: "/lottie/devops.json", seed: "Kai", desc: "Monitors your servers and handles deployments so your app stays online 24/7.", tools: ["Vercel", "GitHub", "E2B Sandbox"] },
  { role: "Customer Success Lead", dept: "Support", name: "Elena Rostova", lottie: "/lottie/cs.json", seed: "Elena", desc: "Answers customer questions fast so your users always feel taken care of.", tools: ["Gmail", "HubSpot", "Slack"], wide: true },
];

const METRICS = [
  { value: "08", label: "AI Teammates", desc: "Ready to work from day one" },
  { value: "24/7", label: "Always Working", desc: "Your company never sleeps" },
  { value: "18+", label: "Connected Apps", desc: "Plugs into the tools you already use" },
  { value: "100%", label: "You're In Control", desc: "Nothing ships without your say-so" },
];

const GLYPHS = [
  <svg key="g0" className="w-8 h-8 stroke-current text-[#2373F4]" viewBox="0 0 48 48" fill="none" strokeWidth="1.5"><rect x="6" y="6" width="36" height="36" opacity=".35" /><rect x="14" y="14" width="20" height="20" opacity=".7" /><circle cx="24" cy="24" r="3.5" fill="#2373F4" stroke="none" /></svg>,
  <svg key="g1" className="w-8 h-8 stroke-current text-[#2373F4]" viewBox="0 0 48 48" fill="none" strokeWidth="1.5"><path d="M10 42V14a14 14 0 0 1 28 0v28" opacity=".5" /><path d="M20 22v12M28 22v12" stroke="#2373F4" strokeWidth="2.5" /><path d="M4 42h40" /></svg>,
  <svg key="g2" className="w-8 h-8 stroke-current text-[#2373F4]" viewBox="0 0 48 48" fill="none" strokeWidth="1.5"><rect x="4" y="18" width="12" height="12" opacity=".5" /><rect x="18" y="18" width="12" height="12" opacity=".75" /><rect x="32" y="18" width="12" height="12" stroke="#2373F4" /><path d="M16 24h2M30 24h2" /><path d="M36 24l2 2 3-4" stroke="#2373F4" /></svg>,
];

const INTEGRATIONS = ["GitHub", "Slack", "Gmail", "Google Drive", "YouTube", "Google Sheets", "Linear", "Notion", "HubSpot", "Stripe", "Canva", "TikTok", "Instagram", "X", "Vercel", "Sentry", "E2B Sandbox"];

const SECURITY = [
  { title: "Permissions You Control", desc: "Give each AI teammate access only to the exact tools they need to do their job. Nothing more." },
  { title: "One-Tap Sign Off", desc: "Big actions—like releasing code, paying an invoice, or publishing a post—pause and wait for your green light." },
  { title: "Complete Peace of Mind", desc: "See an easy-to-read log of everything your team did, when they did it, and why." },
];

const FAQ = [
  { q: "Can I really run an entire business by myself?", a: "Yes. Lloura handles the time-consuming busywork—code reviews, marketing graphics, social media, customer emails, and bookkeeping—so you can focus on building what your users love." },
  { q: "What happens when an AI teammate wants to execute a big action?", a: "It pauses and asks you first. Releasing code to customers, paying an invoice, or publishing a public post always requires your one-tap approval." },
  { q: "How do I connect my accounts?", a: "With standard Google, GitHub, and Stripe logins in two clicks. Your passwords and credentials are fully encrypted and never shared." },
  { q: "How quickly can I get set up?", a: "Under five minutes. Create your account, connect the tools you already use, and your AI team is ready to get to work." },
];

const Arrow = () => (
  <svg className="inline-block ml-1" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

export default function LandingPage() {
  return (
    <div className="lp">
      <LandingMotion />

      {/* Swiss Navigation Bar */}
      <nav className="lp-nav" aria-label="Main navigation">
        <Link href="/" className="lp-brand" id="nav-brand">
          <LlouraLogoMark className="w-6 h-6 shrink-0" />
          <span className="font-medium tracking-tight">Lloura</span>
        </Link>
        <div className="lp-nav-links">
          <a href="#comparison" id="nav-comparison">Why Solo</a>
          <a href="#dashboard" id="nav-dashboard">Dashboard</a>
          <a href="#workflow" id="nav-workflow">Workflows</a>
          <a href="#employees" id="nav-employees">Employees</a>
          <a href="#integrations" id="nav-integrations">Integrations</a>
          <a href="#security" id="nav-security">Security</a>
        </div>
        <div className="lp-nav-actions">
          <Link href="/login" className="lp-btn lp-btn-ghost lp-btn-sm" id="nav-signin">Sign in</Link>
          <Link href="/signup" className="lp-btn lp-btn-accent lp-btn-sm" id="nav-get-started">Get started</Link>
        </div>
      </nav>

      <main>
        {/* Swiss Hero with 3D Matrix Wave Ribbon */}
        <section className="lp-hero relative overflow-hidden" aria-labelledby="hero-title">
          {/* Animated 3D Matrix Wave Ribbon (Pitch Black Background) */}
          <HeroMatrixWaveRibbon />

          <div className="lp-container relative z-10">
            <div className="max-w-2xl">
              <p className="eyebrow mb-6">Built for Solo Founders</p>
              <h1 id="hero-title" className="lp-h1">
                Run your company alone.
                <br />
                <span className="lp-accent-text">Zero payroll. Full leverage.</span>
              </h1>

              <p className="lp-lead">
                An AI executive team that handles your code, marketing, finances, and daily operations — so you can build a massive business all by yourself.
              </p>

              <div className="lp-hero-actions">
                <Link href="/signup" className="button button--primary lp-btn-lg" id="hero-cta-primary">
                  Try for Free <Arrow />
                </Link>
                <a href="mailto:demo@lloura.ai?subject=Book%20a%20Lloura%20Demo" className="button button--outline lp-btn-lg" id="hero-cta-secondary">
                  Book a demo
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Swiss Benchmark Metrics Strip */}
        <section className="lp-metrics-strip" aria-label="System Metrics">
          <div className="lp-container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {METRICS.map((m) => (
                <div key={m.label} className="lp-metric-card">
                  <div className="lp-metric-value">{m.value}</div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-white">{m.label}</div>
                  <div className="text-xs text-slate-400 mt-1">{m.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Monochromatic Marquee Strip */}
        <section id="marquee" aria-label="Tool Ecosystem">
          <div className="lp-marquee">
            <div className="lp-marquee-track">
              {[...INTEGRATIONS, ...INTEGRATIONS].map((app, i) => (
                <span key={i} className="lp-marquee-item">
                  <BrandMark name={app} showName={true} />
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* "Break the 1-person ceiling." - Full-Screen Deepgram-Style Sticky Scroll Card Stack */}
        <section id="comparison" className="lp-section" aria-labelledby="comparison-title" style={{ paddingLeft: 0, paddingRight: 0 }}>
          <div className="w-full max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="lp-head-split mb-6">
              <div>
                <p className="eyebrow">Why Solo Founders Win</p>
                <h2 id="comparison-title" className="lp-h2">
                  Break the 1-person ceiling.
                </h2>
              </div>
              <p className="lp-sub">
                Stop spending your nights juggling 20 open tabs. Let your AI team handle the daily grind so you can focus on building what matters.
              </p>
            </div>

            <StickyScrollFounderStack />
          </div>
        </section>

        {/* "Unified Founder Dashboard." - Cockpit & Capabilities Cards */}
        <section id="dashboard" className="lp-section alt" aria-labelledby="dashboard-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div>
                <p className="eyebrow">Founder Cockpit</p>
                <h2 id="dashboard-title" className="lp-h2">
                  Unified Founder Dashboard.
                </h2>
              </div>
              <p className="lp-sub">
                Everything your business is doing, on one simple screen. Here is what your AI team takes care of:
              </p>
            </div>

            {/* Central High-Res Product Cockpit */}
            <div className="border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/10 bg-[#000000] mb-12">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#080808]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-white/20" />
                  <span className="w-2.5 h-2.5 bg-white/20" />
                  <span className="w-2.5 h-2.5 bg-white/20" />
                  <span className="ml-3 font-mono text-xs text-slate-400">app.lloura.ai/overview</span>
                </div>
                <span className="text-xs font-mono text-[#2373F4]">FOUNDER CONSOLE</span>
              </div>
              <div className="w-full bg-[#000000] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://res.cloudinary.com/dsaqsxtup/image/upload/v1793705177/Screenshot_2026-11-03_at_3.20.45_AM_t1clzy.png"
                  alt="Lloura Unified Founder Dashboard"
                  className="w-full h-auto block opacity-95"
                  loading="lazy"
                />
              </div>
            </div>

            {/* Cards of What Lloura Can Do (6 Modular Cards) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {DASHBOARD_CAPABILITIES.map((cap) => (
                <div key={cap.num} className="border-t-2 border-t-white/20 hover:border-t-[#2373F4] bg-[#000000] p-6 text-left transition-colors duration-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono text-[#2373F4] font-semibold">{cap.num} / CAPABILITY</span>
                      <span className="text-[11px] font-mono text-slate-400">{cap.dept}</span>
                    </div>

                    <h3 className="text-base font-medium text-white mb-2 leading-snug">{cap.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-4">{cap.desc}</p>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono text-[#2373F4] mb-2">{cap.operator}</div>
                    <div className="pt-3 border-t border-white/10 flex flex-wrap gap-1.5 items-center">
                      {cap.tools.map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] bg-[#0a0a0a] border border-white/10 text-slate-300">
                          <BrandMark name={t} showName={true} />
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Department Workflows */}
        <section id="workflow" className="lp-section" aria-labelledby="flow-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div>
                <p className="eyebrow">How It Works</p>
                <h2 id="flow-title" className="lp-h2">
                  How your AI team gets work done.
                </h2>
              </div>
              <p className="lp-sub">
                Pick a department to see how Lloura completes tasks across your favorite apps without dropping the ball.
              </p>
            </div>

            <LandingWorkflowTabs />
          </div>
        </section>

        {/* Roles / Org Chart */}
        <section id="employees" className="lp-section alt" aria-labelledby="roles-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div>
                <p className="eyebrow">Your Day-One Team</p>
                <h2 id="roles-title" className="lp-h2">
                  An executive team from day one.
                </h2>
              </div>
              <p className="lp-sub">
                No recruiting, no equity dilution, no payroll. Your team is ready to start right now.
              </p>
            </div>

            <div className="lp-bento">
              {ROLES.map((r) => (
                <article key={r.role} className={`card ${r.wide ? "wide" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatar(r.seed)}
                        alt={r.name}
                        className="w-9 h-9 border border-white/15 object-cover shrink-0"
                      />
                      <div>
                        <h3 className="text-sm font-medium text-white tracking-tight">{r.role}</h3>
                        <div className="text-[11px] font-mono text-[#2373F4] font-semibold mt-0.5">{r.name} · {r.dept}</div>
                      </div>
                    </div>
                    {/* Animated Lottie character badge */}
                    <div className="lp-card-lottie-badge shrink-0">
                      <LottiePlayer src={r.lottie} className="w-10 h-10" loop autoplay />
                    </div>
                  </div>

                  <p className="mt-3.5 text-xs leading-relaxed text-slate-300 flex-1">{r.desc}</p>

                  <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-1.5 items-center">
                    {r.tools.map((tool) => (
                      <span key={tool} className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#0a0a0a] border border-white/10 text-slate-300">
                        <BrandMark name={tool} showName={true} />
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Integration Catalog Matrix */}
        <section id="integrations" className="lp-section" aria-label="Integration Catalog">
          <div className="lp-container">
            <div className="lp-head-split">
              <div>
                <p className="eyebrow">Connected Apps</p>
                <h2 className="lp-h2">
                  Works with the tools you love.
                </h2>
              </div>
              <p className="lp-sub">
                Connect your GitHub, Slack, Stripe, Google Workspace, and Canva in two clicks with zero code.
              </p>
            </div>

            <LandingIntegrationGrid />
          </div>
        </section>

        {/* Security & Cryptographic Ledger */}
        <section id="security" className="lp-section alt" aria-labelledby="sec-title">
          <div className="lp-container">
            <div className="lp-head-split">
              <div>
                <p className="eyebrow">Safety & Control</p>
                <h2 id="sec-title" className="lp-h2">
                  You always hold the keys.
                </h2>
              </div>
              <p className="lp-sub">
                You stay in the driver&apos;s seat at all times. Big actions wait for your approval, and every step is clearly recorded.
              </p>
            </div>

            <div className="lp-sec">
              {SECURITY.map((s, i) => (
                <div key={s.title} className="lp-sec-item">
                  <span className="n">{String(i + 1).padStart(2, "0")} / SPEC</span>
                  <div className="my-3">{GLYPHS[i]}</div>
                  <h3 className="text-base font-normal text-white">{s.title}</h3>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>

            {/* Audit Ledger Terminal */}
            <div className="lp-term lp-mono">
              <div className="lp-term-head">
                <span>audit.ledger — verified</span>
                <span>tenant: solo-founder</span>
              </div>
              <div className="lp-term-body">
                {[
                  { t: "09:41:02", a: "cto.sarah", m: "github.pull_request.review #142 (pass)", s: "signed", c: "ok" },
                  { t: "09:41:19", a: "cfo.alex", m: "stripe.payout.create $12,400", s: "awaiting founder", c: "wait" },
                  { t: "09:42:07", a: "cos.jordan", m: "slack.post #leadership daily-brief", s: "signed", c: "ok" },
                  { t: "09:42:44", a: "devops.kai", m: "vercel.deploy production/v2.4", s: "signed", c: "ok" },
                ].map((l, i) => (
                  <div key={i} className="lp-term-line">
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

        {/* FAQ Accordion */}
        <section id="faq" className="lp-section" aria-labelledby="faq-title">
          <div className="lp-container lp-faq">
            <div>
              <p className="eyebrow">Questions</p>
              <h2 id="faq-title" className="lp-h2">
                Frequently asked.
              </h2>
            </div>
            <div>
              {FAQ.map((f, i) => (
                <details key={f.q} id={`faq-${i}`}>
                  <summary>{f.q}<span className="lp-plus" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Swiss CTA Banner */}
        <section className="lp-section" style={{ padding: "4rem 0" }} aria-labelledby="cta-title">
          <div className="lp-container">
            <div className="lp-cta">
              <p className="eyebrow mb-3" style={{ justifyContent: "center" }}>Ready to scale?</p>
              <h2 id="cta-title" style={{ marginTop: 8 }}>
                Ship like a 50-person company.
                <br /><span className="lp-accent-text">All by yourself.</span>
              </h2>
              <p className="lp-lead mx-auto" style={{ marginTop: 12, textAlign: "center" }}>
                Set up your AI team in under five minutes. Start free today.
              </p>
              <div className="lp-hero-actions justify-center" style={{ marginTop: 24 }}>
                <Link href="/signup" className="button button--primary lp-btn-lg" id="cta-primary">
                  Try for Free <Arrow />
                </Link>
                <Link href="/login" className="button button--outline lp-btn-lg" id="cta-signin">
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Swiss Footer */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div>
              <Link href="/" className="lp-brand">
                <LlouraLogoMark className="w-5 h-5 shrink-0" />
                <span className="font-medium tracking-tight">Lloura</span>
              </Link>
              <p style={{ marginTop: 14, maxWidth: 280, color: "var(--swiss-text)", fontSize: "0.8125rem", lineHeight: 1.6 }}>
                The autonomous AI workforce operating system for solo founders.
              </p>
            </div>
            <div>
              <h4>Product</h4>
              <ul>
                <li><a href="#comparison">Why Solo</a></li>
                <li><a href="#dashboard">Dashboard</a></li>
                <li><a href="#workflow">Workflows</a></li>
                <li><a href="#employees">Employees</a></li>
              </ul>
            </div>
            <div>
              <h4>Integrations</h4>
              <ul>
                <li><a href="#integrations">18+ Native Tools</a></li>
                <li><a href="#security">Founder Gates</a></li>
                <li><a href="#security">Token Encryption</a></li>
              </ul>
            </div>
            <div>
              <h4>Account</h4>
              <ul>
                <li><Link href="/login">Sign in</Link></li>
                <li><Link href="/signup">Get started</Link></li>
                <li><a href="#faq">FAQ</a></li>
              </ul>
            </div>
          </div>
          <div className="lp-footer-bottom lp-mono">
            <span>© 2026 Lloura AI Inc. All rights reserved.</span>
            <span>Minimalism & Swiss Style · Pitched Black & Lloura Blue</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
