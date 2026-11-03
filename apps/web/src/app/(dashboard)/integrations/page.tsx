"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ConnectedAccount } from "@/lib/api";
import { AppIcon } from "@/components/AppIcons";

const INTEGRATIONS_CATALOG = [
  // Engineering & Infrastructure
  { id: "github", name: "GitHub", category: "Engineering", description: "Read/write access to repos, pull requests, automated actions, and code reviews." },
  { id: "linear", name: "Linear", category: "Productivity", description: "Issue tracking, agile cycles, roadmap synchronization, and ticket creation." },
  { id: "jira", name: "Jira Software", category: "Productivity", description: "Sync enterprise agile boards, epic backlogs, and engineering sprint tickets." },
  { id: "vercel", name: "Vercel", category: "Engineering", description: "Trigger deployment previews, inspect build logs, and monitor edge domains." },
  { id: "sentry", name: "Sentry", category: "Engineering", description: "Auto-triage runtime error stack traces and create immediate bug reports." },
  { id: "e2b", name: "E2B Sandbox", category: "Engineering", description: "Isolated cloud microVM environments for safe, autonomous code execution." },

  // Communication & Support
  { id: "slack", name: "Slack", category: "Communication", description: "Real-time team messaging, interactive approval bots, and incident alerts." },
  { id: "gmail", name: "Gmail / Workspace", category: "Communication", description: "Customer inbox monitoring, draft email creation, and outbound broadcasts." },
  { id: "intercom", name: "Intercom", category: "Communication", description: "Handle Tier-1 customer support conversations and ticket routing." },
  { id: "hubspot", name: "HubSpot", category: "CRM", description: "Log sales conversations, qualify inbound leads, and sync deal pipeline stages." },

  // Social Media & Marketing (Requested)
  { id: "facebook", name: "Facebook Page", category: "Social Media", description: "Publish scheduled updates to company pages, reply to comments, and track reach." },
  { id: "instagram", name: "Instagram", category: "Social Media", description: "Publish visual carousel posts and Reels, track hashtag reach, and engage followers." },
  { id: "tiktok", name: "TikTok", category: "Social Media", description: "Upload short-form promotional videos, analyze watch-time, and track sound trends." },
  { id: "x", name: "X (Twitter)", category: "Social Media", description: "Publish real-time announcements, monitor brand mentions, and auto-reply." },
  { id: "youtube", name: "YouTube", category: "Social Media", description: "Publish video uploads, manage descriptions and tags, and track channel retention." },
  { id: "linkedin", name: "LinkedIn", category: "Social Media", description: "Publish executive thought leadership, post corporate updates, and monitor reach." },
  { id: "canva", name: "Canva", category: "Social Media", description: "Generate branded graphics, access design templates, and export promotional assets." },

  // Productivity & Data (Requested)
  { id: "gdrive", name: "Google Drive", category: "Productivity", description: "Index shared company documents, read research assets, and store generated files." },
  { id: "sheets", name: "Google Sheets", category: "Productivity", description: "Read tabular spreadsheets, sync financial models, and append metric logs." },
  { id: "notion", name: "Notion", category: "Productivity", description: "Index internal knowledge bases, product specs, and maintain organizational wikis." },
  { id: "calendar", name: "Google Calendar", category: "Productivity", description: "Schedule executive meetings, manage bookings, and coordinate availability." },
  { id: "stripe", name: "Stripe", category: "CRM", description: "Retrieve billing records, monitor subscription statuses, and issue refunds." },
];

const CATEGORY_TABS = [
  "All",
  "Social Media",
  "Productivity",
  "Communication",
  "Engineering",
  "CRM",
];

