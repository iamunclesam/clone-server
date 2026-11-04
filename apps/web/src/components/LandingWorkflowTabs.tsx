"use client";

import { useState } from "react";
import LottiePlayer from "./LottiePlayer";

/* Official brand marks (gilbarbara/logos via jsDelivr) */
const LOGO = (file: string) => `https://cdn.jsdelivr.net/gh/gilbarbara/logos/logos/${file}.svg`;

const BRAND: Record<string, { name: string; file?: string; invert?: boolean; wordmark?: boolean }> = {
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

function ToolBadge({ name }: { name: string }) {
  const b = BRAND[name];
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100/90 text-slate-700 border border-slate-200/80 shadow-xs">
      {b?.file ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={LOGO(b.file)}
          alt={`${name} icon`}
          className={`w-3.5 h-3.5 object-contain ${b.invert ? "dark-invert" : ""}`}
        />
      ) : (
        <span className="w-2 h-2 rounded-full bg-amber-500" />
      )}
      <span>{name}</span>
    </span>
  );
}

const WORKFLOW_TABS = [
  {
    id: "engineering",
    label: "Engineering & DevOps",
    badge: "CTO & DevOps",
    lottie: "/lottie/cto.json",
    operator: "Sarah Chen",
    role: "Chief Technology Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sarah&backgroundColor=transparent",
    mandate: "Automate sprint releases, triage production exceptions, and review pull requests.",
    tools: ["GitHub", "Linear", "Vercel", "Sentry", "E2B Sandbox"],
    steps: [
      { step: "01", tool: "Linear", action: "Pulls sprint blockers and synthesizes requirements spec", status: "Completed", icon: "✓" },
      { step: "02", tool: "E2B Sandbox", action: "Spins isolated cloud VM and validates test coverage proofs", status: "Verified", icon: "⚡" },
      { step: "03", tool: "GitHub", action: "Audits dependency tree and approves pull request #142", status: "Signed", icon: "🔒" },
      { step: "04", tool: "Vercel", action: "Production deployment pauses for explicit founder authorization", status: "Founder Gate", icon: "🛡️", gate: true },
    ],
  },
  {
    id: "marketing",
    label: "Marketing & Creative",
    badge: "CMO",
    lottie: "/lottie/cmo.json",
    operator: "Maya Patel",
    role: "Chief Marketing Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Maya&backgroundColor=transparent",
    mandate: "Orchestrate multi-channel launch campaigns, video assets, and audience growth.",
    tools: ["Canva", "YouTube", "TikTok", "X", "Slack"],
    steps: [
      { step: "01", tool: "Canva", action: "Generates launch graphics, banner templates, and social cards", status: "Rendered", icon: "🎨" },
      { step: "02", tool: "YouTube", action: "Uploads demo walkthrough video, generates chapter markers and tags", status: "Uploaded", icon: "🎬" },
      { step: "03", tool: "TikTok", action: "Schedules short-form video snippet with viral trend soundtrack", status: "Scheduled", icon: "📱" },
      { step: "04", tool: "X", action: "Announcement thread pauses for founder review before live broadcast", status: "Founder Gate", icon: "🛡️", gate: true },
    ],
  },
  {
    id: "operations",
    label: "Operations & Exec",
    badge: "COO & Chief of Staff",
    lottie: "/lottie/coo.json",
    operator: "David Vance",
    role: "Chief Operating Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=David&backgroundColor=transparent",
    mandate: "Ensure operational cadence, calendar synchronization, and document indexing.",
    tools: ["Slack", "Google Calendar", "Google Drive", "Notion"],
    steps: [
      { step: "01", tool: "Google Calendar", action: "Detects scheduling conflict and automatically reschedules sync", status: "Resolved", icon: "📅" },
      { step: "02", tool: "Google Drive", action: "Indexes company documents and updates vector knowledge base", status: "Indexed", icon: "📂" },
      { step: "03", tool: "Notion", action: "Reconciles quarterly OKRs and updates project milestones", status: "Synced", icon: "📝" },
      { step: "04", tool: "Slack", action: "Dispatches morning operational digest to #leadership channel", status: "Delivered", icon: "💬" },
    ],
  },
  {
    id: "finance",
    label: "Finance & Treasury",
    badge: "CFO",
    lottie: "/lottie/cfo.json",
    operator: "Alex Rivera",
    role: "Chief Financial Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Alex&backgroundColor=transparent",
    mandate: "Monitor cash runway, revenue streams, Stripe MRR, and treasury compliance.",
    tools: ["Stripe", "Google Sheets", "Slack"],
    steps: [
      { step: "01", tool: "Stripe", action: "Monitors daily subscription MRR, refunds, and churn metrics", status: "Audited", icon: "📈" },
      { step: "02", tool: "Google Sheets", action: "Refreshes financial model and updates runway forecast table", status: "Calculated", icon: "📊" },
      { step: "03", tool: "Stripe", action: "Transfer payout exceeding treasury limit awaits founder signature", status: "Founder Gate", icon: "🛡️", gate: true },
      { step: "04", tool: "Slack", action: "Transmits encrypted financial summary to founder direct message", status: "Encrypted", icon: "🔒" },
    ],
  },
];

