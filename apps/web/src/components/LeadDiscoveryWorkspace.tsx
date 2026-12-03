"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

type PlatformId = "web" | "linkedin" | "instagram" | "facebook" | "x" | "tiktok" | "youtube";

const PLATFORMS: Array<{ id: PlatformId; label: string; short: string }> = [
  { id: "web", label: "Web", short: "Web" },
  { id: "linkedin", label: "LinkedIn", short: "LI" },
  { id: "instagram", label: "Instagram", short: "IG" },
  { id: "facebook", label: "Facebook", short: "FB" },
  { id: "x", label: "X", short: "X" },
  { id: "tiktok", label: "TikTok", short: "TT" },
  { id: "youtube", label: "YouTube", short: "YT" },
];

function EmailBadge({ status, mxProvider }: { status?: string; mxProvider?: string }) {
  if (status === "VERIFIED" || status === "VERIFIED_MX") {
    return (
      <span
        title={mxProvider ? `Mail server verified (${mxProvider})` : "Mail server MX verified"}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/80"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        Verified
      </span>
    );
  }
  if (status === "PUBLICLY_LISTED" || status === "FOUND_ON_SITE") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#2373F4]/10 text-[#2373F4] border border-[#2373F4]/20">
        <span className="w-1.5 h-1.5 rounded-full bg-[#2373F4]" />
        Publicly listed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-100 text-neutral-500">
      Unavailable
    </span>
  );
}

function PhoneBadge({ status }: { status?: string }) {
  if (status === "PUBLICLY_LISTED" || status === "VERIFIED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#2373F4]/10 text-[#2373F4]">
        Publicly listed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-100 text-neutral-500">
      Unavailable
    </span>
  );
}

interface LeadDiscoveryWorkspaceProps {
  companyId?: string;
  senderName?: string;
  onLeadCountChange?: (count: number) => void;
  onPrepareCallForLead?: (lead: any) => void;
}

