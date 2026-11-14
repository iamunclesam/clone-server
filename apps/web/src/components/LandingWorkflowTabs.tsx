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
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#0a0a0a] text-slate-300 border border-white/10 rounded-none">
      {b?.file ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={LOGO(b.file)}
          alt={`${name} icon`}
          className="w-3.5 h-3.5 object-contain"
        />
      ) : (
        <span className="w-1.5 h-1.5 bg-[#2373F4]" />
      )}
      <span>{name}</span>
    </span>
  );
}

const WORKFLOW_TABS = [
  {
    id: "engineering",
    label: "Software & Coding",
    badge: "CTO & DevOps",
    lottie: "/lottie/cto.json",
    operator: "Sarah Chen",
    role: "Chief Technology Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Sarah&backgroundColor=transparent",
    mandate: "Find bugs, review code, and safely prepare updates for your customers.",
    tools: ["GitHub", "Linear", "Vercel", "Sentry", "E2B Sandbox"],
    steps: [
      { step: "01", tool: "Linear", action: "Scans open issues and summarizes what needs to be built", status: "Completed" },
      { step: "02", tool: "E2B Sandbox", action: "Tests code automatically in an isolated safe sandbox", status: "Verified" },
      { step: "03", tool: "GitHub", action: "Checks code quality and approves pull request #142", status: "Signed" },
      { step: "04", tool: "Vercel", action: "Pauses for your one-tap approval before deploying to customers", status: "Founder Gate", gate: true },
    ],
  },
  {
    id: "marketing",
    label: "Marketing & Growth",
    badge: "CMO",
    lottie: "/lottie/cmo.json",
    operator: "Maya Patel",
    role: "Chief Marketing Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Maya&backgroundColor=transparent",
    mandate: "Design graphics, publish demo videos, and grow your audience everywhere.",
    tools: ["Canva", "YouTube", "TikTok", "X", "Slack"],
    steps: [
      { step: "01", tool: "Canva", action: "Designs launch banners and social graphics in Canva", status: "Rendered" },
      { step: "02", tool: "YouTube", action: "Uploads demo video with chapters and tags to YouTube", status: "Uploaded" },
      { step: "03", tool: "TikTok", action: "Prepares short promotional video clips for TikTok", status: "Scheduled" },
      { step: "04", tool: "X", action: "Pauses for your one-tap approval before publishing the launch thread", status: "Founder Gate", gate: true },
    ],
  },
  {
    id: "operations",
    label: "Daily Operations",
    badge: "COO & Chief of Staff",
    lottie: "/lottie/coo.json",
    operator: "David Vance",
    role: "Chief Operating Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=David&backgroundColor=transparent",
    mandate: "Fix calendar conflicts, organize company files, and keep everyone in sync.",
    tools: ["Slack", "Google Calendar", "Google Drive", "Notion"],
    steps: [
      { step: "01", tool: "Google Calendar", action: "Resolves double-booked meetings on Google Calendar", status: "Resolved" },
      { step: "02", tool: "Google Drive", action: "Organizes Google Drive docs so you can find anything instantly", status: "Indexed" },
      { step: "03", tool: "Notion", action: "Updates company goals and project milestones in Notion", status: "Synced" },
      { step: "04", tool: "Slack", action: "Sends your quick morning briefing directly to Slack", status: "Delivered" },
    ],
  },
  {
    id: "finance",
    label: "Money & Accounting",
    badge: "CFO",
    lottie: "/lottie/cfo.json",
    operator: "Alex Rivera",
    role: "Chief Financial Officer",
    avatar: "https://api.dicebear.com/9.x/avataaars/svg?seed=Alex&backgroundColor=transparent",
    mandate: "Watch sales, monitor subscriptions, and protect your cash runway.",
    tools: ["Stripe", "Google Sheets", "Slack"],
    steps: [
      { step: "01", tool: "Stripe", action: "Checks today's Stripe revenue, new subscribers, and cancellations", status: "Audited" },
      { step: "02", tool: "Google Sheets", action: "Updates your financial forecast spreadsheet in Google Sheets", status: "Calculated" },
      { step: "03", tool: "Stripe", action: "Pauses for your one-tap approval before sending any large payout", status: "Founder Gate", gate: true },
      { step: "04", tool: "Slack", action: "Sends a private daily money recap straight to your Slack", status: "Delivered" },
    ],
  },
];

export default function LandingWorkflowTabs() {
  const [activeTabId, setActiveTabId] = useState(WORKFLOW_TABS[0].id);
  const current = WORKFLOW_TABS.find((t) => t.id === activeTabId) || WORKFLOW_TABS[0];

  return (
    <div className="lp-workflow-interactive">
      {/* Swiss Horizontal Tab Bar */}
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
        <div className="lp-tab-card">
          <div className="flex items-start justify-between pb-4 border-b border-white/10">
            <div>
              <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest font-semibold text-[#2373F4] border border-[#2373F4]/40 mb-2">
                ACTIVE OPERATOR
              </span>
              <h3 className="text-xl font-normal text-white tracking-tight">{current.operator}</h3>
              <p className="text-xs font-mono text-[#2373F4] mt-0.5">{current.role}</p>
            </div>
            {/* Lottie Character Illustration */}
            <div className="w-16 h-16 border border-white/15 bg-[#000000] flex items-center justify-center overflow-hidden shrink-0">
              <LottiePlayer
                src={current.lottie}
                className="w-14 h-14"
                loop
                autoplay
              />
            </div>
          </div>

          <div className="mt-5 p-3.5 bg-[#000000] border-l-2 border-l-[#2373F4] border-t border-r border-b border-white/10">
            <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-1">
              Current Mandate
            </span>
            <p className="text-xs text-slate-200 leading-relaxed">
              “{current.mandate}”
            </p>
          </div>

          <div className="mt-5">
            <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-2">
              Authenticated Tool Scopes
            </span>
            <div className="flex flex-wrap gap-1.5">
              {current.tools.map((t) => (
                <ToolBadge key={t} name={t} />
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Real-time Execution Pipeline */}
        <div className="lp-tab-card">
          <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
            <span className="text-xs font-mono uppercase tracking-widest text-white">
              Cross-Tool Execution Pipeline
            </span>
            <span className="text-[10.5px] font-mono text-[#2373F4] uppercase tracking-wider">
              Deterministic · Gated
            </span>
          </div>

          <div className="flex flex-col gap-2 mt-4">
            {current.steps.map((s, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 p-3 border transition-colors duration-200 ${
                  s.gate ? "bg-[#181005] border-amber-500/40" : "bg-[#000000] border-white/10"
                }`}
              >
                <div className="text-[11px] font-mono font-bold text-[#2373F4] pt-0.5">{s.step}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white uppercase tracking-wider">{s.tool}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 border ${
                        s.gate
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                          : "bg-white/[0.04] text-slate-300 border-white/10"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{s.action}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
