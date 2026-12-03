"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type AcqTab = "discovery" | "outreach" | "voice" | "research";

export default function AcquisitionPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tab, setTab] = useState<AcqTab>("discovery");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [campaign, setCampaign] = useState<any | null>(null);
  const [prospects, setProspects] = useState<any[]>([]);
  const [voiceCalls, setVoiceCalls] = useState<any[]>([]);
  const [connectedChannels, setConnectedChannels] = useState<any>({});
  const [researchResult, setResearchResult] = useState<{ brief: string; items: any[] } | null>(null);
  const [activeLinkedIn, setActiveLinkedIn] = useState<{ prospect: any; linkedin: any } | null>(null);

  // Forms
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [icpQuery, setIcpQuery] = useState("");
  const [manualLead, setManualLead] = useState({ companyName: "", contactName: "", email: "", websiteUrl: "" });

  const [callForm, setCallForm] = useState({
    prospectId: "",
    companyName: "",
    contactName: "",
    phoneNumber: "",
    objective: "Qualify interest and book a 15-minute product demo",
  });

  const [researchTopic, setResearchTopic] = useState("");
  const [meetingForm, setMeetingForm] = useState({
    title: "Discovery & Demo Call",
    contactName: "",
    contactEmail: "",
    companyName: "",
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    durationMinutes: 30,
  });

  const loadData = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const [mkt, callsRes] = await Promise.all([
        api.getMarketingOverview(companyId),
        api.getLlouraVoiceCalls(companyId),
      ]);
      setCampaign(mkt.activeCampaign || (mkt.campaigns || [])[0] || null);
      setProspects(mkt.prospects || []);
      setConnectedChannels(mkt.connectedChannels || {});
      setVoiceCalls(callsRes.calls || []);
      if (mkt.company?.websiteUrl && !websiteUrl) setWebsiteUrl(mkt.company.websiteUrl);
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load Acquisition workspace" });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ensureCampaignId = async (): Promise<string | null> => {
    if (campaign?.id) return campaign.id;
    if (!companyId) return null;
    const res = await api.analyzeMarketingSite(companyId, {
      websiteUrl: websiteUrl.trim() || undefined,
      campaignName: `${activeCompany?.name || "Lloura"} Acquisition Campaign`,
    });
    setCampaign(res.campaign);
    return res.campaign?.id || null;
  };

  const handleAnalyzeIcp = async () => {
    if (!companyId) return;
    setBusy("analyze");
    setBanner(null);
    try {
      const res = await api.analyzeMarketingSite(companyId, {
        websiteUrl: websiteUrl.trim() || undefined,
        campaignId: campaign?.id,
      });
      setCampaign(res.campaign);
      setBanner({ type: "ok", text: "Ideal Customer Profile (ICP) analyzed and saved to campaign." });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "ICP analysis failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleDiscoverLeads = async () => {
    if (!companyId || !icpQuery.trim()) return;
    setBusy("discover");
    setBanner(null);
    try {
      const cid = await ensureCampaignId();
      if (!cid) throw new Error("Could not initialize acquisition campaign");
      const res = await api.discoverMarketingProspects(companyId, cid, {
        icpQuery: icpQuery.trim(),
        maxLeads: 10,
      });
      setBanner({
        type: "ok",
        text: `Discovered & enriched ${(res.prospects || []).length} prospects with DNS MX verification.`,
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Lead discovery failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleAddManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || (!manualLead.companyName.trim() && !manualLead.email.trim())) return;
    setBusy("add-lead");
    setBanner(null);
    try {
      const cid = await ensureCampaignId();
      if (!cid) throw new Error("Could not initialize campaign");
      await api.addMarketingProspect(companyId, cid, {
        companyName: manualLead.companyName.trim() || undefined,
        contactName: manualLead.contactName.trim() || undefined,
        email: manualLead.email.trim() || undefined,
        websiteUrl: manualLead.websiteUrl.trim() || undefined,
      });
      setManualLead({ companyName: "", contactName: "", email: "", websiteUrl: "" });
      setBanner({ type: "ok", text: "Prospect added and verified." });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to add prospect" });
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateSequences = async () => {
    if (!companyId || !campaign?.id) return;
    setBusy("sequences");
    setBanner(null);
    try {
      const res = await api.generateMarketingSequences(companyId, campaign.id);
      setBanner({
        type: "ok",
        text: `Generated personalized 3-step cold email sequences for ${(res.prospects || []).length} prospects.`,
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Sequence generation failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleRequestOutreachApproval = async () => {
    if (!companyId || !campaign?.id) return;
    setBusy("outreach-approval");
    setBanner(null);
    try {
      const res = await api.requestLlouraOutreachApproval(companyId, { campaignId: campaign.id });
      setBanner({
        type: "ok",
        text: `Queued Human-in-the-Loop approval for ${res.recipientCount} prospect email(s). Approve in Approvals to send live.`,
      });
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not queue outreach approval" });
    } finally {
      setBusy(null);
    }
  };

  const handleCampaignAction = async (action: "draft_gmail" | "sync_hubspot" | "scan_replies") => {
    if (!companyId || !campaign?.id) return;
    setBusy(action);
    setBanner(null);
    try {
      const res = await api.executeMarketingAction(companyId, campaign.id, { action });
      setBanner({ type: "ok", text: res?.message || `Action "${action}" completed.` });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || `Action "${action}" failed` });
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateLinkedIn = async (prospect: any) => {
    if (!companyId) return;
    setBusy(`li-${prospect.id}`);
    setBanner(null);
    try {
      const res = await api.generateLlouraLinkedInSequence(companyId, prospect.id);
      setActiveLinkedIn({ prospect: res.prospect || prospect, linkedin: res.linkedinSequence });
      setTab("outreach");
      setBanner({ type: "ok", text: `Generated LinkedIn connection note & DM sequence for ${prospect.companyName}.` });
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "LinkedIn prospecting generation failed" });
    } finally {
      setBusy(null);
    }
  };

  const handlePrepareVoiceCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !callForm.companyName.trim() || !callForm.phoneNumber.trim()) return;
    setBusy("prepare-call");
    setBanner(null);
    try {
      await api.prepareLlouraVoiceCall(companyId, {
        prospectId: callForm.prospectId || undefined,
        campaignId: campaign?.id,
        companyName: callForm.companyName.trim(),
        contactName: callForm.contactName.trim() || undefined,
        phoneNumber: callForm.phoneNumber.trim(),
        objective: callForm.objective.trim() || undefined,
      });
      setCallForm({
        prospectId: "",
        companyName: "",
        contactName: "",
        phoneNumber: "",
        objective: "Qualify interest and book a 15-minute product demo",
      });
      setBanner({
        type: "ok",
        text: "AI voice script & objection handlers prepared and queued in Approvals. Approve before dialing.",
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to prepare voice call" });
    } finally {
      setBusy(null);
    }
  };

  const handleRunMarketResearch = async () => {
    if (!companyId) return;
    setBusy("research");
    setBanner(null);
    try {
      const res = await api.runStudioMarketResearch(companyId, { focusTopic: researchTopic.trim() || undefined });
      setResearchResult({ brief: res.executiveBrief || "", items: res.items || [] });
      setBanner({ type: "ok", text: `Collected ${(res.items || []).length} live market & competitor signals.` });
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Market research failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !meetingForm.contactName.trim()) return;
    setBusy("meeting");
    setBanner(null);
    try {
      const res = await api.scheduleLlouraMeeting(companyId, {
        ...meetingForm,
        startTime: new Date(meetingForm.startTime).toISOString(),
      });
      setBanner({
        type: "ok",
        text: res.calendarLink
          ? "Meeting scheduled on Google Calendar and synced to your Sales Pipeline."
          : "Meeting logged and synced to your Sales Pipeline (connect Google Calendar in Integrations for auto-invites).",
      });
      setMeetingForm({ ...meetingForm, contactName: "", contactEmail: "", companyName: "" });
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not schedule meeting" });
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = () => {
    if (prospects.length === 0) return;
    const rows = [
      ["Company", "Contact", "Role", "Email", "Email Status", "ICP Score", "Outreach Status", "Website"],
      ...prospects.map((p) => [
        p.companyName || "",
        p.contactName || "",
        p.contactRole || "",
        p.email || "",
        p.emailStatus || "",
        String(p.icpScore || 0),
        p.outreachStatus || "",
        p.websiteUrl || "",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lloura-prospects.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1360px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600">Division 2</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">Customer Acquisition</h1>
          <p className="text-sm text-slate-500 mt-1">
            Market & competitor research, ICP lead discovery, cold email & LinkedIn outreach, AI cold calling, and meeting booking.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${
              connectedChannels.gmail ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-500 border-slate-200"
            }`}
          >
            Gmail: {connectedChannels.gmail ? "Connected" : "Not Connected"}
          </span>
          <Link
            href="/approvals"
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            Review Outreach Approvals →
          </Link>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 w-fit flex-wrap">
        {[
          { id: "discovery", label: `ICP & Lead Discovery (${prospects.length})` },
          { id: "outreach", label: "Cold Email & LinkedIn" },
          { id: "voice", label: `AI Cold Calling (${voiceCalls.length})` },
          { id: "research", label: "Market Research & Meetings" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as AcqTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              tab === t.id ? "bg-white text-slate-900 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ICP & LEAD DISCOVERY */}
      {tab === "discovery" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* ICP Discovery Bar */}
            <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">AI Business & Contact Discovery</h2>
                <button
                  disabled={busy === "analyze"}
                  onClick={handleAnalyzeIcp}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  {busy === "analyze" ? "Analyzing site..." : "Refresh ICP from Website"}
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  value={icpQuery}
                  onChange={(e) => setIcpQuery(e.target.value)}
                  placeholder='Describe your ideal customer (e.g. "B2B SaaS agencies in Austin with 10-50 employees")'
                  className="flex-1 px-3.5 py-2.5 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
                <button
                  disabled={busy === "discover" || !icpQuery.trim()}
                  onClick={handleDiscoverLeads}
                  className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer shrink-0"
                >
                  {busy === "discover" ? "Crawling & Verifying MX..." : "Discover Prospects"}
                </button>
              </div>
              {campaign?.icpSummary && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Active ICP: </span>
                  {campaign.icpSummary}
                </div>
              )}
            </div>

            {/* Quick Add Manual Prospect */}
            <form onSubmit={handleAddManualLead} className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl p-5 space-y-2.5 shadow-2xs">
              <h2 className="text-sm font-semibold text-slate-900">Add Lead Manually</h2>
              <input
                value={manualLead.companyName}
                onChange={(e) => setManualLead({ ...manualLead, companyName: e.target.value })}
                placeholder="Company name"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={manualLead.contactName}
                  onChange={(e) => setManualLead({ ...manualLead, contactName: e.target.value })}
                  placeholder="Contact name"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                />
                <input
                  value={manualLead.email}
                  onChange={(e) => setManualLead({ ...manualLead, email: e.target.value })}
                  placeholder="name@company.com"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <button
                type="submit"
                disabled={busy === "add-lead"}
                className="w-full py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium cursor-pointer"
              >
                {busy === "add-lead" ? "Adding..." : "+ Add & Verify Lead"}
              </button>
            </form>
          </div>

          {/* Enriched Prospects Table */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Enriched Prospects ({prospects.length})</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={exportCsv}
                  disabled={prospects.length === 0}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer disabled:opacity-40"
                >
                  Export CSV
                </button>
                <button
                  onClick={() => setTab("outreach")}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                >
                  Build Outreach Sequences →
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading prospects...</div>
            ) : prospects.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No leads discovered yet</div>
                <p className="text-xs text-slate-500">
                  Enter an ICP query above to crawl real businesses, extract contact emails, and verify DNS MX deliverability.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/70">
                      <th className="py-2.5 px-4 font-medium">Business & Contact</th>
                      <th className="py-2.5 px-4 font-medium">Email & MX</th>
                      <th className="py-2.5 px-4 font-medium">ICP Fit</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {prospects.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{p.companyName}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.contactName || "Decision Maker"} {p.contactRole ? `· ${p.contactRole}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 font-mono text-[11px]">{p.email || "—"}</div>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded ${
                              p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {p.emailStatus || "UNVERIFIED"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900">{p.icpScore || 70}%</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            {p.outreachStatus || "DISCOVERED"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            disabled={busy === `li-${p.id}`}
                            onClick={() => handleGenerateLinkedIn(p)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-medium cursor-pointer"
                          >
                            {busy === `li-${p.id}` ? "..." : "LinkedIn DM"}
                          </button>
                          <button
                            onClick={() => {
                              setCallForm({
                                ...callForm,
                                prospectId: p.id,
                                companyName: p.companyName || "",
                                contactName: p.contactName || "",
                              });
                              setTab("voice");
                            }}
                            className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-medium cursor-pointer"
                          >
                            AI Call
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COLD EMAIL & LINKEDIN OUTREACH */}
      {tab === "outreach" && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Automated Cold Email & Follow-Up Sequences</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lloura personalizes 3-step emails for every prospect. Sending requires explicit owner approval in Approvals.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                disabled={busy === "sequences" || !campaign?.id}
                onClick={handleGenerateSequences}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer"
              >
                {busy === "sequences" ? "Drafting..." : "1. Generate 3-Step Sequences"}
              </button>
              <button
                disabled={busy === "draft_gmail" || !campaign?.id}
                onClick={() => handleCampaignAction("draft_gmail")}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer"
              >
                Save Gmail Drafts
              </button>
              <button
                disabled={busy === "outreach-approval" || !campaign?.id}
                onClick={handleRequestOutreachApproval}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "outreach-approval" ? "Queuing..." : "2. Request Approval to Send"}
              </button>
              <button
                disabled={busy === "scan_replies" || !campaign?.id}
                onClick={() => handleCampaignAction("scan_replies")}
                className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium cursor-pointer"
              >
                Scan Replies
              </button>
            </div>
          </div>

          {/* LinkedIn Prospecting Panel */}
          {activeLinkedIn && (
            <div className="bg-sky-50/60 border border-sky-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                    LinkedIn Prospecting Kit
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900 mt-1">
                    {activeLinkedIn.prospect?.contactName || activeLinkedIn.prospect?.companyName} ({activeLinkedIn.prospect?.companyName})
                  </h3>
                </div>
                <button onClick={() => setActiveLinkedIn(null)} className="text-xs text-slate-500 cursor-pointer">
                  ✕ Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {[
                  { title: "Step 1 · Connection Note (<300 chars)", body: activeLinkedIn.linkedin?.connectionNote },
                  { title: "Step 2 · First DM (After Accept)", body: activeLinkedIn.linkedin?.firstDm },
                  { title: "Step 3 · Follow-Up DM (Day 4)", body: activeLinkedIn.linkedin?.followUpDm },
                ].map((step) => (
                  <div key={step.title} className="bg-white rounded-lg border border-sky-200/70 p-3.5 space-y-2">
                    <div className="font-semibold text-slate-800">{step.title}</div>
                    <p className="text-slate-600 whitespace-pre-wrap">{step.body}</p>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(step.body || "");
                        setBanner({ type: "ok", text: `Copied ${step.title}.` });
                      }}
                      className="text-[11px] font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
                    >
                      Copy message
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cold Email Sequences List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {prospects.filter((p) => (p.emailSequence || []).length > 0).length === 0 ? (
              <div className="md:col-span-2 p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No email sequences generated yet</div>
                <p className="text-xs text-slate-500">
                  Discover prospects in Tab 1, then click “1. Generate 3-Step Sequences” to write personalized outreach.
                </p>
              </div>
            ) : (
              prospects
                .filter((p) => (p.emailSequence || []).length > 0)
                .map((p) => {
                  const firstStep = p.emailSequence[0];
                  return (
                    <div key={p.id} className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-900">{p.companyName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{p.email || "No email"}</div>
                        </div>
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {p.emailSequence.length} steps · {p.outreachStatus}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-xs space-y-1">
                        <div className="font-semibold text-slate-800">Subject: {firstStep?.subject}</div>
                        <p className="text-slate-600 whitespace-pre-wrap line-clamp-4">{firstStep?.body}</p>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AI COLD CALLING & VOICE AGENTS */}
      {tab === "voice" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handlePrepareVoiceCall} className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 space-y-3.5 shadow-2xs h-fit">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Prepare AI Voice Cold Call</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lloura drafts a custom call script and objection handlers, then pauses in Approvals until you authorize dialing.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Prospect Company *</label>
              <input
                required
                value={callForm.companyName}
                onChange={(e) => setCallForm({ ...callForm, companyName: e.target.value })}
                placeholder="e.g. Summit Dental Group"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Contact Name</label>
                <input
                  value={callForm.contactName}
                  onChange={(e) => setCallForm({ ...callForm, contactName: e.target.value })}
                  placeholder="Dr. Sarah Chen"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number *</label>
                <input
                  required
                  value={callForm.phoneNumber}
                  onChange={(e) => setCallForm({ ...callForm, phoneNumber: e.target.value })}
                  placeholder="+1 512 555 0199"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Call Objective</label>
              <textarea
                rows={2}
                value={callForm.objective}
                onChange={(e) => setCallForm({ ...callForm, objective: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <button
              type="submit"
              disabled={busy === "prepare-call"}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "prepare-call" ? "Generating Voice Script..." : "Prepare Call & Request Approval"}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {voiceCalls.length === 0 ? (
              <div className="p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No AI voice calls prepared yet</div>
                <p className="text-xs text-slate-500">
                  Create a voice call script on the left — approved calls dial via Vapi (when configured) or run structured AI call rehearsal and create a Sales Pipeline deal.
                </p>
              </div>
            ) : (
              voiceCalls.map((call) => (
                <div key={call.id} className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{call.companyName}</span>
                        <span className="text-xs text-slate-500">{call.contactName} · {call.phoneNumber}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{call.objective}</p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                        call.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700"
                          : call.status === "WAITING_APPROVAL"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {call.status}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-700 whitespace-pre-wrap">
                    <span className="font-semibold text-slate-900 block mb-1">Opening Script:</span>
                    {call.callScript || call.script}
                  </div>
                  {call.transcript && (
                    <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/70 text-xs text-emerald-900 whitespace-pre-wrap">
                      <span className="font-semibold block mb-1">Call Outcome ({call.disposition}):</span>
                      {call.transcript}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MARKET RESEARCH & MEETINGS */}
      {tab === "research" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Market & Competitor Research</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live intelligence scan across Reddit, Hacker News, and X to surface customer pain points and competitor weaknesses.
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={researchTopic}
                onChange={(e) => setResearchTopic(e.target.value)}
                placeholder="Optional topic or competitor name (leave blank to use Business Brain)"
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
              <button
                disabled={busy === "research"}
                onClick={handleRunMarketResearch}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "research" ? "Scanning Live..." : "Run Research"}
              </button>
            </div>
            {researchResult && (
              <div className="space-y-3 pt-2">
                <div className="p-3.5 rounded-lg bg-indigo-50/60 border border-indigo-200/70 text-xs text-slate-800 whitespace-pre-wrap">
                  {researchResult.brief}
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {researchResult.items.map((it: any, i: number) => (
                    <div key={it.id || i} className="p-3 rounded-lg border border-slate-200/70 text-xs">
                      <div className="font-semibold text-slate-900">{it.title}</div>
                      <p className="text-slate-600 mt-1">{it.summary || it.painPoint}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleScheduleMeeting} className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 space-y-3.5 shadow-2xs h-fit">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Schedule Sales Meeting</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Books directly into Google Calendar (when connected) and creates/updates the Sales Pipeline deal.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Meeting Title</label>
              <input
                required
                value={meetingForm.title}
                onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Prospect Name *</label>
                <input
                  required
                  value={meetingForm.contactName}
                  onChange={(e) => setMeetingForm({ ...meetingForm, contactName: e.target.value })}
                  placeholder="Alex Rivera"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Company</label>
                <input
                  value={meetingForm.companyName}
                  onChange={(e) => setMeetingForm({ ...meetingForm, companyName: e.target.value })}
                  placeholder="Rivera HVAC"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Attendee Email</label>
                <input
                  type="email"
                  value={meetingForm.contactEmail}
                  onChange={(e) => setMeetingForm({ ...meetingForm, contactEmail: e.target.value })}
                  placeholder="alex@riverahvac.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={meetingForm.startTime}
                  onChange={(e) => setMeetingForm({ ...meetingForm, startTime: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy === "meeting"}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "meeting" ? "Scheduling..." : "Book Meeting & Sync Pipeline"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
