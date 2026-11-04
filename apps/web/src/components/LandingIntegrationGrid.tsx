"use client";

import { useState } from "react";

const LOGO = (file: string) => `https://cdn.jsdelivr.net/gh/gilbarbara/logos/logos/${file}.svg`;

interface ToolItem {
  name: string;
  category: "engineering" | "social" | "productivity" | "finance";
  categoryLabel: string;
  desc: string;
  file?: string;
  invert?: boolean;
  wordmark?: boolean;
}

const TOOLS: ToolItem[] = [
  { name: "GitHub", category: "engineering", categoryLabel: "Engineering", desc: "PR audits, branch commits, CI trigger & issue tracking", file: "github-icon", invert: true },
  { name: "Slack", category: "productivity", categoryLabel: "Productivity", desc: "Channel dispatches, alerts & interactive approval prompts", file: "slack-icon" },
  { name: "Google Drive", category: "productivity", categoryLabel: "Productivity", desc: "Company document indexing, asset storage & revisions", file: "google-drive" },
  { name: "YouTube", category: "social", categoryLabel: "Social Media", desc: "Video asset publishing, playlist curation & analytics", file: "youtube-icon" },
  { name: "Google Sheets", category: "finance", categoryLabel: "Finance & Ops", desc: "Tabular models, runway forecasts & ledger reconciliation", file: "google-sheets" },
  { name: "Gmail", category: "productivity", categoryLabel: "Productivity", desc: "Executive drafts, client correspondences & search", file: "google-gmail" },
  { name: "Linear", category: "engineering", categoryLabel: "Engineering", desc: "Sprint backlog prioritization, cycle epics & ticket specs", file: "linear-icon" },
  { name: "Notion", category: "productivity", categoryLabel: "Productivity", desc: "Company handbook, architecture docs & OKR databases", file: "notion-icon", invert: true },
  { name: "Stripe", category: "finance", categoryLabel: "Finance & Ops", desc: "MRR auditing, customer invoice tracking & payment gates", file: "stripe", wordmark: true },
  { name: "HubSpot", category: "finance", categoryLabel: "Finance & Ops", desc: "CRM pipeline management, lead triage & deal tracking", file: "hubspot", wordmark: true },
  { name: "Canva", category: "social", categoryLabel: "Social Media", desc: "Automated banner design, social card graphics & templates", file: "canva" },
  { name: "TikTok", category: "social", categoryLabel: "Social Media", desc: "Short-form video publishing, captions & trending metrics", file: "tiktok-icon", invert: true },
  { name: "Instagram", category: "social", categoryLabel: "Social Media", desc: "Feed storytelling, visual assets & audience engagements", file: "instagram-icon" },
  { name: "X", category: "social", categoryLabel: "Social Media", desc: "Public announcements, thread scheduling & sentiment sweeps", file: "twitter", invert: true },
  { name: "Vercel", category: "engineering", categoryLabel: "Engineering", desc: "Preview deployment builds, edge functions & domain routing", file: "vercel-icon", invert: true },
  { name: "Sentry", category: "engineering", categoryLabel: "Engineering", desc: "Exception monitoring, production crashes & stack trace triage", file: "sentry-icon" },
  { name: "Google Calendar", category: "productivity", categoryLabel: "Productivity", desc: "Meeting scheduling, calendar availability & sync", file: "google-calendar" },
  { name: "E2B Sandbox", category: "engineering", categoryLabel: "Engineering", desc: "Secure cloud sandboxes for executing untrusted agent code" },
];

const CATEGORIES = [
  { id: "all", label: "All Integrations (18)" },
  { id: "engineering", label: "Engineering & Dev" },
  { id: "social", label: "Marketing & Social" },
  { id: "productivity", label: "Productivity & Docs" },
  { id: "finance", label: "Finance & CRM" },
];

export default function LandingIntegrationGrid() {
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = activeCategory === "all"
    ? TOOLS
    : TOOLS.filter((t) => t.category === activeCategory);

  return (
    <div className="lp-tools-section">
      {/* Category Filter Pills */}
      <div className="lp-tools-filter-bar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`lp-tools-filter-btn ${activeCategory === cat.id ? "active" : ""}`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Grid of Tools */}
      <div className="lp-tools-grid">
        {filtered.map((tool) => (
          <div key={tool.name} className="lp-tool-card">
            <div className="lp-tool-card-top">
              <div className="lp-tool-icon-wrap">
                {tool.file ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={LOGO(tool.file)}
                    alt={`${tool.name} logo`}
                    className={`lp-tool-img ${tool.invert ? "dark-invert" : ""} ${tool.wordmark ? "is-wordmark" : ""}`}
                    loading="lazy"
                  />
                ) : (
                  <span className="lp-e2b">E2B</span>
                )}
              </div>
              <span className="lp-tool-category-badge">{tool.categoryLabel}</span>
            </div>
            <h4 className="lp-tool-name">{tool.name}</h4>
            <p className="lp-tool-desc">{tool.desc}</p>
            <div className="lp-tool-status">
              <span className="lp-tool-dot" />
              <span>OAuth 2.0 Ready</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

