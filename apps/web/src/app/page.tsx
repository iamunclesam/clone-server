import Link from "next/link";
import LandingMotion from "@/components/LandingMotion";
import WorkflowMotionSvg from "@/components/WorkflowMotionSvg";
import SafetyMotionSvg from "@/components/SafetyMotionSvg";
import LandingIntegrationGrid from "@/components/LandingIntegrationGrid";
import HeroMatrixWaveRibbon from "@/components/HeroMatrixWaveRibbon";
import { LlouraLogoMark } from "@/components/LlouraLogo";
import "./landing.css";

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
  LinkedIn: { name: "LinkedIn", file: "linkedin-icon" },
  Figma: { name: "Figma", file: "figma" },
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

const LLOURA_CAPABILITIES = [
  {
    num: "01",
    dept: "Engineering",
    title: "Lloura can do engineering.",
    desc: "Reviews your code changes, catches bugs before users do, and gets your updates safely ready to ship.",
    tools: ["GitHub", "Linear", "Vercel"],
  },
  {
    num: "02",
    dept: "Marketing",
    title: "Lloura can do marketing & design.",
    desc: "Designs launch banners in Canva, publishes videos, and writes posts across your social channels.",
    tools: ["Canva", "YouTube", "X", "TikTok"],
  },
  {
    num: "03",
    dept: "Finance",
    title: "Lloura can do finance & cash flow.",
    desc: "Watches your Stripe sales, alerts you to cancellations, and shows exactly how long your cash will last.",
    tools: ["Stripe", "Google Sheets", "Slack"],
  },
  {
    num: "04",
    dept: "Operations",
    title: "Lloura can do daily operations.",
    desc: "Fixes double-bookings on Google Calendar, organizes messy company files, and prepares your morning briefing.",
    tools: ["Google Calendar", "Google Drive", "Notion"],
  },
  {
    num: "05",
    dept: "Founder Control",
    title: "Lloura always waits for your sign-off.",
    desc: "Big moves—like sending money, releasing software, or posting publicly—never happen without your one-tap approval.",
    tools: ["Slack", "Linear"],
  },
  {
    num: "06",
    dept: "Security",
    title: "Lloura keeps your data private.",
    desc: "Bank-grade encryption locks your accounts and private company data. Nothing is ever shared or used to train models.",
    tools: ["GitHub", "Stripe"],
  },
];

const ROLES = [
  {
    role: "Engineering",
    title: "Chief Technology Officer",
    desc: "Reviews your code, catches bugs early, and handles safe deployments around the clock.",
    tools: ["GitHub", "Linear", "Vercel"],
  },
  {
    role: "Marketing",
    title: "Chief Marketing Officer",
    desc: "Designs brand visuals, writes launch announcements, and grows your audience.",
    tools: ["Figma", "Canva", "X"],
  },
  {
    role: "Finance",
    title: "Chief Financial Officer",
    desc: "Monitors daily Stripe revenue, cuts wasted spend, and protects your cash runway.",
    tools: ["Stripe", "Google Sheets"],
  },
  {
    role: "Operations",
    title: "Chief Operating Officer",
    desc: "Answers customer emails, clears calendar conflicts, and runs daily admin tasks.",
    tools: ["Gmail", "Slack", "Google Drive"],
  },
];

const METRICS = [
  { value: "06", label: "Departments", desc: "Handled for you" },
  { value: "24/7", label: "Always On", desc: "Never stops working" },
  { value: "18+", label: "Tools", desc: "Plugs into your apps" },
  { value: "100%", label: "In Control", desc: "You approve big moves" },
];

const INTEGRATIONS = ["GitHub", "Slack", "Gmail", "Google Drive", "YouTube", "Google Sheets", "Linear", "Notion", "HubSpot", "Stripe", "Canva", "TikTok", "Instagram", "X", "Vercel", "Sentry", "E2B Sandbox"];