export function LeadDiscoveryWorkspace({
  companyId,
  senderName,
  onLeadCountChange,
  onPrepareCallForLead,
}: LeadDiscoveryWorkspaceProps) {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Discovery query inputs
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "web",
    "linkedin",
    "instagram",
    "facebook",
    "x",
    "tiktok",
    "youtube",
  ]);
  const [lastStructuredFilters, setLastStructuredFilters] = useState<any>(null);
  const [savedSearches, setSavedSearches] = useState<any[]>([]);

  // CSV Import modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvListName, setCsvListName] = useState("Imported Leads");
  const [importingCsv, setImportingCsv] = useState(false);

  // Table filters
  const [searchFilter, setSearchFilter] = useState("");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [emailFilter, setEmailFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [minScore, setMinScore] = useState(0);
  const [savedOnly, setSavedOnly] = useState(false);

  // Selection & Profile Drawer
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeLead, setActiveLead] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [newTagInput, setNewTagInput] = useState("");
  const [savingLeadId, setSavingLeadId] = useState<string | null>(null);

  const loadLeads = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const [res, ssRes] = await Promise.all([
        api.getLlouraLeads(companyId),
        api.getLlouraSavedSearches(companyId).catch(() => ({ searches: [] })),
      ]);
      const list = res.leads || [];
      setLeads(list);
      setSavedSearches(ssRes.searches || []);
      onLeadCountChange?.(list.length);
      if (activeLead) {
        const refreshed = list.find((l) => l.id === activeLead.id);
        if (refreshed) setActiveLead(refreshed);
      }
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not load leads." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const togglePlatform = (id: PlatformId) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((p) => p !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || query.trim().length < 3) return;
    setSearching(true);
    setNotice(null);
    try {
      const res = await api.discoverLlouraLeads(companyId, {
        query: query.trim(),
        platforms: selectedPlatforms,
        location: location.trim() || undefined,
        maxLeads: 25,
      });
      setLastStructuredFilters(res.structuredFilters || null);
      const st = res.stats || {};
      setNotice({
        type: "ok",
        text: `Found ${st.totalFound || 0} real prospect(s) across ${selectedPlatforms.length} source(s) — ${st.verifiedEmails || 0} verified email(s), ${st.publiclyListedEmails || 0} publicly listed, ${st.leadsWithWebsiteProblems || 0} with website improvement opportunities.`,
      });
      await loadLeads();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Lead discovery failed. Please try refining your search." });
    } finally {
      setSearching(false);
    }
  };

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (savedOnly && !l.saved) return false;
      if (platformFilter !== "ALL" && !(l.discoveredPlatforms || []).includes(platformFilter)) return false;
      if (emailFilter !== "ALL" && l.emailStatus !== emailFilter) return false;
      if (statusFilter !== "ALL" && (l.leadStatus || "NEW") !== statusFilter) return false;
      if (minScore > 0 && Number(l.icpScore || 0) < minScore) return false;
      if (searchFilter.trim()) {
        const q = searchFilter.trim().toLowerCase();
        const hay = `${l.contactName || ""} ${l.companyName || ""} ${l.contactRole || ""} ${l.location || ""} ${l.email || ""} ${l.description || ""} ${(l.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, savedOnly, platformFilter, emailFilter, statusFilter, minScore, searchFilter]);

  const handleSaveCurrentSearch = async () => {
    if (!companyId || !query.trim()) return;
    await api.saveLlouraSearch(companyId, {
      name: query.trim().slice(0, 60),
      query: query.trim(),
      location: location.trim() || undefined,
      platforms: selectedPlatforms,
      structuredFilters: lastStructuredFilters || {},
      lastResultCount: leads.length,
    });
    setNotice({ type: "ok", text: "Search saved to your workspace." });
    await loadLeads();
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !csvText.trim()) return;
    setImportingCsv(true);
    setNotice(null);
    try {
      const res = await api.importLlouraLeadsCsv(companyId, {
        csvText: csvText.trim(),
        listName: csvListName.trim() || "Imported Leads",
      });
      setShowImportModal(false);
      setCsvText("");
      setNotice({
        type: "ok",
        text: `Imported ${res.imported} lead(s) (${res.verifiedEmails} MX-verified emails, ${res.skippedDuplicates} duplicate(s) skipped).`,
      });
      await loadLeads();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "CSV import failed." });
    } finally {
      setImportingCsv(false);
    }
  };

  const handleUpdateLeadStatus = async (lead: any, nextStatus: string) => {
    if (!companyId) return;
    await api.updateLlouraLead(companyId, lead.id, { leadStatus: nextStatus });
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, leadStatus: nextStatus } : l)));
    if (activeLead?.id === lead.id) setActiveLead({ ...activeLead, leadStatus: nextStatus });
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !activeLead || !newTagInput.trim()) return;
    const nextTags = [...new Set([...(activeLead.tags || []), newTagInput.trim()])];
    await api.updateLlouraLead(companyId, activeLead.id, { tags: nextTags });
    setLeads((prev) => prev.map((l) => (l.id === activeLead.id ? { ...l, tags: nextTags } : l)));
    setActiveLead({ ...activeLead, tags: nextTags });
    setNewTagInput("");
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredLeads.map((l) => l.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  };

  const handleToggleSave = async (lead: any) => {
    if (!companyId) return;
    setSavingLeadId(lead.id);
    try {
      await api.updateLlouraLead(companyId, lead.id, { saved: !lead.saved });
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, saved: !l.saved } : l)));
      if (activeLead?.id === lead.id) {
        setActiveLead({ ...activeLead, saved: !lead.saved });
      }
    } finally {
      setSavingLeadId(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!companyId || !activeLead) return;
    setSavingLeadId(activeLead.id);
    try {
      await api.updateLlouraLead(companyId, activeLead.id, { notes: editNotes });
      setLeads((prev) => prev.map((l) => (l.id === activeLead.id ? { ...l, notes: editNotes } : l)));
      setActiveLead({ ...activeLead, notes: editNotes });
      setNotice({ type: "ok", text: "Notes saved." });
    } finally {
      setSavingLeadId(null);
    }
  };

  const handleLaunchOutreach = async (targetIds: string[]) => {
    if (!companyId || targetIds.length === 0) return;
    setLaunching(true);
    setNotice(null);
    try {
      const res = await api.launchLlouraLeadOutreach(companyId, {
        leadIds: targetIds,
        senderName,
      });
      setNotice({
        type: "ok",
        text: `Personalised outreach drafted for ${res.recipientCount} lead(s) and sent to Approvals.${
          res.skippedNoEmail > 0 ? ` (${res.skippedNoEmail} skipped without a public email)` : ""
        }`,
      });
      setSelectedIds([]);
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not prepare outreach for selected leads." });
    } finally {
      setLaunching(false);
    }
  };

  const handleExportCsv = () => {
    const exportList = selectedIds.length > 0 ? filteredLeads.filter((l) => selectedIds.includes(l.id)) : filteredLeads;
    if (exportList.length === 0) return;

    const header = [
      "Name",
      "Business",
      "Job Title",
      "Location",
      "Website",
      "Email",
      "Email Status",
      "Phone",
      "Phone Status",
      "LinkedIn",
      "Instagram",
      "Facebook",
      "X",
      "TikTok",
      "YouTube",
      "Score",
      "Buying Signals",
      "Source Links",
    ];
    const rows = exportList.map((l) => {
      const sp = l.socialProfiles || {};
      return [
        l.contactName || "",
        l.companyName || "",
        l.contactRole || "",
        l.location || "",
        l.websiteUrl || "",
        l.email || "",
        l.emailStatus || "UNAVAILABLE",
        l.phone || "",
        l.phoneStatus || "UNAVAILABLE",
        sp.linkedin || "",
        sp.instagram || "",
        sp.facebook || "",
        sp.x || "",
        sp.tiktok || "",
        sp.youtube || "",
        String(l.icpScore || 0),
        (l.buyingSignals || []).join(" | "),
        (l.sourceLinks || []).map((s: any) => s.url).join(" | "),
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lloura-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Natural-Language Multi-Platform Search Card */}
      <form onSubmit={handleDiscover} className="bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Social Media &amp; Web Lead Discovery</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Describe your ideal customers in plain English. Lloura searches compliant public sources across the web and social platforms, deduplicates profiles, verifies email domains, and scores buying signals without ever fabricating contact details.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g. "Boutique fitness studios posting on Instagram and TikTok" or "B2B SaaS founders on LinkedIn and X"'
            className="lg:col-span-7 px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-white focus:border-[#2373F4] focus:outline-none"
          />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (optional, e.g. Austin, London)"
            className="lg:col-span-3 px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-white focus:border-[#2373F4] focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching || query.trim().length < 3}
            className="lg:col-span-2 py-2.5 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition-colors"
          >
            {searching ? "Searching…" : "Find leads"}
          </button>
        </div>

        {/* Platform Selector Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-neutral-400 mr-1">Sources:</span>
            {PLATFORMS.map((p) => {
              const active = selectedPlatforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlatform(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    active
                      ? "bg-[#2373F4]/10 text-[#2373F4] border-[#2373F4]/30"
                      : "bg-white text-neutral-500 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-neutral-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> Verified (MX)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2373F4]" /> Publicly listed
            </span>
            {query.trim().length >= 3 && (
              <button
                type="button"
                onClick={handleSaveCurrentSearch}
                className="text-[#2373F4] hover:underline font-medium cursor-pointer"
              >
                + Save search
              </button>
            )}
          </div>
        </div>

        {/* Parsed Structured Filters & Saved Searches */}
        {lastStructuredFilters && (
          <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-neutral-400">Structured filters:</span>
            <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
              Type: {lastStructuredFilters.businessType}
            </span>
            <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
              Location: {lastStructuredFilters.location}
            </span>
            {(lastStructuredFilters.websiteProblemsToCheck || []).map((wp: string, i: number) => (
              <span key={i} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                Audit: {wp}
              </span>
            ))}
          </div>
        )}

        {savedSearches.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-neutral-400 mr-1">Saved searches:</span>
            {savedSearches.slice(0, 6).map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700">
                <button
                  type="button"
                  onClick={() => {
                    setQuery(s.query);
                    if (s.location) setLocation(s.location);
                  }}
                  className="hover:text-neutral-950 cursor-pointer"
                >
                  {s.name}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!companyId) return;
                    await api.deleteLlouraSavedSearch(companyId, s.id);
                    await loadLeads();
                  }}
                  className="text-neutral-400 hover:text-rose-600 cursor-pointer ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </form>

      {/* Filter, Search, Export & Bulk Outreach Bar */}
      <div className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <input
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter leads by name, business, role, location…"
              className="px-3 py-1.5 text-xs rounded-lg border border-neutral-200 w-56 focus:border-neutral-900 focus:outline-none"
            />
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="ALL">All platforms</option>
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="ALL">All email states</option>
              <option value="VERIFIED">Verified email</option>
              <option value="PUBLICLY_LISTED">Publicly listed email</option>
              <option value="UNAVAILABLE">Email unavailable</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="ALL">All statuses</option>
              <option value="NEW">New</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="CONTACTED">Contacted</option>
              <option value="REPLIED">Replied</option>
              <option value="CONVERTED">Converted</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <select
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value={0}>Any score</option>
              <option value={60}>Score 60+</option>
              <option value={75}>Score 75+</option>
              <option value={85}>Score 85+</option>
            </select>
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                savedOnly ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              Saved only
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer"
            >
              Import CSV
            </button>
            <button
              type="button"
              disabled={filteredLeads.length === 0}
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40 text-xs font-medium text-neutral-700 cursor-pointer"
            >
              Export CSV
            </button>
            <button
              type="button"
              disabled={launching || selectedIds.length === 0}
              onClick={() => handleLaunchOutreach(selectedIds)}
              className="px-3.5 py-1.5 rounded-lg bg-[#2373F4] hover:bg-[#1a5fd1] disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
            >
              {launching ? "Drafting…" : `Launch outreach (${selectedIds.length})`}
            </button>
          </div>
        </div>

        {/* Clean Lead Table */}
        {loading ? (
          <div className="p-10 text-center text-xs text-neutral-400">Loading leads…</div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-12 text-center space-y-1.5">
            <div className="text-sm font-medium text-neutral-900">No leads match these filters</div>
            <p className="text-xs text-neutral-500">
              Describe your ideal customers in the search bar above to discover real prospects across the web and social platforms.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] text-neutral-400 bg-neutral-50/70">
                  <th className="py-3 pl-4 pr-2 w-8">
                    <input
                      type="checkbox"
                      checked={filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.includes(l.id))}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all leads"
                    />
                  </th>
                  <th className="py-3 px-3 font-medium">Prospect &amp; Business</th>
                  <th className="py-3 px-3 font-medium">Location</th>
                  <th className="py-3 px-3 font-medium">Email &amp; Phone</th>
                  <th className="py-3 px-3 font-medium">Profiles</th>
                  <th className="py-3 px-3 font-medium text-center">Score</th>
                  <th className="py-3 pl-3 pr-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredLeads.map((lead) => {
                  const sp = lead.socialProfiles || {};
                  const checked = selectedIds.includes(lead.id);
                  return (
                    <tr key={lead.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="py-3.5 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(lead.id)}
                          aria-label={`Select ${lead.companyName}`}
                        />
                      </td>
                      <td
                        className="py-3.5 px-3 align-top cursor-pointer"
                        onClick={() => {
                          setActiveLead(lead);
                          setEditNotes(lead.notes || "");
                        }}
                      >
                        <div className="font-semibold text-neutral-900">
                          {lead.contactName ? `${lead.contactName} · ${lead.companyName}` : lead.companyName}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {lead.contactRole || "Business contact"}
                          {lead.websiteUrl && (
                            <span className="text-neutral-400"> · {lead.domain || lead.websiteUrl.replace(/^https?:\/\//, "")}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top text-neutral-600 whitespace-nowrap">
                        {lead.location || <span className="text-neutral-400">Unavailable</span>}
                      </td>
                      <td className="py-3.5 px-3 align-top space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {lead.email ? (
                            <span className="font-mono text-[11px] text-neutral-800">{lead.email}</span>
                          ) : (
                            <span className="text-[11px] text-neutral-400">No public email</span>
                          )}
                          <EmailBadge status={lead.emailStatus} mxProvider={lead.mxProvider} />
                        </div>
                        {lead.phone && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-neutral-600">{lead.phone}</span>
                            <PhoneBadge status={lead.phoneStatus} />
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        <div className="flex flex-wrap gap-1">
                          {lead.websiteUrl && (
                            <a
                              href={lead.websiteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-1.5 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 text-[10px] font-medium text-neutral-700"
                            >
                              Web
                            </a>
                          )}
                          {PLATFORMS.filter((p) => p.id !== "web" && sp[p.id]).map((p) => (
                            <a
                              key={p.id}
                              href={sp[p.id]}
                              target="_blank"
                              rel="noreferrer"
                              className="px-1.5 py-0.5 rounded bg-[#2373F4]/10 hover:bg-[#2373F4]/20 text-[10px] font-medium text-[#2373F4]"
                            >
                              {p.short}
                            </a>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            (lead.icpScore || 0) >= 80
                              ? "bg-emerald-50 text-emerald-700"
                              : (lead.icpScore || 0) >= 65
                              ? "bg-[#2373F4]/10 text-[#2373F4]"
                              : "bg-neutral-100 text-neutral-600"
                          }`}
                        >
                          {lead.icpScore || 50}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          disabled={savingLeadId === lead.id}
                          onClick={() => handleToggleSave(lead)}
                          className={`text-xs font-medium cursor-pointer ${
                            lead.saved ? "text-amber-600" : "text-neutral-400 hover:text-neutral-800"
                          }`}
                          title={lead.saved ? "Saved lead" : "Save lead"}
                        >
                          {lead.saved ? "★ Saved" : "☆ Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLead(lead);
                            setEditNotes(lead.notes || "");
                          }}
                          className="text-xs font-medium text-neutral-700 hover:text-neutral-950 underline underline-offset-2 cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Prospect Profile Slide-Over Drawer */}
      {activeLead && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-neutral-900/25" onClick={() => setActiveLead(null)} />
          <aside className="relative w-full max-w-[480px] bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col">
            <div className="px-6 py-5 border-b border-neutral-100 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-neutral-900">{activeLead.companyName}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#2373F4]/10 text-[#2373F4]">
                    Score {activeLead.icpScore || 50}
                  </span>
                </div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {activeLead.contactName || "Contact not listed"}
                  {activeLead.contactRole ? ` · ${activeLead.contactRole}` : ""}
                  {activeLead.location ? ` · ${activeLead.location}` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveLead(null)}
                className="w-8 h-8 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {/* Contact Information & Verification Provenance */}
              <div className="rounded-xl border border-neutral-200/80 p-4 space-y-2.5 bg-[#FAF9F7]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Contact &amp; Verification
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Email</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-neutral-900">{activeLead.email || "Not publicly listed"}</span>
                    <EmailBadge status={activeLead.emailStatus} mxProvider={activeLead.mxProvider} />
                  </div>
                </div>
                {activeLead.mxProvider && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                    <span>Mail server</span>
                    <span>{activeLead.mxProvider}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Phone</span>
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-900">{activeLead.phone || "Not publicly listed"}</span>
                    <PhoneBadge status={activeLead.phoneStatus} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Website</span>
                  {activeLead.websiteUrl ? (
                    <a href={activeLead.websiteUrl} target="_blank" rel="noreferrer" className="text-[#2373F4] hover:underline truncate max-w-[240px]">
                      {activeLead.websiteUrl} ↗
                    </a>
                  ) : (
                    <span className="text-neutral-400">Unavailable</span>
                  )}
                </div>
              </div>

              {/* Social Profiles */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Social Profiles</div>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.filter((p) => p.id !== "web" && activeLead.socialProfiles?.[p.id]).length === 0 ? (
                    <span className="text-neutral-400">No social profiles linked yet.</span>
                  ) : (
                    PLATFORMS.filter((p) => p.id !== "web" && activeLead.socialProfiles?.[p.id]).map((p) => (
                      <a
                        key={p.id}
                        href={activeLead.socialProfiles[p.id]}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 font-medium"
                      >
                        {p.label} ↗
                      </a>
                    ))
                  )}
                </div>
              </div>

              {/* Lead Status & Tags */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Status &amp; Tags</span>
                  <select
                    value={activeLead.leadStatus || "NEW"}
                    onChange={(e) => handleUpdateLeadStatus(activeLead, e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-xs font-medium"
                  >
                    {["NEW", "QUALIFIED", "CONTACTED", "REPLIED", "CONVERTED", "ARCHIVED"].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(activeLead.tags || []).map((tag: string) => (
                    <span key={tag} className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[11px]">
                      #{tag}
                    </span>
                  ))}
                  <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
                    <input
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      placeholder="+ tag"
                      className="w-20 px-2 py-0.5 text-[11px] rounded-md border border-neutral-200"
                    />
                  </form>
                </div>
              </div>

              {/* AI Lead Summary & Website Audit Problems */}
              {(activeLead.aiLeadSummary || (activeLead.websiteProblems || []).length > 0) && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Website Audit &amp; Summary
                  </div>
                  {activeLead.aiLeadSummary && <p className="text-neutral-700 leading-relaxed">{activeLead.aiLeadSummary}</p>}
                  {(activeLead.websiteProblems || []).length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                        Detected Website Opportunities
                      </div>
                      {activeLead.websiteProblems.map((wp: string, i: number) => (
                        <div key={i} className="text-xs text-amber-900">
                          • {wp}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Qualification & Buying Signals */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Qualification &amp; Buying Signals
                </div>
                {activeLead.fitReason && <p className="text-neutral-700 leading-relaxed">{activeLead.fitReason}</p>}
                {(activeLead.buyingSignals || []).length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {activeLead.buyingSignals.map((sig: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-neutral-700">
                        <span className="text-[#2373F4] font-bold">•</span>
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Relevant Public Activity */}
              {(activeLead.relevantActivity || []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Relevant Public Activity
                  </div>
                  <div className="space-y-2">
                    {activeLead.relevantActivity.map((act: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/70 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold uppercase text-[10px] text-neutral-500">{act.platform}</span>
                          {act.url && (
                            <a href={act.url} target="_blank" rel="noreferrer" className="text-[11px] text-[#2373F4] hover:underline">
                              View source ↗
                            </a>
                          )}
                        </div>
                        <p className="text-neutral-700 leading-relaxed">{act.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Original Source Links */}
              {(activeLead.sourceLinks || []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Original Source Links
                  </div>
                  <div className="space-y-1.5">
                    {activeLead.sourceLinks.map((src: any, idx: number) => (
                      <a
                        key={idx}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-2.5 rounded-lg border border-neutral-200/80 hover:bg-neutral-50 truncate text-[#2373F4]"
                      >
                        <span className="uppercase text-[10px] font-semibold text-neutral-400 mr-2">{src.platform}</span>
                        {src.label || src.url} ↗
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Owner Notes */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Notes</div>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add notes about this prospect…"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs focus:border-neutral-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingLeadId === activeLead.id}
                  onClick={handleSaveNotes}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer"
                >
                  Save notes
                </button>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-neutral-100 bg-[#FAF9F7] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleToggleSave(activeLead)}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                {activeLead.saved ? "★ Saved" : "☆ Save lead"}
              </button>
              <div className="flex items-center gap-2">
                {onPrepareCallForLead && (
                  <button
                    type="button"
                    onClick={() => {
                      onPrepareCallForLead(activeLead);
                      setActiveLead(null);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
                  >
                    Prepare call
                  </button>
                )}
                <button
                  type="button"
                  disabled={launching || !activeLead.email}
                  onClick={() => handleLaunchOutreach([activeLead.id])}
                  className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
                  title={!activeLead.email ? "No publicly listed email available for this lead" : "Draft personalised outreach"}
                >
                  {launching ? "Drafting…" : "Launch outreach"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleImportCsv} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Import leads from CSV</h3>
              <button type="button" onClick={() => setShowImportModal(false)} className="text-neutral-400 cursor-pointer">
                ✕
              </button>
            </div>
            <p className="text-xs text-neutral-500">
              Upload or paste CSV rows with columns like <code className="bg-neutral-100 px-1 rounded">Business, Name, Email, Phone, Website, Location</code>. Duplicates are skipped and emails are MX-verified automatically.
            </p>
            <div className="flex items-center gap-3">
              <input
                value={csvListName}
                onChange={(e) => setCsvListName(e.target.value)}
                placeholder="List name"
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
              <label className="px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer">
                Choose .csv file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setCsvText(String(reader.result || ""));
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <textarea
              required
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"Business,Name,Email,Website,Location\nOakwood Dental,Dr. Sarah Chen,hello@oakwooddental.com,https://oakwooddental.com,Austin TX"}
              className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-neutral-200"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowImportModal(false)} className="px-4 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={importingCsv || !csvText.trim()} className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer">
                {importingCsv ? "Importing & verifying…" : "Import leads"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