export default function LandingWorkflowTabs() {
  const [activeTabId, setActiveTabId] = useState(WORKFLOW_TABS[0].id);
  const current = WORKFLOW_TABS.find((t) => t.id === activeTabId) || WORKFLOW_TABS[0];

  return (
    <div className="lp-workflow-interactive">
      {/* Tab Navigation Pill Bar */}
      <div className="lp-tab-bar" role="tablist" aria-label="Workflow department tabs">
        {WORKFLOW_TABS.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTabId(tab.id)}
              className={`lp-tab-btn ${isActive ? "active" : ""}`}
            >
              <span className="lp-tab-dot" />
              <span>{tab.label}</span>
              <span className="lp-tab-badge">{tab.badge}</span>
            </button>
          );
        })}
      </div>

      {/* Main Tab Stage */}
      <div className="lp-tab-stage">
        {/* Left Column: Operator Profile & Lottie Illustration */}
        <div className="lp-tab-card lp-tab-operator">
          <div className="lp-operator-header">
            <div className="lp-operator-meta">
              <span className="lp-status-pill">
                <span className="lp-pulse-dot" />
                Active Operator
              </span>
              <h3 className="lp-operator-name">{current.operator}</h3>
              <p className="lp-operator-role">{current.role}</p>
            </div>
            {/* Lottie Character Illustration */}
            <div className="lp-operator-lottie-wrap">
              <LottiePlayer
                src={current.lottie}
                className="w-24 h-24 sm:w-28 sm:h-28"
                loop
                autoplay
              />
            </div>
          </div>

          <div className="lp-operator-mandate">
            <span className="lp-mandate-label">Current Mandate</span>
            <p className="lp-mandate-text">“{current.mandate}”</p>
          </div>

          <div className="lp-operator-tools">
            <span className="lp-tools-label">Authenticated Tool Scopes</span>
            <div className="flex flex-wrap gap-2 mt-2">
              {current.tools.map((t) => (
                <ToolBadge key={t} name={t} />
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Real-time Execution Pipeline */}
        <div className="lp-tab-card lp-tab-execution">
          <div className="lp-exec-header">
            <span className="lp-exec-title">Cross-Tool Execution Pipeline</span>
            <span className="lp-exec-live-tag">Deterministic · Gated</span>
          </div>

          <div className="lp-exec-steps">
            {current.steps.map((s, idx) => (
              <div key={idx} className={`lp-exec-step ${s.gate ? "is-gate" : ""}`}>
                <div className="lp-exec-step-num">{s.step}</div>
                <div className="lp-exec-step-content">
                  <div className="lp-exec-step-top">
                    <span className="lp-exec-step-tool">{s.tool}</span>
                    <span className={`lp-exec-status ${s.gate ? "gate-chip" : "ok-chip"}`}>
                      {s.icon} {s.status}
                    </span>
                  </div>
                  <p className="lp-exec-step-action">{s.action}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

