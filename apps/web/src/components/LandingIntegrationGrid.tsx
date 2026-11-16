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
  { name: "GitHub", category: "engineering", categoryLabel: "Engineering", desc: "Review code, track issues, and ship updates safely.", file: "github-icon", invert: true },
  { name: "Stripe", category: "finance", categoryLabel: "Finance", desc: "Watch daily revenue and track customer payments.", file: "stripe", wordmark: true },
  { name: "Slack", category: "productivity", categoryLabel: "Productivity", desc: "Send quick alerts and get one-tap approval prompts.", file: "slack-icon" },
  { name: "Google Drive", category: "productivity", categoryLabel: "Productivity", desc: "Organize files and find company documents instantly.", file: "google-drive" },
  { name: "Figma", category: "social", categoryLabel: "Design", desc: "Access product designs, UI layouts, and brand assets.", file: "figma" },
  { name: "Canva", category: "social", categoryLabel: "Design", desc: "Create social media graphics and launch banners in minutes.", file: "canva" },
  { name: "Gmail", category: "productivity", categoryLabel: "Productivity", desc: "Draft customer replies and triage urgent messages.", file: "google-gmail" },
  { name: "Linear", category: "engineering", categoryLabel: "Engineering", desc: "Manage tasks, sprint backlogs, and product roadmaps.", file: "linear-icon" },
  { name: "Google Sheets", category: "finance", categoryLabel: "Finance", desc: "Track cash runway, revenue models, and expenses.", file: "google-sheets" },
  { name: "Notion", category: "productivity", categoryLabel: "Productivity", desc: "Keep company handbooks and internal notes organized.", file: "notion-icon", invert: true },
  { name: "YouTube", category: "social", categoryLabel: "Marketing", desc: "Publish demo videos and track audience engagement.", file: "youtube-icon" },
  { name: "HubSpot", category: "finance", categoryLabel: "Sales & CRM", desc: "Track prospective sales leads and customer deals.", file: "hubspot", wordmark: true },
  { name: "X", category: "social", categoryLabel: "Marketing", desc: "Post launch updates and schedule announcement threads.", file: "twitter", invert: true },
  { name: "Vercel", category: "engineering", categoryLabel: "Engineering", desc: "Deploy website updates and test preview links safely.", file: "vercel-icon", invert: true },
  { name: "Google Calendar", category: "productivity", categoryLabel: "Productivity", desc: "Schedule meetings and resolve double-bookings.", file: "google-calendar" },
  { name: "Sentry", category: "engineering", categoryLabel: "Engineering", desc: "Catch software bugs before your customers notice.", file: "sentry-icon" },
  { name: "TikTok", category: "social", categoryLabel: "Marketing", desc: "Share short video clips and monitor audience reach.", file: "tiktok-icon", invert: true },
  { name: "Instagram", category: "social", categoryLabel: "Marketing", desc: "Publish visual stories and product announcements.", file: "instagram-icon" },
];

const CATEGORIES = [
  { id: "all", label: "All Apps" },
  { id: "engineering", label: "Engineering" },
  { id: "social", label: "Marketing & Design" },
  { id: "productivity", label: "Productivity" },
  { id: "finance", label: "Finance & Sales" },
];

// Number of tools to show before expanding
const INITIAL_VISIBLE_COUNT = 8;

export default function LandingIntegrationGrid() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [showAll, setShowAll] = useState(false);

  const filtered = activeCategory === "all"
    ? TOOLS
    : TOOLS.filter((t) => t.category === activeCategory);

  const visibleTools = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE_COUNT);
  const hasMore = filtered.length > INITIAL_VISIBLE_COUNT;

  return (
    <div className="lp-tools-section">
      {/* Category Filter Bar */}
      <div className="lp-tools-filter-bar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setActiveCategory(cat.id);
              setShowAll(false);
            }}
            className={`lp-tools-filter-btn ${activeCategory === cat.id ? "active" : ""}`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Grid of Tools */}
      <div className="lp-tools-grid">
        {visibleTools.map((tool) => (
          <div key={tool.name} className="lp-tool-card">
            <div className="lp-tool-card-top">
              <div className="lp-tool-icon-wrap">
                {tool.file ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={LOGO(tool.file)}
                    alt={`${tool.name} logo`}
                    className={`lp-tool-img ${tool.wordmark ? "is-wordmark" : ""}`}
                    loading="lazy"
                  />
                ) : (
                  <span className="lp-e2b">APP</span>
                )}
              </div>
              <span className="lp-tool-category-badge">{tool.categoryLabel}</span>
            </div>
            <h4 className="lp-tool-name">{tool.name}</h4>
            <p className="lp-tool-desc">{tool.desc}</p>
            <div className="lp-tool-status">
              <span className="lp-tool-dot" />
              <span>Two-Click Connect</span>
            </div>
          </div>
        ))}
      </div>

      {/* Show All / Show Less Button */}
      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono uppercase tracking-wider text-white bg-[#0a0a0a] border border-white/20 hover:border-white hover:bg-white/[0.04] transition-all duration-200"
          >
            <span>{showAll ? "Show fewer apps" : `Show all ${filtered.length} apps`}</span>
            <svg
              className={`w-3.5 h-3.5 transition-transform duration-200 ${showAll ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