const SECURITY = [
  {
    step: "01",
    title: "One-Tap Sign Off",
    desc: "Big actions—like releasing code, paying money, or publishing a post—always pause and wait for your green light.",
  },
  {
    step: "02",
    title: "Bank-Grade Privacy",
    desc: "Your connected accounts and private company data are locked with top-tier encryption. Nothing is ever shared or trained on.",
  },
  {
    step: "03",
    title: "Full Visibility",
    desc: "A clear, plain-English record of every single action taken across your tools, so you always know what happened.",
  },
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
          <a href="#comparison" id="nav-comparison">Capabilities</a>
          <a href="#workflow" id="nav-workflow">Workflows</a>
          <a href="#employees" id="nav-employees">Team</a>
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
                Lloura runs your engineering, design, marketing, and operations — so you can build a big company by yourself.
              </p>

              <div className="lp-hero-actions">
                <Link href="/signup" className="button button--primary lp-btn-lg" id="hero-cta-primary">
                  Try for Free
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

        {/* What Lloura Can Do - Plain English Capabilities Grid */}
        <section id="comparison" className="lp-section" aria-labelledby="comparison-title">
          <div className="lp-container">
            <div className="lp-head-split mb-12">
              <div>
                <p className="eyebrow">Capabilities</p>
                <h2 id="comparison-title" className="lp-h2">
                  What Lloura can do.
                </h2>
              </div>
              <p className="lp-sub">
                Everything an entire company does — software, marketing, finance, and operations — run by you alone in plain English.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {LLOURA_CAPABILITIES.map((cap) => (
                <div
                  key={cap.num}
                  className="border border-white/10 hover:border-[#2373F4] bg-[#000000] p-6 sm:p-8 text-left transition-colors duration-200 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                      <span className="text-xs font-mono text-[#2373F4] font-semibold tracking-wider">
                        {cap.num} / CAPABILITY
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                        {cap.dept}
                      </span>
                    </div>

                    <h3 className="text-lg font-medium text-white mb-2 leading-snug group-hover:text-blue-100 transition-colors">
                      {cap.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mb-6">
                      {cap.desc}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex flex-wrap gap-1.5 items-center">
                    {cap.tools.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-[#0a0a0a] border border-white/10 text-slate-300"
                      >
                        <BrandMark name={t} showName={true} />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
       

        {/* Simplified "How It Works" Section with Animated Motion SVG */}
        <section id="workflow" className="lp-section" aria-labelledby="flow-title">
          <div className="lp-container">
            <div className="lp-head-split mb-12">
              <div>
                <p className="eyebrow">How It Works</p>
                <h2 id="flow-title" className="lp-h2">
                  How Lloura works.
                </h2>
              </div>
              <p className="lp-sub">
                Connect your tools, ask for what you need, and approve the big moves.
              </p>
            </div>

            <WorkflowMotionSvg />
          </div>
        </section>

        {/* Simplified Team Section */}
        <section id="employees" className="lp-section alt" aria-labelledby="roles-title">
          <div className="lp-container">
            <div className="lp-head-split mb-12">
              <div>
                <p className="eyebrow">Your Day-One Team</p>
                <h2 id="roles-title" className="lp-h2">
                  An entire team. Zero payroll.
                </h2>
              </div>
              <p className="lp-sub">
                No recruiting, no equity dilution, no salaries. Your company is staffed from day one:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {ROLES.map((r) => (
                <div
                  key={r.role}
                  className="border-t-2 border-t-white/20 hover:border-t-[#2373F4] bg-[#000000] p-6 text-left transition-colors duration-200 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-xs font-mono text-[#2373F4] font-semibold uppercase tracking-wider block mb-2">
                      {r.role}
                    </span>
                    <h3 className="text-base font-medium text-white mb-2 leading-snug">
                      {r.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-6">
                      {r.desc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-wrap gap-1.5 items-center">
                    {r.tools.map((tool) => (
                      <span
                        key={tool}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] bg-[#0a0a0a] border border-white/10 text-slate-300"
                      >
                        <BrandMark name={tool} showName={true} />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Integration Catalog Matrix */}
        <section id="integrations" className="lp-section" aria-label="Integration Catalog">
          <div className="lp-container">
            <div className="lp-head-split mb-12">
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

        {/* Safety & Control Section */}
        <section id="security" className="lp-section alt" aria-labelledby="sec-title">
          <div className="lp-container">
            <div className="lp-head-split mb-12">
              <div>
                <p className="eyebrow">Safety & Control</p>
                <h2 id="sec-title" className="lp-h2">
                  You always hold the keys.
                </h2>
              </div>
              <p className="lp-sub">
                Big decisions wait for your one-tap approval, and your company data stays 100% private and encrypted.
              </p>
            </div>

            {/* 3 Simple Plain English Safety Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              {SECURITY.map((s) => (
                <div
                  key={s.title}
                  className="border-t-2 border-t-white/20 hover:border-t-[#2373F4] bg-[#000000] p-6 text-left transition-colors duration-200"
                >
                  <span className="text-xs font-mono text-[#2373F4] font-semibold uppercase tracking-wider block mb-3">
                    {s.step} / GUARANTEE
                  </span>
                  <h3 className="text-lg font-medium text-white mb-2 leading-snug">
                    {s.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Animated Motion SVG Security Shield */}
            <SafetyMotionSvg />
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
