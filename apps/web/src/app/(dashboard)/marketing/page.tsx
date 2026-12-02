"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api, getApiBaseUrl } from "@/lib/api";

type EmailStep = {
  stepNumber: number;
  delayDays: number;
  subject: string;
  body: string;
  status?: string;
  gmailDraftId?: string;
  gmailMessageId?: string;
  sentAt?: string;
};

type Prospect = {
  id: string;
  companyName: string;
  domain: string;
  websiteUrl?: string;
  description?: string;
  industry?: string;
  contactName?: string;
  contactRole?: string;
  email?: string;
  emailStatus: "VERIFIED_MX" | "FOUND_ON_SITE" | "UNVERIFIED" | "NONE";
  mxProvider?: string;
  linkedinUrl?: string;
  xHandle?: string;
  techSignals?: string[];
  fitScore: number;
  fitReason?: string;
  outreachStatus: string;
  emailSequence?: EmailStep[];
  hubspotContactId?: string;
  lastReplySnippet?: string;
};

const EMAIL_BADGE: Record<string, string> = {
  VERIFIED_MX: "bg-emerald-50 text-emerald-800 border-emerald-200",
  FOUND_ON_SITE: "bg-blue-50 text-blue-800 border-blue-200",
  UNVERIFIED: "bg-amber-50 text-amber-800 border-amber-200",
  NONE: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

const OUTREACH_BADGE: Record<string, string> = {
  REPLIED_HOT: "bg-emerald-600 text-white border-emerald-600",
  BOOKED: "bg-emerald-700 text-white border-emerald-700",
  REPLIED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  SENT: "bg-blue-600 text-white border-blue-600",
  DRAFTED: "bg-blue-50 text-blue-800 border-blue-200",
  SEQUENCED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  ENRICHED: "bg-zinc-100 text-zinc-700 border-zinc-200",
  NEW: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

export default function CmoGrowthStudioPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id || "";

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const [cmo, setCmo] = useState<{ id: string; name: string; role: string; status: string } | null>(null);
  const [channels, setChannels] = useState({
    gmail: false,
    hubspot: false,
    x: false,
    linkedin: false,
    calendar: false,
    slack: false,
  });
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<any | null>(null);
  const [prospects, setProspects] = useState<Prospect[]>([]);

  // Form inputs (Explee-style launch bar)
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [icpQuery, setIcpQuery] = useState("");
  const [bookingUrl, setBookingUrl] = useState("");
  const [maxLeads, setMaxLeads] = useState(8);

  // Manual prospect adder
  const [showAddLead, setShowAddLead] = useState(false);
  const [manualDomain, setManualDomain] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualContact, setManualContact] = useState("");

  // Prospect selection & sequence drawer
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedProspectId, setExpandedProspectId] = useState<string | null>(null);
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editingEmailVal, setEditingEmailVal] = useState("");

  // Social post editor
  const [xPostText, setXPostText] = useState("");
  const [linkedinPostText, setLinkedinPostText] = useState("");

  const syncSocialDrafts = (camp: any) => {
    const drafts: any[] = Array.isArray(camp?.socialDrafts) ? camp.socialDrafts : [];
    const xDraft = drafts.find((d) => d.platform === "x");
    const liDraft = drafts.find((d) => d.platform === "linkedin");
    if (xDraft?.content) setXPostText(xDraft.content);
    if (liDraft?.content) setLinkedinPostText(liDraft.content);
  };

  const loadOverview = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const data = await api.getMarketingOverview(companyId);
      setCmo(data.cmo);
      setChannels(data.connectedChannels);
      setCampaigns(data.campaigns || []);
      setActiveCampaign(data.activeCampaign || null);
      setProspects(data.prospects || []);
      if (data.activeCampaign) {
        setWebsiteUrl(data.activeCampaign.websiteUrl || data.company?.websiteUrl || "");
        setIcpQuery(data.activeCampaign.icpQuery || "");
        setBookingUrl(data.activeCampaign.bookingUrl || "");
        syncSocialDrafts(data.activeCampaign);
      } else if (data.company?.websiteUrl) {
        setWebsiteUrl(data.company.websiteUrl);
      }
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not load CMO Growth Studio." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadCampaign = async (campId: string) => {
    if (!companyId) return;
    setBusyAction("switch");
    try {
      const res = await api.getMarketingCampaign(companyId, campId);
      setActiveCampaign(res.campaign);
      setProspects(res.prospects || []);
      setWebsiteUrl(res.campaign.websiteUrl || "");
      setIcpQuery(res.campaign.icpQuery || "");
      setBookingUrl(res.campaign.bookingUrl || "");
      setSelectedIds([]);
      syncSocialDrafts(res.campaign);
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to load campaign." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAnalyzeDomain = async () => {
    if (!companyId) return;
    setBanner(null);
    setBusyAction("analyze");
    try {
      const res = await api.analyzeMarketingSite(companyId, {
        websiteUrl: websiteUrl.trim() || undefined,
        bookingUrl: bookingUrl.trim() || undefined,
      });
      setActiveCampaign(res.campaign);
      setProspects([]);
      setCampaigns((prev) => [res.campaign, ...prev.filter((c) => c.id !== res.campaign.id)]);
      if (res.analysis?.suggestedIcpQueries?.[0] && !icpQuery.trim()) {
        setIcpQuery(res.analysis.suggestedIcpQueries[0]);
      }
      syncSocialDrafts(res.campaign);
      setBanner({
        type: "success",
        text: `Analyzed ${websiteUrl.trim() || "your workspace"} — extracted ICP, buyer personas, and ready-to-publish X & LinkedIn drafts.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Domain analysis failed." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAutopilot = async () => {
    if (!companyId) return;
    setBanner(null);
    setBusyAction("autopilot");
    try {
      const res = await api.runMarketingAutopilot(companyId, {
        websiteUrl: websiteUrl.trim() || undefined,
        icpQuery: icpQuery.trim() || undefined,
        bookingUrl: bookingUrl.trim() || undefined,
        maxLeads,
        autoDraftGmail: channels.gmail,
        autoSyncHubspot: channels.hubspot,
      });
      setActiveCampaign(res.campaign);
      setProspects(res.prospects || []);
      setCampaigns((prev) => [res.campaign, ...prev.filter((c) => c.id !== res.campaign.id)]);
      syncSocialDrafts(res.campaign);
      const parts = [
        `Found ${res.prospects.length} live prospects`,
        `${res.campaign.stats?.emailsVerified || 0} verified emails`,
        `${res.campaign.stats?.sequencesReady || 0} personalized sequences`,
      ];
      if (res.gmailSummary?.succeeded) parts.push(`${res.gmailSummary.succeeded} Gmail drafts created`);
      if (res.hubspotSummary?.succeeded) parts.push(`${res.hubspotSummary.succeeded} synced to HubSpot`);
      setBanner({ type: "success", text: `CMO Autopilot finished: ${parts.join(" · ")}.` });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Autopilot failed." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDiscoverProspects = async (overrideQuery?: string) => {
    if (!companyId) return;
    const query = (overrideQuery ?? icpQuery).trim();
    if (query.length < 3) {
      setBanner({ type: "error", text: "Describe your target audience in plain English first (e.g. 'B2B AI SaaS startups in Europe')." });
      return;
    }
    setIcpQuery(query);
    setBanner(null);
    setBusyAction("discover");
    try {
      let campId = activeCampaign?.id;
      if (!campId) {
        const analyzed = await api.analyzeMarketingSite(companyId, { websiteUrl: websiteUrl.trim() || undefined });
        setActiveCampaign(analyzed.campaign);
        campId = analyzed.campaign.id;
      }
      const res = await api.discoverMarketingProspects(companyId, campId, { icpQuery: query, maxLeads });
      await loadCampaign(campId);
      setBanner({
        type: "success",
        text: `Discovered & verified ${res.prospects.length} live companies (${res.stats?.emailsVerified || 0} with verified email + DNS MX check).`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Prospect discovery failed." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !activeCampaign?.id) return;
    setBusyAction("add_lead");
    setBanner(null);
    try {
      const res = await api.addMarketingProspect(companyId, activeCampaign.id, {
        websiteUrl: manualDomain.trim() || undefined,
        email: manualEmail.trim() || undefined,
        contactName: manualContact.trim() || undefined,
      });
      setProspects((prev) => [res.prospect, ...prev]);
      setManualDomain("");
      setManualEmail("");
      setManualContact("");
      setShowAddLead(false);
      setBanner({ type: "success", text: `Added & enriched ${res.prospect.companyName} (${res.prospect.email || res.prospect.domain}).` });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not add lead." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveInlineEmail = async (prospectId: string) => {
    if (!companyId || !activeCampaign?.id) return;
    try {
      const res = await api.updateMarketingProspect(companyId, activeCampaign.id, prospectId, { email: editingEmailVal });
      setProspects((prev) => prev.map((p) => (p.id === prospectId ? res.prospect : p)));
      setEditingEmailId(null);
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to update email." });
    }
  };

  const handleGenerateSequences = async (onlyIds?: string[]) => {
    if (!companyId || !activeCampaign?.id) return;
    setBusyAction("sequences");
    setBanner(null);
    try {
      const res = await api.generateMarketingSequences(companyId, activeCampaign.id, {
        prospectIds: onlyIds?.length ? onlyIds : selectedIds.length ? selectedIds : undefined,
        bookingUrl: bookingUrl.trim() || undefined,
      });
      await loadCampaign(activeCampaign.id);
      setBanner({ type: "success", text: `Generated personalized 3-step cold email sequences for ${res.prospects.length} prospect(s).` });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Sequence generation failed." });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExecuteAction = async (
    action: "draft_gmail" | "send_gmail" | "sync_hubspot" | "publish_social" | "scan_replies",
    extra?: { platform?: "x" | "linkedin"; content?: string; prospectIds?: string[] }
  ) => {
    if (!companyId || !activeCampaign?.id) return;
    if (action === "send_gmail") {
      const targetCount = (extra?.prospectIds?.length || selectedIds.length || prospects.filter((p) => p.email).length);
      const ok = window.confirm(
        `Send real cold outreach emails from your connected Gmail account to up to ${Math.min(targetCount, 10)} prospect(s) now?`
      );
      if (!ok) return;
    }

    setBusyAction(action + (extra?.platform || ""));
    setBanner(null);
    try {
      const res = await api.executeMarketingAction(companyId, activeCampaign.id, {
        action,
        prospectIds: extra?.prospectIds?.length ? extra.prospectIds : selectedIds.length ? selectedIds : undefined,
        platform: extra?.platform,
        content: extra?.content,
        bookingUrl: bookingUrl.trim() || undefined,
      });
      await loadCampaign(activeCampaign.id);
      if (action === "publish_social") {
        setBanner({
          type: "success",
          text: `Published live to ${extra?.platform?.toUpperCase()}${res.publishedUrl ? ` — ${res.publishedUrl}` : "!"}`,
        });
      } else if (action === "scan_replies") {
        setBanner({
          type: "info",
          text: `Scanned ${res.scannedMessages} Gmail messages: found ${res.matchedReplies?.length || 0} prospect replies.`,
        });
      } else {
        const label =
          action === "draft_gmail"
            ? "Created Gmail drafts"
            : action === "send_gmail"
            ? "Sent live Gmail outreach"
            : "Synced contacts to HubSpot";
        setBanner({ type: "success", text: `${label}: ${res.succeeded}/${res.total} succeeded.` });
      }
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || `Action ${action} failed.` });
    } finally {
      setBusyAction(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === prospects.length) setSelectedIds([]);
    else setSelectedIds(prospects.map((p) => p.id));
  };

  const analysis = activeCampaign?.analysis || {};
  const stats = activeCampaign?.stats || {
    prospectsFound: prospects.length,
    emailsVerified: prospects.filter((p) => p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE").length,
    sequencesReady: prospects.filter((p) => (p.emailSequence?.length || 0) > 0).length,
    draftsCreated: 0,
    emailsSent: 0,
    crmSynced: 0,
    hotReplies: 0,
  };

  if (!companyId) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold text-zinc-950">No Active Workspace</h1>
          <p className="text-sm text-zinc-500">Create or select a workspace first to launch your Autonomous CMO.</p>
          <Link href="/onboarding" className="inline-block px-5 py-2.5 rounded-full bg-zinc-950 text-white text-xs font-medium">
            Set up Workspace →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* ─── Header & Connected Channels Bar ─────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#2373F4]">
            <span className="w-2 h-2 rounded-full bg-[#2373F4]" />
            Autonomous CMO · {cmo ? `${cmo.name} (${cmo.role})` : "Outbound & Growth Engine"}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
            CMO Growth Studio
          </h1>
          <p className="text-sm text-zinc-500 max-w-2xl">
            Drop your website and describe your ideal customers in plain English. Your CMO scrapes live prospects, verifies domain MX deliverability, writes personalized cold email sequences, and executes outreach through Gmail, HubSpot, X, and LinkedIn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "gmail", label: "Gmail", ok: channels.gmail },
            { key: "hubspot", label: "HubSpot", ok: channels.hubspot },
            { key: "x", label: "X", ok: channels.x },
            { key: "linkedin", label: "LinkedIn", ok: channels.linkedin },
          ].map((ch) => (
            <Link
              key={ch.key}
              href="/integrations"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                ch.ok
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-white text-zinc-500 border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${ch.ok ? "bg-emerald-500" : "bg-zinc-300"}`} />
              {ch.label} {ch.ok ? "Live" : "+ Connect"}
            </Link>
          ))}
        </div>
      </div>

      {/* ─── Status Banner ───────────────────────────────────────────────────── */}
      {banner && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
            banner.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : banner.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-blue-50 text-blue-900 border-blue-200"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-current opacity-60 hover:opacity-100 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ─── Explee-Style Autopilot Launch Console ───────────────────────────── */}
      <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Campaign Launchpad
          </div>
          {campaigns.length > 1 && (
            <select
              value={activeCampaign?.id || ""}
              onChange={(e) => loadCampaign(e.target.value)}
              className="text-xs rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-zinc-800 focus:outline-none focus:border-[#2373F4]"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.stats?.prospectsFound || 0} leads)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">Your Website URL</label>
            <input
              type="text"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yourproduct.com"
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2373F4]"
            />
          </div>

          <div className="lg:col-span-5">
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
              Plain-English Target Customer Search (ICP)
            </label>
            <input
              type="text"
              value={icpQuery}
              onChange={(e) => setIcpQuery(e.target.value)}
              placeholder="e.g. B2B AI SaaS startups in Europe and US needing growth automation"
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2373F4]"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">Booking Link (Optional)</label>
            <input
              type="text"
              value={bookingUrl}
              onChange={(e) => setBookingUrl(e.target.value)}
              placeholder="https://cal.com/you/15min"
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2373F4]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Leads per search:</span>
            {[5, 8, 12].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMaxLeads(n)}
                className={`px-2.5 py-1 rounded-full border text-xs font-medium cursor-pointer ${
                  maxLeads === n ? "bg-zinc-950 text-white border-zinc-950" : "bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleAnalyzeDomain}
              className="px-4 py-2 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-50 text-xs font-medium text-zinc-800 cursor-pointer"
            >
              {busyAction === "analyze" ? "Analyzing Domain…" : "1. Analyze Domain & ICP"}
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => handleDiscoverProspects()}
              className="px-4 py-2 rounded-full border border-[#2373F4]/30 bg-[#2373F4]/10 hover:bg-[#2373F4]/15 disabled:opacity-50 text-xs font-semibold text-[#2373F4] cursor-pointer"
            >
              {busyAction === "discover" ? "Searching Live Web…" : "2. Find & Verify Leads"}
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleRunAutopilot}
              className="px-5 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              {busyAction === "autopilot" ? "Running Full CMO Autopilot…" : "Run Full CMO Autopilot →"}
            </button>
          </div>
        </div>
      </div>

      {/* ─── KPI Funnel Strip ────────────────────────────────────────────────── */}
      {activeCampaign && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: "Live Leads", value: stats.prospectsFound },
            { label: "Verified Emails", value: stats.emailsVerified },
            { label: "Sequences Ready", value: stats.sequencesReady },
            { label: "Gmail Drafts", value: stats.draftsCreated },
            { label: "Emails Sent", value: stats.emailsSent },
            { label: "HubSpot Synced", value: stats.crmSynced },
            { label: "Hot Replies", value: stats.hotReplies },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl bg-[#F5F5F3] border border-zinc-200/70 px-4 py-3">
              <div className="text-xl font-semibold text-zinc-950 tabular-nums">{m.value || 0}</div>
              <div className="text-[11px] font-medium text-zinc-500 mt-0.5">{m.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* ─── ICP & Positioning Brief + One-Click Search Chips ────────────────── */}
      {activeCampaign && analysis?.valueProposition && (
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Value Proposition</div>
              <p className="text-xs text-zinc-800 leading-relaxed">{analysis.valueProposition}</p>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Target Audience (ICP)</div>
              <p className="text-xs text-zinc-800 leading-relaxed">{analysis.targetAudience}</p>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Buyer Personas</div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {(analysis.buyerPersonas || []).map((bp: any, i: number) => (
                  <span key={i} className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F3] border border-zinc-200 text-zinc-800">
                    {bp.title}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {Array.isArray(analysis.suggestedIcpQueries) && analysis.suggestedIcpQueries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-100">
              <span className="text-[11px] font-semibold text-zinc-500">One-click prospect searches:</span>
              {analysis.suggestedIcpQueries.map((q: string, idx: number) => (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleDiscoverProspects(q)}
                  className="px-3 py-1 rounded-full text-[11px] font-medium bg-[#F2F7A0]/80 hover:bg-[#F2F7A0] border border-zinc-300/70 text-zinc-900 cursor-pointer transition-colors"
                >
                  ↗ {q}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Prospect Pipeline & Real Execution Toolbar ──────────────────────── */}
      {activeCampaign && (
        <div className="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                Prospects &amp; Personalized Sequences ({prospects.length})
              </h2>
              <p className="text-xs text-zinc-500">
                {selectedIds.length > 0
                  ? `${selectedIds.length} selected for bulk execution`
                  : "Select rows or execute across all verified prospects"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddLead((v) => !v)}
                className="px-3 py-1.5 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer"
              >
                + Add Lead
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || prospects.length === 0}
                onClick={() => handleGenerateSequences()}
                className="px-3.5 py-1.5 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 text-xs font-medium text-zinc-800 cursor-pointer"
              >
                {busyAction === "sequences" ? "Writing Sequences…" : "Write 3-Step Emails"}
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || prospects.length === 0}
                onClick={() => handleExecuteAction("draft_gmail")}
                className="px-3.5 py-1.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
              >
                {busyAction === "draft_gmail" ? "Creating Drafts…" : "Create Gmail Drafts"}
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || prospects.length === 0}
                onClick={() => handleExecuteAction("send_gmail")}
                className="px-3.5 py-1.5 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
              >
                {busyAction === "send_gmail" ? "Sending via Gmail…" : "Send Live via Gmail"}
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || prospects.length === 0}
                onClick={() => handleExecuteAction("sync_hubspot")}
                className="px-3 py-1.5 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 text-xs font-medium text-zinc-700 cursor-pointer"
              >
                {busyAction === "sync_hubspot" ? "Syncing CRM…" : "Sync HubSpot"}
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleExecuteAction("scan_replies")}
                className="px-3 py-1.5 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 text-xs font-medium text-zinc-700 cursor-pointer"
              >
                {busyAction === "scan_replies" ? "Scanning Inbox…" : "Scan Hot Replies"}
              </button>
              <a
                href={`${getApiBaseUrl()}/companies/${companyId}/marketing/campaigns/${activeCampaign.id}/export.csv`}
                className="px-3 py-1.5 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700"
              >
                Export CSV
              </a>
            </div>
          </div>

          {/* Inline Add Manual Lead Form */}
          {showAddLead && (
            <form onSubmit={handleAddManualLead} className="p-4 bg-[#F5F5F3] border-b border-zinc-200 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">Company Website / Domain</label>
                <input
                  type="text"
                  value={manualDomain}
                  onChange={(e) => setManualDomain(e.target.value)}
                  placeholder="https://acme.io"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-[#2373F4]"
                />
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">Contact Email (optional — auto-crawled)</label>
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="founder@acme.io"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-[#2373F4]"
                />
              </div>
              <div className="w-44">
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={manualContact}
                  onChange={(e) => setManualContact(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-[#2373F4]"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction === "add_lead"}
                className="px-4 py-1.5 rounded-full bg-zinc-950 text-white text-xs font-medium cursor-pointer"
              >
                {busyAction === "add_lead" ? "Crawling…" : "Add & Enrich"}
              </button>
            </form>
          )}

          {loading ? (
            <div className="p-12 text-center text-xs text-zinc-400">Loading campaign prospects…</div>
          ) : prospects.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-sm font-medium text-zinc-900">No prospects in this campaign yet</div>
              <p className="text-xs text-zinc-500">
                Enter a plain-English target description above and click <strong>Find &amp; Verify Leads</strong> or <strong>Run Full CMO Autopilot</strong>.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-100 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 bg-zinc-50/60">
                    <th className="py-3 px-4 w-8">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === prospects.length && prospects.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded border-zinc-300"
                      />
                    </th>
                    <th className="py-3 px-3">Account</th>
                    <th className="py-3 px-3">Email &amp; MX Verification</th>
                    <th className="py-3 px-3">ICP Fit</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Outreach Sequence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {prospects.map((p) => {
                    const isExpanded = expandedProspectId === p.id;
                    const seq = Array.isArray(p.emailSequence) ? p.emailSequence : [];
                    return (
                      <React.Fragment key={p.id}>
                        <tr className="hover:bg-zinc-50/70 transition-colors align-top">
                          <td className="py-3.5 px-4">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(p.id)}
                              onChange={() => toggleSelect(p.id)}
                              className="rounded border-zinc-300 mt-0.5"
                            />
                          </td>
                          <td className="py-3.5 px-3 max-w-[260px]">
                            <div className="font-semibold text-zinc-950">{p.companyName}</div>
                            <a
                              href={p.websiteUrl || `https://${p.domain}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-[#2373F4] hover:underline"
                            >
                              {p.domain}
                            </a>
                            {p.description && (
                              <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{p.description}</p>
                            )}
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {p.xHandle && <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">{p.xHandle}</span>}
                              {p.linkedinUrl && (
                                <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:underline">
                                  LinkedIn
                                </a>
                              )}
                              {(p.techSignals || []).slice(0, 3).map((t) => (
                                <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                                  {t}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            {editingEmailId === p.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="email"
                                  value={editingEmailVal}
                                  onChange={(e) => setEditingEmailVal(e.target.value)}
                                  placeholder="founder@domain.com"
                                  className="rounded-lg border border-zinc-300 px-2 py-1 text-xs w-44 focus:outline-none focus:border-[#2373F4]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineEmail(p.id)}
                                  className="px-2 py-1 rounded bg-zinc-950 text-white text-[11px] cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  <span className={p.email ? "font-mono text-zinc-900" : "text-zinc-400 italic"}>
                                    {p.email || "No public email"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingEmailId(p.id);
                                      setEditingEmailVal(p.email || "");
                                    }}
                                    className="text-[10px] text-[#2373F4] hover:underline cursor-pointer"
                                  >
                                    {p.email ? "edit" : "+ add"}
                                  </button>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${EMAIL_BADGE[p.emailStatus] || EMAIL_BADGE.NONE}`}>
                                    {p.emailStatus}
                                  </span>
                                  {p.mxProvider && (
                                    <span className="text-[10px] text-zinc-500">{p.mxProvider}</span>
                                  )}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 max-w-[220px]">
                            <div className="flex items-center gap-2">
                              <div className="w-14 h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                                <div className="h-full bg-[#2373F4] rounded-full" style={{ width: `${p.fitScore || 50}%` }} />
                              </div>
                              <span className="font-semibold text-zinc-900 tabular-nums">{p.fitScore}%</span>
                            </div>
                            {p.fitReason && <p className="text-[11px] text-zinc-500 mt-1">{p.fitReason}</p>}
                          </td>
                          <td className="py-3.5 px-3 space-y-1">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${OUTREACH_BADGE[p.outreachStatus] || OUTREACH_BADGE.ENRICHED}`}>
                              {p.outreachStatus}
                            </span>
                            {p.hubspotContactId && (
                              <div className="text-[10px] text-emerald-700 font-medium">✓ HubSpot CRM</div>
                            )}
                            {p.lastReplySnippet && (
                              <div className="text-[10px] text-zinc-600 bg-emerald-50 border border-emerald-200 rounded p-1.5 mt-1 max-w-[180px]">
                                Reply: &ldquo;{p.lastReplySnippet.slice(0, 90)}&rdquo;
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {seq.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => setExpandedProspectId(isExpanded ? null : p.id)}
                                className="px-3 py-1 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-800 cursor-pointer"
                              >
                                {isExpanded ? "Hide Emails" : `View ${seq.length} Emails`}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() => handleGenerateSequences([p.id])}
                                className="px-3 py-1 rounded-full border border-[#2373F4]/30 bg-[#2373F4]/5 hover:bg-[#2373F4]/10 text-[11px] font-medium text-[#2373F4] cursor-pointer"
                              >
                                Write Sequence
                              </button>
                            )}
                          </td>
                        </tr>

                        {isExpanded && seq.length > 0 && (
                          <tr className="bg-[#FAFAF8]">
                            <td colSpan={6} className="p-4 sm:p-5">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {seq.map((step) => (
                                  <div key={step.stepNumber} className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-semibold text-zinc-900">
                                        Step {step.stepNumber} · Day {step.delayDays}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 font-medium">
                                        {step.status || "READY"}
                                      </span>
                                    </div>
                                    <div className="text-xs font-semibold text-zinc-900">Subject: {step.subject}</div>
                                    <pre className="text-[11px] text-zinc-600 whitespace-pre-wrap font-sans leading-relaxed">
                                      {step.body}
                                    </pre>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── Social Launch Studio (Live X & LinkedIn Publishing) + Execution Log ─ */}
      {activeCampaign && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl border border-zinc-200/90 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-zinc-950">Social Launch Studio (Live Publish)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900">X (Twitter) Post</span>
                  <span className="text-[11px] text-zinc-400">{xPostText.length}/280</span>
                </div>
                <textarea
                  rows={5}
                  value={xPostText}
                  onChange={(e) => setXPostText(e.target.value)}
                  placeholder="Write or analyze domain to generate an X launch post…"
                  className="w-full rounded-lg border border-zinc-200 p-2.5 text-xs text-zinc-800 focus:outline-none focus:border-[#2373F4] resize-none"
                />
                <button
                  type="button"
                  disabled={Boolean(busyAction) || !xPostText.trim()}
                  onClick={() => handleExecuteAction("publish_social", { platform: "x", content: xPostText })}
                  className="w-full py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
                >
                  {busyAction === "publish_socialx" ? "Publishing to X…" : "Publish Live to X"}
                </button>
              </div>

              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900">LinkedIn Post</span>
                  <span className="text-[11px] text-zinc-400">{linkedinPostText.length} chars</span>
                </div>
                <textarea
                  rows={5}
                  value={linkedinPostText}
                  onChange={(e) => setLinkedinPostText(e.target.value)}
                  placeholder="Write or analyze domain to generate a LinkedIn post…"
                  className="w-full rounded-lg border border-zinc-200 p-2.5 text-xs text-zinc-800 focus:outline-none focus:border-[#2373F4] resize-none"
                />
                <button
                  type="button"
                  disabled={Boolean(busyAction) || !linkedinPostText.trim()}
                  onClick={() => handleExecuteAction("publish_social", { platform: "linkedin", content: linkedinPostText })}
                  className="w-full py-2 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
                >
                  {busyAction === "publish_sociallinkedin" ? "Publishing to LinkedIn…" : "Publish Live to LinkedIn"}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-zinc-200/90 bg-white p-5 space-y-3">
            <h2 className="text-base font-semibold text-zinc-950">CMO Execution Trace</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(Array.isArray(activeCampaign.executionLog) ? activeCampaign.executionLog : [])
                .slice()
                .reverse()
                .map((entry: any, i: number) => (
                  <div key={i} className="rounded-xl bg-[#F5F5F3] border border-zinc-200/60 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-semibold text-zinc-800">{entry.step}</span>
                      <span
                        className={`text-[10px] font-semibold ${
                          entry.status === "ERROR"
                            ? "text-rose-600"
                            : entry.status === "WARN"
                            ? "text-amber-600"
                            : "text-emerald-700"
                        }`}
                      >
                        {entry.status} · {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 leading-relaxed">{entry.detail}</p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
