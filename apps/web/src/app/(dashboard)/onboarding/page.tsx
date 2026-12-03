"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { LlouraLogoMark } from "@/components/LlouraLogo";

type PipelineStage = 0 | 1 | 2 | 3 | 4 | 5;
type ExplorerTab = "campaigns" | "competitors" | "leads" | "emails";

const MARKETS = [
  "United States",
  "United Kingdom",
  "Canada",
  "Europe",
  "Australia",
  "Global",
];

const STAGE_STEPS = [
  { num: 1, label: "Research business" },
  { num: 2, label: "Analyse competitors" },
  { num: 3, label: "Define audiences" },
  { num: 4, label: "Find leads" },
  { num: 5, label: "Draft outreach" },
];

function deriveBusinessNameFromUrl(rawUrl: string): string {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    const host = new URL(normalized).hostname.replace(/^www\./i, "");
    const base = host.split(".")[0] || "My Business";
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return "My Business";
  }
}

function getInitials(name?: string) {
  return (name || "DM")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function LlouraAutoOnboardingInner() {
  const router = useRouter();
  const { activeCompany, user, createCompany, refreshState, loading: authLoading } = useAuth();

  // Entry inputs
  const [websiteInput, setWebsiteInput] = useState("");
  const [businessNameInput, setBusinessNameInput] = useState("");
  const [market, setMarket] = useState("United States");
  const [hasStarted, setHasStarted] = useState(false);

  // Active workspace id (guaranteed even for brand-new accounts!)
  const [workingCompanyId, setWorkingCompanyId] = useState<string>("");

  // Live pipeline state
  const [currentStage, setCurrentStage] = useState<PipelineStage>(0);
  const [completedStage, setCompletedStage] = useState<PipelineStage>(0);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [activeTab, setActiveTab] = useState<ExplorerTab>("campaigns");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Results
  const [profile, setProfile] = useState<any>(null);
  const [competitors, setCompetitors] = useState<any[]>([]);
  const [segments, setSegments] = useState<any[]>([]);
  const [selectedSegmentIdx, setSelectedSegmentIdx] = useState(0);
  const [campaignId, setCampaignId] = useState<string>("");
  const [prospects, setProspects] = useState<any[]>([]);
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(null);

  // Email inline editor
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  // Custom audience modal
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customAudienceText, setCustomAudienceText] = useState("");
  const [addingCustom, setAddingCustom] = useState(false);

  // Launch state
  const [launching, setLaunching] = useState(false);

  const runTokenRef = useRef(0);

  useEffect(() => {
    if (activeCompany?.id && !workingCompanyId) {
      setWorkingCompanyId(activeCompany.id);
    }
    if (activeCompany?.websiteUrl && !websiteInput) {
      setWebsiteInput(activeCompany.websiteUrl);
    }
    if (activeCompany?.name && !businessNameInput) {
      setBusinessNameInput(activeCompany.name);
    }
  }, [activeCompany, workingCompanyId, websiteInput, businessNameInput]);

  const selectedProspect = prospects.find((p) => p.id === selectedProspectId) || prospects[0] || null;

  useEffect(() => {
    if (!selectedProspect) return;
    const step1 = (selectedProspect.emailSequence || [])[0];
    setEditSubject(step1?.subject || `Quick idea for ${selectedProspect.companyName}`);
    setEditBody(step1?.body || "");
  }, [selectedProspect?.id, selectedProspect?.emailSequence?.length]);

  const ensureCompanyId = async (urlVal: string): Promise<string> => {
    if (workingCompanyId) return workingCompanyId;
    if (activeCompany?.id) {
      setWorkingCompanyId(activeCompany.id);
      return activeCompany.id;
    }
    const name = businessNameInput.trim() || deriveBusinessNameFromUrl(urlVal);
    const created = await createCompany(name, "1-10", "SMB");
    setWorkingCompanyId(created.id);
    return created.id;
  };

  const handleStartAutomation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedUrl = websiteInput.trim();
    if (!cleanedUrl) {
      setError("Please enter your website link (for example: yourbusiness.com).");
      return;
    }

    const myRun = ++runTokenRef.current;
    setError(null);
    setNotice(null);
    setHasStarted(true);
    setProfile(null);
    setCompetitors([]);
    setSegments([]);
    setProspects([]);
    setSelectedProspectId(null);
    setCompletedStage(0);
    setCurrentStage(1);
    setActiveTab("campaigns");
    setStatusMessage("Connecting workspace and reading your website…");

    try {
      const cid = await ensureCompanyId(cleanedUrl);
      if (runTokenRef.current !== myRun) return;

      // Stage 1: Scrape website + LinkedIn + X/Twitter & understand business
      setStatusMessage(`Scraping ${cleanedUrl}, LinkedIn, and X / Twitter to research your business…`);
      const s1 = await api.autoSetupStage1Research(cid, {
        websiteUrl: cleanedUrl,
        country: market,
        businessName: businessNameInput.trim() || undefined,
      });
      if (runTokenRef.current !== myRun) return;
      setProfile(s1.profile);
      setCompletedStage(1);

      // Stage 2: Competitor analysis
      setCurrentStage(2);
      setStatusMessage("Exploring competitors and market positioning…");
      const s2 = await api.autoSetupStage2Competitors(cid);
      if (runTokenRef.current !== myRun) return;
      setCompetitors(s2.competitors || []);
      setCompletedStage(2);

      // Stage 3: Audience & Campaign segments
      setCurrentStage(3);
      setActiveTab("campaigns");
      setStatusMessage("Building target customer segments and campaigns…");
      const s3 = await api.autoSetupStage3Campaigns(cid);
      if (runTokenRef.current !== myRun) return;
      const segs = s3.segments || [];
      setSegments(segs);
      setSelectedSegmentIdx(0);
      const campId = s3.campaign?.id || "";
      setCampaignId(campId);
      setCompletedStage(3);

      // Stage 4: Discover real leads & enrich from LinkedIn + X/Twitter
      setCurrentStage(4);
      setActiveTab("leads");
      setStatusMessage("Searching the web, LinkedIn, and X for matching customers and decision makers…");
      const firstSeg = segs[0];
      const s4 = await api.autoSetupStage4Customers(cid, {
        campaignId: campId || undefined,
        segmentName: firstSeg?.name,
        icpQuery: firstSeg?.icpQuery || s1.profile?.idealCustomerProfile || "Growing businesses",
        maxLeads: 8,
      });
      if (runTokenRef.current !== myRun) return;
      const resolvedCampId = s4.campaignId || campId;
      setCampaignId(resolvedCampId);
      const found = s4.prospects || [];
      setProspects(found);
      if (found[0]) setSelectedProspectId(found[0].id);
      setCompletedStage(4);

      // Stage 5: Draft personalised outreach emails
      setCurrentStage(5);
      setActiveTab("emails");
      setStatusMessage("Writing personalised outreach emails for each decision maker…");
      if (resolvedCampId) {
        const s5 = await api.autoSetupStage5Emails(cid, {
          campaignId: resolvedCampId,
          senderName: user?.fullName || s1.profile?.companyName,
        });
        if (runTokenRef.current !== myRun) return;
        const enriched = s5.prospects || found;
        setProspects(enriched);
        if (enriched[0]) setSelectedProspectId(enriched[0].id);
      }

      setCompletedStage(5);
      setCurrentStage(0);
      setStatusMessage("All set — your business profile, leads, and outreach drafts are ready for review.");
      await refreshState().catch(() => null);
    } catch (err: any) {
      if (runTokenRef.current !== myRun) return;
      setError(err?.message || "We hit a snag while scanning your website. Please try again.");
      setCurrentStage(0);
      setStatusMessage("Setup paused — review the message below or retry.");
    }
  };

  const handleRunSegment = async (idx: number) => {
    const seg = segments[idx];
    const cid = workingCompanyId || activeCompany?.id;
    if (!seg || !cid || currentStage > 0) return;

    setSelectedSegmentIdx(idx);
    setError(null);
    setActiveTab("leads");
    setCurrentStage(4);
    setStatusMessage(`Finding potential customers for "${seg.name}"…`);

    try {
      const s4 = await api.autoSetupStage4Customers(cid, {
        campaignId: campaignId || undefined,
        segmentName: seg.name,
        icpQuery: seg.icpQuery || seg.name,
        maxLeads: 8,
      });
      const resolvedCampId = s4.campaignId || campaignId;
      setCampaignId(resolvedCampId);
      setProspects(s4.prospects || []);
      setCurrentStage(5);
      setActiveTab("emails");
      setStatusMessage("Writing personalised emails for new leads…");

      if (resolvedCampId) {
        const s5 = await api.autoSetupStage5Emails(cid, {
          campaignId: resolvedCampId,
          senderName: user?.fullName || profile?.companyName,
        });
        setProspects(s5.prospects || []);
        if (s5.prospects?.[0]) setSelectedProspectId(s5.prospects[0].id);
      }
      setCompletedStage(5);
      setStatusMessage(`Updated leads and emails for "${seg.name}".`);
    } catch (err: any) {
      setError(err?.message || "Could not fetch leads for this audience.");
    } finally {
      setCurrentStage(0);
    }
  };

  const handleCreateCustomAudience = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = workingCompanyId || activeCompany?.id;
    if (!cid || !customAudienceText.trim()) return;
    setAddingCustom(true);
    setError(null);
    try {
      const res = await api.autoSetupStage3Campaigns(cid, {
        customSegmentPrompt: customAudienceText.trim(),
      });
      if ((res.segments || []).length > 0) {
        setSegments((prev) => [...prev, ...res.segments]);
      }
      setCustomAudienceText("");
      setShowCustomModal(false);
      setActiveTab("campaigns");
    } catch (err: any) {
      setError(err?.message || "Could not create audience.");
    } finally {
      setAddingCustom(false);
    }
  };

  const handleSaveEmailEdit = async () => {
    const cid = workingCompanyId || activeCompany?.id;
    if (!cid || !campaignId || !selectedProspect) return;
    setSavingEmail(true);
    setNotice(null);
    try {
      const seq = Array.isArray(selectedProspect.emailSequence) ? [...selectedProspect.emailSequence] : [];
      if (seq.length > 0) {
        seq[0] = { ...seq[0], subject: editSubject, body: editBody };
      } else {
        seq.push({ step: 1, dayOffset: 0, subject: editSubject, body: editBody });
      }
      await api.updateMarketingProspect(cid, campaignId, selectedProspect.id, { emailSequence: seq });
      setProspects((prev) => prev.map((p) => (p.id === selectedProspect.id ? { ...p, emailSequence: seq } : p)));
      setNotice("Draft saved.");
    } catch (err: any) {
      setError(err?.message || "Could not save edits.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleQueueForApproval = async () => {
    const cid = workingCompanyId || activeCompany?.id;
    if (!cid) {
      router.push("/overview");
      return;
    }
    if (!campaignId) {
      router.push("/overview");
      return;
    }
    setLaunching(true);
    setError(null);
    try {
      await api.autoSetupLaunchOutreach(cid, { campaignId });
      await refreshState().catch(() => null);
      router.push("/approvals");
    } catch (err: any) {
      setError(err?.message || "Could not queue outreach for approval.");
    } finally {
      setLaunching(false);
    }
  };

  const handleChangeWebsite = () => {
    runTokenRef.current += 1;
    setHasStarted(false);
    setCurrentStage(0);
    setCompletedStage(0);
    setError(null);
    setNotice(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F7] text-xs text-neutral-500">
        Opening Lloura…
      </div>
    );
  }

  // ── SCREEN 1: SIMPLE LLOURA WEBSITE LINK ENTRY ─────────────────────────────
  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] text-neutral-900 flex flex-col font-sans">
        <header className="w-full max-w-[1040px] mx-auto px-6 py-7 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LlouraLogoMark className="w-7 h-7" />
            <span className="text-[16px] font-semibold tracking-tight text-neutral-900">Lloura</span>
          </div>
          {activeCompany?.onboardingCompleted && (
            <button
              type="button"
              onClick={() => router.push("/overview")}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              Return to Dashboard →
            </button>
          )}
        </header>

        <main className="flex-1 flex items-center justify-center px-6 pb-20">
          <div className="w-full max-w-[540px] space-y-7">
            <div className="space-y-2.5 text-center">
              <span className="inline-block text-[11px] font-medium px-3 py-1 rounded-full bg-[#2373F4]/10 text-[#2373F4]">
                Automatic Business Setup
              </span>
              <h1 className="text-3xl sm:text-[34px] font-semibold tracking-tight text-neutral-900">
                Start with your website link
              </h1>
              <p className="text-sm text-neutral-500 leading-relaxed max-w-md mx-auto">
                Enter your website and Lloura automatically researches your business, maps competitors, finds potential customers, and prepares your first outreach drafts for approval.
              </p>
            </div>

            {error && (
              <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form
              onSubmit={handleStartAutomation}
              className="bg-white border border-neutral-200/90 rounded-2xl p-7 shadow-2xs space-y-4"
            >
              <div>
                <label htmlFor="lloura-website-input" className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Website URL *
                </label>
                <input
                  id="lloura-website-input"
                  type="text"
                  autoFocus
                  value={websiteInput}
                  onChange={(e) => {
                    setWebsiteInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="yourbusiness.com"
                  className="w-full px-4 py-3 text-sm rounded-xl border border-neutral-200 bg-white focus:border-[#2373F4] focus:outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="lloura-business-name" className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Business name <span className="text-neutral-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="lloura-business-name"
                    type="text"
                    value={businessNameInput}
                    onChange={(e) => setBusinessNameInput(e.target.value)}
                    placeholder="Auto-detected from site"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-[#2373F4] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="lloura-market" className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Primary market
                  </label>
                  <select
                    id="lloura-market"
                    value={market}
                    onChange={(e) => setMarket(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-[#2373F4] focus:outline-none"
                  >
                    {MARKETS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                Analyse website &amp; prepare workspace →
              </button>

              <p className="text-[11px] text-neutral-400 text-center">
                Nothing is sent or published automatically — you review and approve everything first.
              </p>
            </form>

            <div className="text-center">
              <button
                type="button"
                onClick={() => router.push("/overview")}
                className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                Skip setup and go to dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ── SCREEN 2: LLOURA ORIGINAL AUTOMATED SETUP WORKSPACE ────────────────────
  const emailsReady = prospects.filter((p) => (p.emailSequence || []).length > 0).length;
  const progressPct = Math.round(((completedStage + (currentStage > 0 ? 0.5 : 0)) / 5) * 100);

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-neutral-900 flex flex-col font-sans">
      {/* Clean Lloura Top Bar */}
      <header className="bg-white border-b border-neutral-200/80 sticky top-0 z-20">
        <div className="max-w-[1160px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LlouraLogoMark className="w-7 h-7 shrink-0" />
            <span className="text-sm font-semibold text-neutral-900 truncate">
              {profile?.companyName || businessNameInput || deriveBusinessNameFromUrl(websiteInput)}
            </span>
            <button
              type="button"
              onClick={handleChangeWebsite}
              className="text-xs text-neutral-400 hover:text-neutral-800 underline underline-offset-2 cursor-pointer shrink-0"
            >
              Change website
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => router.push("/overview")}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              disabled={launching || completedStage < 4}
              onClick={handleQueueForApproval}
              className="px-4 py-2 rounded-xl bg-[#2373F4] hover:bg-[#1a5fd1] disabled:opacity-45 text-white text-xs font-medium cursor-pointer transition-colors"
            >
              {launching ? "Sending to Approvals…" : "Review & Approve Outreach →"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1160px] w-full mx-auto px-6 py-8 space-y-6 flex-1">
        {/* Live Progress Stepper Card */}
        <section className="bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {currentStage > 0 ? (
                <span className="w-4 h-4 rounded-full border-2 border-neutral-200 border-t-[#2373F4] animate-spin shrink-0" />
              ) : (
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  ✓
                </span>
              )}
              <span className="text-sm font-medium text-neutral-900">{statusMessage}</span>
            </div>
            <span className="text-xs text-neutral-400">{Math.min(100, progressPct)}% complete</span>
          </div>

          {/* Horizontal 5-Stage Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {STAGE_STEPS.map((st) => {
              const done = completedStage >= st.num;
              const active = currentStage === st.num;
              return (
                <div
                  key={st.num}
                  className={`px-3 py-2.5 rounded-xl border text-xs flex items-center gap-2 transition-colors ${
                    done
                      ? "bg-[#2373F4]/5 border-[#2373F4]/30 text-neutral-900 font-medium"
                      : active
                      ? "bg-neutral-50 border-neutral-900 text-neutral-900 font-medium"
                      : "bg-neutral-50/50 border-neutral-200/70 text-neutral-400"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center shrink-0 ${
                      done
                        ? "bg-[#2373F4] text-white font-bold"
                        : active
                        ? "border-2 border-neutral-300 border-t-neutral-900 animate-spin"
                        : "bg-neutral-200 text-neutral-500"
                    }`}
                  >
                    {done ? "✓" : active ? "" : st.num}
                  </span>
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>

          {/* Scraped Business Summary + Live Sources (Website, LinkedIn, X/Twitter) */}
          {profile && (
            <div className="pt-4 border-t border-neutral-100 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="md:col-span-2">
                  <div className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1">
                    Business summary
                  </div>
                  <p className="text-neutral-700 leading-relaxed">{profile.productsAndServices || profile.shortSummary}</p>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider mb-1">
                    Industry &amp; Market
                  </div>
                  <div className="font-medium text-neutral-900">{profile.industry}</div>
                  <div className="text-neutral-500 mt-0.5">{profile.country}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                <span className="text-neutral-400">Sources researched:</span>
                {(profile.sourcesScraped || ["Website"]).map((src: string) => (
                  <span key={src} className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 font-medium">
                    {src}
                  </span>
                ))}
                {profile.linkedinUrl && (
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-0.5 rounded-full bg-[#2373F4]/10 text-[#2373F4] font-medium hover:underline"
                  >
                    LinkedIn ↗
                  </a>
                )}
                {profile.xProfileUrl && (
                  <a
                    href={profile.xProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-0.5 rounded-full bg-neutral-900/10 text-neutral-800 font-medium hover:underline"
                  >
                    X ({profile.xHandle}) ↗
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer ml-4">✕</button>
          </div>
        )}
        {notice && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer ml-4">✕</button>
          </div>
        )}

        {/* Lloura Clean Horizontal Explorer Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "campaigns", label: `Audiences & Campaigns (${segments.length})` },
                { id: "competitors", label: `Competitors (${competitors.length})` },
                { id: "leads", label: `Potential Customers (${prospects.length})` },
                { id: "emails", label: `Prepared Outreach (${emailsReady})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? "bg-neutral-900 text-white"
                    : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "campaigns" && segments.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
            >
              + Add custom audience
            </button>
          )}
        </div>

        {/* TAB 1: AUDIENCES & CAMPAIGNS */}
        {activeTab === "campaigns" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {segments.length === 0 ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="h-52 bg-white rounded-2xl border border-neutral-200/80 p-6 space-y-3 animate-pulse">
                  <div className="h-4 w-44 bg-neutral-100 rounded" />
                  <div className="h-12 bg-neutral-100 rounded-xl" />
                  <div className="h-12 bg-neutral-100 rounded-xl" />
                </div>
              ))
            ) : (
              segments.map((seg, idx) => {
                const isSelected = selectedSegmentIdx === idx;
                return (
                  <div
                    key={seg.id || idx}
                    className={`bg-white border rounded-2xl p-6 space-y-4 transition-all ${
                      isSelected ? "border-[#2373F4] ring-1 ring-[#2373F4]/30" : "border-neutral-200/90"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-neutral-900">{seg.name}</h3>
                        <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{seg.valueProp}</p>
                      </div>
                      <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700">
                        ~{seg.estimatedLabel || "1.0K"} companies
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-neutral-200/60 text-xs text-neutral-700">
                      <span className="font-medium text-neutral-900">Key challenge: </span>
                      {seg.pain}
                    </div>

                    {Array.isArray(seg.criteria) && seg.criteria.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {seg.criteria.slice(0, 3).map((c: string, ci: number) => (
                          <span key={ci} className="text-[11px] px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-700">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <span className="text-[11px] text-neutral-400">
                        {isSelected ? "Active campaign" : `${seg.marketSharePercent || 20}% of addressable market`}
                      </span>
                      <button
                        type="button"
                        disabled={currentStage > 0}
                        onClick={() => handleRunSegment(idx)}
                        className="text-xs font-medium text-[#2373F4] hover:text-[#1a5fd1] disabled:opacity-40 cursor-pointer"
                      >
                        Find leads for this audience →
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: COMPETITORS */}
        {activeTab === "competitors" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {competitors.length === 0 ? (
              <div className="md:col-span-3 p-10 bg-white rounded-2xl border border-neutral-200/80 text-center text-xs text-neutral-500">
                Analysing competitors in your market…
              </div>
            ) : (
              competitors.map((c, idx) => (
                <div key={idx} className="bg-white border border-neutral-200/90 rounded-2xl p-5 space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-neutral-900">{c.name}</div>
                    <div className="text-xs text-neutral-400">{c.domain}</div>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">{c.positioning}</p>
                  <div className="p-3 rounded-xl bg-[#FAF9F7] border border-neutral-200/60 text-xs text-neutral-700">
                    <span className="font-medium text-neutral-900 block mb-0.5">How you stand out</span>
                    {c.gap}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: POTENTIAL CUSTOMERS & CONTACTS */}
        {activeTab === "leads" && (
          <div className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
            {prospects.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-6 h-6 border-2 border-neutral-200 border-t-[#2373F4] rounded-full animate-spin mx-auto" />
                <div className="text-xs text-neutral-600">Searching for matching businesses and verifying contact emails…</div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-100 text-[11px] text-neutral-400 bg-neutral-50/70">
                      <th className="py-3 px-6 font-medium">Business</th>
                      <th className="py-3 px-4 font-medium">Decision Maker</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-4 font-medium">Summary</th>
                      <th className="py-3 px-6 font-medium text-right">Fit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {prospects.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          setSelectedProspectId(p.id);
                          setActiveTab("emails");
                        }}
                        className="hover:bg-neutral-50/70 cursor-pointer"
                      >
                        <td className="py-3.5 px-6">
                          <div className="font-semibold text-neutral-900">{p.companyName}</div>
                          <div className="text-[11px] text-neutral-400">{p.domain || p.websiteUrl}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-neutral-800">{p.contactName || "Founder / Owner"}</div>
                          <div className="text-[11px] text-neutral-400">{p.contactRole || "Decision maker"}</div>
                          <div className="flex items-center gap-2 mt-1">
                            {p.linkedinUrl && (
                              <a
                                href={p.linkedinUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] font-medium text-[#2373F4] hover:underline"
                              >
                                LinkedIn ↗
                              </a>
                            )}
                            {p.xHandle && (
                              <a
                                href={`https://x.com/${String(p.xHandle).replace(/^@/, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] font-medium text-neutral-600 hover:underline"
                              >
                                {p.xHandle} ↗
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-neutral-700">{p.email || "—"}</td>
                        <td className="py-3.5 px-4 text-neutral-600 max-w-xs truncate">
                          {p.description || p.fitReason || "Matched business"}
                        </td>
                        <td className="py-3.5 px-6 text-right font-semibold text-[#2373F4]">{p.icpScore || 82}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PREPARED OUTREACH EMAILS */}
        {activeTab === "emails" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto">
              {prospects.map((p) => {
                const isSelected = selectedProspect?.id === p.id;
                const ready = (p.emailSequence || []).length > 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProspectId(p.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? "bg-white border-neutral-900 ring-1 ring-neutral-900"
                        : "bg-white border-neutral-200/80 hover:border-neutral-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(p.contactName || p.companyName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-neutral-900 truncate">
                          {p.contactName || p.companyName}
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate">
                          {p.companyName} {p.email ? `· ${p.email}` : ""}
                        </div>
                      </div>
                    </div>
                    {ready ? (
                      <span className="text-[#2373F4] text-xs font-bold shrink-0">✓</span>
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-neutral-200 border-t-[#2373F4] animate-spin shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8">
              {!selectedProspect || (currentStage === 5 && !(selectedProspect.emailSequence || []).length) ? (
                <div className="bg-white border border-neutral-200/90 rounded-2xl p-12 text-center space-y-2.5">
                  <div className="w-6 h-6 border-2 border-neutral-200 border-t-[#2373F4] rounded-full animate-spin mx-auto" />
                  <div className="text-sm font-medium text-neutral-900">Writing personalised emails…</div>
                  <p className="text-xs text-neutral-500">
                    Each message is tailored to the prospect’s business and saved as a draft for your review.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
                  <div className="px-6 py-3.5 border-b border-neutral-100 flex items-center gap-3 text-xs">
                    <span className="text-neutral-400 w-12">To</span>
                    <span className="font-mono text-neutral-800">{selectedProspect.email || "No email on file"}</span>
                  </div>
                  <div className="px-6 py-3 border-b border-neutral-100 flex items-center gap-3 text-xs">
                    <span className="text-neutral-400 w-12">Subject</span>
                    <input
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="flex-1 font-medium text-neutral-900 bg-transparent focus:outline-none"
                    />
                  </div>
                  <div className="p-6">
                    <textarea
                      rows={10}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="w-full text-sm text-neutral-800 leading-relaxed bg-transparent focus:outline-none resize-none"
                    />
                  </div>
                  <div className="px-6 py-4 border-t border-neutral-100 bg-[#FAF9F7] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={launching}
                        onClick={handleQueueForApproval}
                        className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                      >
                        {launching ? "Sending to Approvals…" : "Send batch to Approvals"}
                      </button>
                      <button
                        type="button"
                        disabled={savingEmail}
                        onClick={handleSaveEmailEdit}
                        className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium cursor-pointer"
                      >
                        {savingEmail ? "Saving…" : "Save edits"}
                      </button>
                    </div>
                    <span className="text-[11px] text-neutral-400">Edit directly above before approving</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Add Custom Audience Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCustomAudience} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Add a custom target audience</h3>
              <button type="button" onClick={() => setShowCustomModal(false)} className="text-neutral-400 cursor-pointer">
                ✕
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={customAudienceText}
              onChange={(e) => setCustomAudienceText(e.target.value)}
              placeholder='Describe who you want to reach (e.g. "Boutique accounting firms in Chicago")'
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-[#2373F4] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingCustom}
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer"
              >
                {addingCustom ? "Creating…" : "Add audience"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F7] text-xs text-neutral-500">
          Opening Lloura…
        </div>
      }
    >
      <LlouraAutoOnboardingInner />
    </Suspense>
  );
}