export default function IntegrationsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;
  const [connections, setConnections] = useState<ConnectedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [connectedBanner, setConnectedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const connectedProvider = urlParams.get("connected");
      if (connectedProvider) {
        setConnectedBanner(connectedProvider);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  useEffect(() => {
    async function load() {
      if (!companyId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await api.getIntegrations(companyId);
        setConnections(res.connections || []);
      } catch (err) {
        console.warn("Failed to fetch integrations:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [companyId, connectedBanner]);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const handleConnect = async (providerId: string, name: string) => {
    if (!companyId) {
      alert("Select a workspace before connecting an integration.");
      return;
    }
    setActionLoadingId(providerId);
    try {
      const res = await api.connectIntegration(companyId, providerId);
      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }
      alert(`Could not initiate OAuth for ${name}: no authorization URL returned.`);
    } catch (err: any) {
      alert(`Could not initiate OAuth for ${name}: ${err?.message || "Error"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDisconnect = async (connectionId: string, name: string) => {
    if (!companyId) return;
    if (!confirm(`Are you sure you want to disconnect ${name}?`)) return;
    setActionLoadingId(connectionId);
    try {
      await api.disconnectIntegration(companyId, connectionId);
      setConnections((prev) => prev.filter((c) => c.id !== connectionId));
    } catch (err: any) {
      alert(`Failed to disconnect ${name}: ${err?.message || "Error"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const activeConnectedAccountMap = useMemo(() => {
    return new Map(
      connections
        .filter((c) => c.status === "CONNECTED")
        .map((c) => [c.provider.toLowerCase(), c])
    );
  }, [connections]);

  const items = useMemo(() => {
    return INTEGRATIONS_CATALOG.map((item) => {
      const activeConn = activeConnectedAccountMap.get(item.id);
      return {
        ...item,
        connectionId: activeConn?.id,
        accountName: activeConn?.accountName,
        accountEmail: activeConn?.accountEmail,
        isConnected: Boolean(activeConn),
      };
    });
  }, [activeConnectedAccountMap]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });
  }, [items, search, selectedCategory]);

  const connectedApps = filteredItems.filter((i) => i.isConnected);
  const availableApps = filteredItems.filter((i) => !i.isConnected);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1500px] mx-auto space-y-6 font-sans antialiased text-slate-800">
      
      {/* ── Success Toast Banner ──────────────────────────────────────────────── */}
      {connectedBanner && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between rounded-2xl shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-600 rounded-full flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <div className="font-bold text-xs">Integration Connected Successfully</div>
              <div className="text-emerald-700 text-[11px] font-mono mt-0.5">
                <strong className="uppercase text-emerald-900">{connectedBanner}</strong> is now linked to {activeCompany?.name || "your workspace"}. Your AI employees can now use this tool.
              </div>
            </div>
          </div>
          <button
            onClick={() => setConnectedBanner(null)}
            className="text-emerald-600 hover:text-emerald-900 font-bold cursor-pointer text-xs p-1 rounded-lg"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Tool Integrations
            </h1>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-bold">
              {INTEGRATIONS_CATALOG.length} Available
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Connect external services to give your AI workforce live execution capability across engineering, social media, and operations.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            placeholder="Search integrations…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-4 pr-10 bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200/90 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all shadow-2xs"
          />
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-9 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* ── Category Filter Tabs ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORY_TABS.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              selectedCategory === cat
                ? "bg-slate-900 text-white shadow-2xs"
                : "bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* ── Active Workspace Connections ──────────────────────────────────────── */}
      {connectedApps.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active Workspace Connections ({connectedApps.length})</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">OAuth 2.0 PKCE • AES-256 Vault</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {connectedApps.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-5.5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                        <AppIcon provider={item.id} className="w-7 h-7" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{item.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{item.category}</div>
                      </div>
                    </div>

                    <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
                      CONNECTED
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed mt-3">
                    {item.description}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100 text-xs font-mono">
                  {item.accountName && (
                    <div className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100 truncate">
                      Account: <strong className="text-slate-800">{item.accountName}</strong>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[10px]">Permission: Read & Write</span>
                    <div className="flex items-center gap-3">
                      <button
                        disabled={actionLoadingId === item.id}
                        onClick={() => handleConnect(item.id, item.name)}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {actionLoadingId === item.id ? "Redirecting…" : "Reconnect"}
                      </button>
                      <button
                        disabled={actionLoadingId === (item.connectionId || item.id)}
                        onClick={() => handleDisconnect(item.connectionId || item.id, item.name)}
                        className="text-[11px] font-bold text-slate-400 hover:text-rose-600 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {actionLoadingId === (item.connectionId || item.id) ? "Disconnecting…" : "Disconnect"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Available Apps to Connect ─────────────────────────────────────────── */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Available Tools & Channels ({availableApps.length})
          </h2>
          <span className="text-[11px] font-mono text-slate-400">Ready to link</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-44 bg-white border border-slate-200/80 rounded-3xl animate-pulse shadow-xs" />
            ))}
          </div>
        ) : availableApps.length === 0 ? (
          <div className="p-12 text-center bg-white border border-slate-200/80 rounded-3xl text-slate-500 font-mono text-xs">
            No tools match the selected category or search filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {availableApps.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-5.5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                        <AppIcon provider={item.id} className="w-7 h-7" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{item.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{item.category}</div>
                      </div>
                    </div>

                    <button
                      disabled={actionLoadingId === item.id}
                      onClick={() => handleConnect(item.id, item.name)}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0 shadow-xs"
                    >
                      {actionLoadingId === item.id ? "Connecting…" : "+ Connect"}
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed mt-3">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
