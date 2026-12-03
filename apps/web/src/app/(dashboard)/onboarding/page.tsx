"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { LlouraLogoMark } from "@/components/LlouraLogo";

type StageNum = 0 | 1 | 2 | 3 | 4 | 5 | 6;
type ViewMode = "competitors" | "campaigns" | "companies" | "people" | "emails";

const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Europe",
  "Global",
];

function StatusDot({ done, active }: { done: boolean; active: boolean }) {
  if (done) {
    return (
      <span className="w-4.5 h-4.5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
        ✓
      </span>
    );
  }
  if (active) {
    return (
      <span className="w-4.5 h-4.5 rounded-full border-2 border-neutral-300 border-t-emerald-600 animate-spin shrink-0" />
    );
  }
  return <span className="w-4.5 h-4.5 rounded-full border border-neutral-300 bg-white shrink-0" />;
}

function getInitials(name?: string) {
  return (name || "DM")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function AutonomousSetupInner() {
  const router = useRouter();
  const { activeCompany, user, refreshState, loading: authLoading } = useAuth();
  const companyId = activeCompany?.id;

  // Input state
  const [websiteInput, setWebsiteInput] = useState("");
  const [country, setCountry] = useState("United States");
  const [hasStarted, setHasStarted] = useState(false);

  // Autonomous pipeline progress
  const [currentStage, setCurrentStage] = useState<StageNum>(0);
  const [completedStage, setCompletedStage] = useState<StageNum>(0);
  const [activeView, setActiveView] = useState<ViewMode>("campaigns");
  const [error, setError] = useState<string | null>(null);
  const [subStepText, setSubStepText] = useState<string[]>([]);

  // Live extracted pipeline data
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

  // New campaign modal
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [customCampaignPrompt, setCustomCampaignPrompt] = useState("");
  const [addingCampaign, setAddingCampaign] = useState(false);

  // Launching outreach
  const [launching, setLaunching] = useState(false);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const runTokenRef = useRef(0);

  useEffect(() => {
    if (activeCompany?.websiteUrl && !websiteInput) {
      setWebsiteInput(activeCompany.websiteUrl);
    }
  }, [activeCompany, websiteInput]);

  // Keep selected prospect's email synced in composer
  const selectedProspect = prospects.find((p) => p.id === selectedProspectId) || prospects[0] || null;
  useEffect(() => {
    if (!selectedProspect) return;
    const step1 = (selectedProspect.emailSequence || [])[0];
    setEditSubject(step1?.subject || `Quick idea for ${selectedProspect.companyName}`);
    setEditBody(step1?.body || "");
  }, [selectedProspect?.id, selectedProspect?.emailSequence?.length]);

  const runFullAutonomousPipeline = async (urlToScan: string, selectedCountry: string) => {
    if (!companyId || !urlToScan.trim()) return;
    const myRun = ++runTokenRef.current;

    setHasStarted(true);
    setError(null);
    setLaunchNotice(null);
    setProfile(null);
    setCompetitors([]);
    setSegments([]);
    setProspects([]);
    setSelectedProspectId(null);
    setCompletedStage(0);
    setCurrentStage(1);
    setActiveView("campaigns");
    setSubStepText(["reading your website…", "extracting products and target market…"]);

    try {
      // STAGE 1: Research company from website
      const s1 = await api.autoSetupStage1Research(companyId, {
        websiteUrl: urlToScan.trim(),
        country: selectedCountry,
      });
      if (runTokenRef.current !== myRun) return;
      setProfile(s1.profile);
      setCompletedStage(1);

      // STAGE 2: Explore competitors
      setCurrentStage(2);
      setActiveView("competitors");
      setSubStepText(["scanning market competitors…", "identifying positioning gaps…"]);
      const s2 = await api.autoSetupStage2Competitors(companyId);
      if (runTokenRef.current !== myRun) return;
      setCompetitors(s2.competitors || []);
      setCompletedStage(2);

      // STAGE 3: Define campaigns
      setCurrentStage(3);
      setActiveView("campaigns");
      setSubStepText(["sizing addressable buyer segments…", "defining campaign criteria & pain points…"]);
      const s3 = await api.autoSetupStage3Campaigns(companyId);
      if (runTokenRef.current !== myRun) return;
      const segs = s3.segments || [];
      setSegments(segs);
      setSelectedSegmentIdx(0);
      const cid = s3.campaign?.id || "";
      setCampaignId(cid);
      setCompletedStage(3);

      // STAGE 4 & 5: Find potential customers & decision makers + verify emails
      setCurrentStage(4);
      setActiveView("companies");
      setSubStepText(["searching matching companies…", "crawling websites for contacts…"]);
      const primarySeg = segs[0];
      const s4 = await api.autoSetupStage4Customers(companyId, {
        campaignId: cid || undefined,
        segmentName: primarySeg?.name,
        icpQuery: primarySeg?.icpQuery || s1.profile?.idealCustomerProfile || "Growing SMB companies",
        maxLeads: 8,
      });
      if (runTokenRef.current !== myRun) return;
      const finalCid = s4.campaignId || cid;
      setCampaignId(finalCid);
      const foundProspects = s4.prospects || [];
      setProspects(foundProspects);
      if (foundProspects[0]) setSelectedProspectId(foundProspects[0].id);
      setCompletedStage(4);

      // Brief Stage 5 verification transition so user sees decision makers & verified emails
      setCurrentStage(5);
      setActiveView("people");
      setSubStepText(["picking top companies…", "finding decision makers…", "verifying emails (MX)…"]);
      await new Promise((r) => setTimeout(r, 700));
      if (runTokenRef.current !== myRun) return;
      setCompletedStage(5);

      // STAGE 6: Write personalised emails for every decision maker
      setCurrentStage(6);
      setActiveView("emails");
      setSubStepText(["picking the hottest leads…", "reading their company sites…", "writing personalised emails…"]);
      if (finalCid) {
        const s6 = await api.autoSetupStage5Emails(companyId, {
          campaignId: finalCid,
          senderName: user?.fullName || s1.profile?.companyName,
        });
        if (runTokenRef.current !== myRun) return;
        const enriched = s6.prospects || foundProspects;
        setProspects(enriched);
        if (enriched[0]) setSelectedProspectId(enriched[0].id);
      }
      setCompletedStage(6);
      setCurrentStage(0);
      setSubStepText([]);
      await refreshState().catch(() => null);
    } catch (err: any) {
      if (runTokenRef.current !== myRun) return;
      setError(err?.message || "Something went wrong during automated research. You can retry anytime.");
      setCurrentStage(0);
    }
  };

  const handleSelectSegment = async (idx: number) => {
    setSelectedSegmentIdx(idx);
    const seg = segments[idx];
    if (!seg || !companyId || currentStage > 0) return;
    setActiveView("companies");
    setCurrentStage(4);
    setSubStepText([`finding companies for "${seg.name}"…`, "verifying decision maker emails…"]);
    try {
      const s4 = await api.autoSetupStage4Customers(companyId, {
        campaignId: campaignId || undefined,
        segmentName: seg.name,
        icpQuery: seg.icpQuery || seg.name,
        maxLeads: 8,
      });
      const cid = s4.campaignId || campaignId;
      setCampaignId(cid);
      setProspects(s4.prospects || []);
      setCurrentStage(6);
      setActiveView("emails");
      if (cid) {
        const s6 = await api.autoSetupStage5Emails(companyId, { campaignId: cid, senderName: user?.fullName });
        setProspects(s6.prospects || []);
        if (s6.prospects?.[0]) setSelectedProspectId(s6.prospects[0].id);
      }
      setCompletedStage(6);
    } catch (err: any) {
      setError(err?.message || "Could not load companies for this campaign.");
    } finally {
      setCurrentStage(0);
      setSubStepText([]);
    }
  };

  const handleAddCustomCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !customCampaignPrompt.trim()) return;
    setAddingCampaign(true);
    try {
      const res = await api.autoSetupStage3Campaigns(companyId, {
        customSegmentPrompt: customCampaignPrompt.trim(),
      });
      const newSegs = res.segments || [];
      if (newSegs.length > 0) {
        setSegments((prev) => [...prev, ...newSegs]);
      }
      setShowNewCampaign(false);
      setCustomCampaignPrompt("");
      setActiveView("campaigns");
    } catch (err: any) {
      setError(err?.message || "Could not create custom campaign.");
    } finally {
      setAddingCampaign(false);
    }
  };

  const handleSaveEditedEmail = async () => {
    if (!companyId || !campaignId || !selectedProspect) return;
    setSavingEmail(true);
    try {
      const seq = Array.isArray(selectedProspect.emailSequence) ? [...selectedProspect.emailSequence] : [];
      if (seq.length > 0) {
        seq[0] = { ...seq[0], subject: editSubject, body: editBody };
      } else {
        seq.push({ step: 1, dayOffset: 0, subject: editSubject, body: editBody });
      }
      await api.updateMarketingProspect(companyId, campaignId, selectedProspect.id, { emailSequence: seq });
      setProspects((prev) => prev.map((p) => (p.id === selectedProspect.id ? { ...p, emailSequence: seq } : p)));
      setLaunchNotice("Email edits saved.");
    } catch (err: any) {
      setError(err?.message || "Could not save email edits.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleStartOutreach = async () => {
    if (!companyId) return;
    if (!campaignId) {
      router.push("/overview");
      return;
    }
    setLaunching(true);
    setError(null);
    try {
      await api.autoSetupLaunchOutreach(companyId, { campaignId });
      await refreshState().catch(() => null);
      router.push("/approvals");
    } catch (err: any) {
      setError(err?.message || "Could not queue outreach for approval.");
    } finally {
      setLaunching(false);
    }
  };

  const handleResetCompany = () => {
    runTokenRef.current += 1;
    setHasStarted(false);
    setCurrentStage(0);
    setCompletedStage(0);
    setError(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-xs text-neutral-500">
        Loading Lloura…
      </div>
    );
  }

  // ── INITIAL ENTRY SCREEN: JUST ENTER YOUR WEBSITE LINK ─────────────────────
  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 flex flex-col font-sans">
        <header className="px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LlouraLogoMark className="w-7 h-7" />
            <span className="text-[16px] font-semibold tracking-tight text-neutral-900">Lloura</span>
          </div>
          {activeCompany?.onboardingCompleted && (
            <button
              onClick={() => router.push("/overview")}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              Back to Dashboard →
            </button>
          )}
        </header>

        <main className="flex-1 flex items-center justify-center px-6 pb-16">
          <div className="w-full max-w-[560px] space-y-8">
            <div className="text-center space-y-2.5">
              <h1 className="text-3xl sm:text-[34px] font-semibold tracking-tight text-neutral-900">
                Enter your website link
              </h1>
              <p className="text-sm text-neutral-500 max-w-md mx-auto leading-relaxed">
                Lloura reads your website, explores competitors, defines target campaigns, finds decision makers, and writes personalised outreach automatically.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runFullAutonomousPipeline(websiteInput, country);
              }}
              className="bg-white border border-neutral-200/90 rounded-2xl p-6 sm:p-7 shadow-2xs space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Your website URL</label>
                <input
                  required
                  autoFocus
                  value={websiteInput}
                  onChange={(e) => setWebsiteInput(e.target.value)}
                  placeholder="https://yourcompany.com"
                  className="w-full px-4 py-3 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Target country or market</label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-4 py-3 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={!websiteInput.trim()}
                className="w-full py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                Start automatic research & outreach →
              </button>

              <div className="pt-1 flex items-center justify-center gap-4 text-[11px] text-neutral-400">
                <span>1. Research company</span>
                <span>·</span>
                <span>2. Find customers</span>
                <span>·</span>
                <span>3. Write emails</span>
              </div>
            </form>

            <div className="text-center">
              <button
                type="button"
                onClick={() => router.push("/overview")}
                className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                Skip for now and go to dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ── AUTONOMOUS 6-STAGE EXPLEE-STYLE WORKSPACE ──────────────────────────────
  const emailsReadyCount = prospects.filter((p) => (p.emailSequence || []).length > 0).length;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 flex font-sans">
      {/* LEFT PROGRESS RAIL (Exact Explee Structure) */}
      <aside className="w-[260px] shrink-0 bg-white border-r border-neutral-200/80 flex flex-col p-4 space-y-4 overflow-y-auto h-screen sticky top-0">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <LlouraLogoMark className="w-6 h-6" />
            <span className="text-[15px] font-semibold tracking-tight text-neutral-900">Lloura</span>
          </div>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-500">Live</span>
        </div>

        {/* Company Name */}
        <div className="px-1 flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-neutral-900 text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
            {(profile?.companyName || activeCompany?.name || "L")[0].toUpperCase()}
          </div>
          <span className="text-xs font-semibold text-neutral-900 truncate">
            {profile?.companyName || activeCompany?.name || websiteInput}
          </span>
        </div>

        {/* Step 1: Research your company */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-700 px-1">
            <StatusDot done={completedStage >= 1} active={currentStage === 1} />
            <span>1. Research your company</span>
          </div>
          {profile?.shortSummary && (
            <p className="text-[11px] text-neutral-600 leading-relaxed px-1">{profile.shortSummary}</p>
          )}
          <button
            type="button"
            onClick={handleResetCompany}
            className="w-full py-2 px-3 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer transition-colors"
          >
            Wrong company or country?
          </button>
        </div>

        {/* Step 2: Explore competitors */}
        <button
          type="button"
          onClick={() => completedStage >= 2 && setActiveView("competitors")}
          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
            activeView === "competitors" ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50"
          } ${completedStage >= 2 ? "cursor-pointer" : "cursor-default"}`}
        >
          <StatusDot done={completedStage >= 2} active={currentStage === 2} />
          <span>2. Explore competitors</span>
        </button>

        {/* Step 3: Define campaigns + Campaign pills */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => completedStage >= 3 && setActiveView("campaigns")}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
              activeView === "campaigns" ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50"
            } ${completedStage >= 3 ? "cursor-pointer" : "cursor-default"}`}
          >
            <StatusDot done={completedStage >= 3} active={currentStage === 3} />
            <span>3. Define campaigns</span>
          </button>

          {segments.length > 0 && (
            <div className="space-y-1.5 pl-1">
              {segments.map((seg, idx) => (
                <button
                  key={seg.id || idx}
                  type="button"
                  onClick={() => handleSelectSegment(idx)}
                  className={`w-full px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selectedSegmentIdx === idx
                      ? "bg-white border-neutral-900 text-neutral-900 font-medium shadow-2xs"
                      : "bg-white border-neutral-200/80 text-neutral-700 hover:border-neutral-300"
                  }`}
                >
                  <span className="truncate">{seg.name}</span>
                  <span className="text-[11px] text-neutral-400 shrink-0">{seg.estimatedLabel || "1.0K"}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowNewCampaign(true)}
                className="w-full py-2 px-3 rounded-lg border border-dashed border-neutral-300 hover:border-neutral-400 bg-neutral-50/70 text-xs font-medium text-neutral-700 cursor-pointer"
              >
                + New campaign
              </button>
            </div>
          )}
        </div>

        {/* Step 4: Find potential customers */}
        <button
          type="button"
          onClick={() => completedStage >= 4 && setActiveView("companies")}
          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
            activeView === "companies" ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50"
          } ${completedStage >= 4 ? "cursor-pointer" : "cursor-default"}`}
        >
          <StatusDot done={completedStage >= 4} active={currentStage === 4} />
          <span>4. Find potential customers</span>
        </button>

        {/* Step 5: Find decision makers */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => completedStage >= 5 && setActiveView("people")}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
              activeView === "people" ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50"
            } ${completedStage >= 5 ? "cursor-pointer" : "cursor-default"}`}
          >
            <StatusDot done={completedStage >= 5} active={currentStage === 5} />
            <span>5. Find decision makers</span>
          </button>
          {currentStage === 5 && subStepText.length > 0 && (
            <div className="pl-7 space-y-1 text-[11px] text-neutral-500">
              {subStepText.map((s) => (
                <div key={s}>✓ {s}</div>
              ))}
            </div>
          )}
        </div>

        {/* Step 6: Write emails */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => completedStage >= 6 && setActiveView("emails")}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors ${
              activeView === "emails" ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600 hover:bg-neutral-50"
            } ${completedStage >= 6 ? "cursor-pointer" : "cursor-default"}`}
          >
            <StatusDot done={completedStage >= 6} active={currentStage === 6} />
            <span>6. Write emails</span>
          </button>
          {currentStage === 6 && subStepText.length > 0 && (
            <div className="pl-7 space-y-1 text-[11px] text-neutral-500">
              {subStepText.map((s) => (
                <div key={s}>• {s}</div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-neutral-100">
          <button
            type="button"
            onClick={() => router.push("/overview")}
            className="w-full py-2 px-3 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer"
          >
            Go to Dashboard →
          </button>
        </div>
      </aside>

      {/* MAIN LIVE CANVAS */}
      <main className="flex-1 min-w-0 p-6 sm:p-8 space-y-6 overflow-y-auto">
        {/* Top Action Banner + What Happens Next (Matches Explee Screenshots 2–5) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-9 bg-white border border-neutral-200/80 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div>
              <div className="text-sm font-semibold text-neutral-900">
                {completedStage >= 6
                  ? `Outreach ready for ${prospects.length} decision makers`
                  : currentStage > 0
                  ? `Lloura is running stage ${currentStage} of 6 automatically…`
                  : "Automated market research & outreach"}
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-neutral-500">
                <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                  {segments.length} campaigns defined
                </span>
                <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                  {prospects.length} companies found
                </span>
                <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                  {emailsReadyCount} personalised emails
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={launching || completedStage < 4}
                onClick={handleStartOutreach}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                {launching ? "Sending to Approvals…" : "Start outreach"}
              </button>
            </div>
          </div>

          <div className="xl:col-span-3 bg-white border border-neutral-200/80 rounded-2xl px-4 py-3.5 shadow-2xs">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">What happens next</div>
            <div className="grid grid-cols-3 gap-2 text-[11px] text-neutral-700 font-medium">
              <div>Approve &amp; send</div>
              <div>Book meetings</div>
              <div>Learn &amp; scale</div>
            </div>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="cursor-pointer ml-4">✕</button>
          </div>
        )}
        {launchNotice && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <span>{launchNotice}</span>
            <button onClick={() => setLaunchNotice(null)} className="cursor-pointer ml-4">✕</button>
          </div>
        )}

        {/* VIEW: EXPLORE COMPETITORS */}
        {activeView === "competitors" && (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900">Explore competitors</h1>
            {competitors.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-44 bg-white rounded-2xl border border-neutral-200/80" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {competitors.map((comp, idx) => (
                  <div key={idx} className="bg-white border border-neutral-200/80 rounded-2xl p-5 space-y-3 shadow-2xs">
                    <div>
                      <div className="text-sm font-semibold text-neutral-900">{comp.name}</div>
                      <div className="text-xs text-neutral-400">{comp.domain}</div>
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed">{comp.positioning}</p>
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/60 text-xs">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">
                        Your edge
                      </span>
                      <span className="text-neutral-800">{comp.gap}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW: DEFINE CAMPAIGNS (Exact Screenshot 1 Cards) */}
        {activeView === "campaigns" && (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900">Define campaigns</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {segments.length === 0
                ? [1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-64 bg-white rounded-2xl border border-neutral-200/80 p-5 space-y-3 animate-pulse">
                      <div className="h-4 w-40 bg-neutral-100 rounded" />
                      <div className="h-6 w-24 bg-neutral-100 rounded" />
                      <div className="h-12 bg-neutral-100 rounded-xl" />
                      <div className="h-16 bg-neutral-100 rounded-xl" />
                    </div>
                  ))
                : segments.map((seg, idx) => (
                    <div
                      key={seg.id || idx}
                      onClick={() => handleSelectSegment(idx)}
                      className={`bg-white border rounded-2xl p-5 space-y-3.5 shadow-2xs transition-all cursor-pointer ${
                        selectedSegmentIdx === idx
                          ? "border-neutral-900 ring-1 ring-neutral-900"
                          : "border-neutral-200/80 hover:border-neutral-300"
                      }`}
                    >
                      <div className="text-sm font-semibold text-neutral-900">{seg.name}</div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="text-lg font-bold text-neutral-900">{seg.estimatedLabel || "1.2K"}</span>
                            <span className="text-xs text-neutral-400 ml-1.5">companies</span>
                          </div>
                          <span className="text-[11px] text-neutral-400">{seg.marketSharePercent || 20}% of your market</span>
                        </div>
                        <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(12, Number(seg.marketSharePercent) || 22))}%` }}
                          />
                        </div>
                      </div>

                      <p className="text-xs text-neutral-700 leading-relaxed">{seg.valueProp}</p>

                      <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/60 space-y-0.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Pain</div>
                        <div className="text-xs text-neutral-800">{seg.pain}</div>
                      </div>

                      {Array.isArray(seg.criteria) && seg.criteria.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Criteria</div>
                          {seg.criteria.slice(0, 3).map((cr: string, ci: number) => (
                            <div key={ci} className="text-xs text-neutral-700 flex items-center gap-1.5">
                              <span className="text-emerald-600 font-bold">✓</span>
                              <span>{cr}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {Array.isArray(seg.exampleCompanies) && seg.exampleCompanies.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {seg.exampleCompanies.slice(0, 3).map((ex: string, ei: number) => (
                            <span key={ei} className="px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] text-neutral-600">
                              {ex}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
            </div>
          </div>
        )}

        {/* VIEWS: COMPANIES / PEOPLE / EMAILS (Exact Screenshots 2, 3, 4, 5) */}
        {(activeView === "companies" || activeView === "people" || activeView === "emails") && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
                {activeView === "companies"
                  ? "Find potential customers"
                  : activeView === "people"
                  ? "Find decision makers"
                  : "Write emails"}
              </h1>

              {/* Segmented Tabs: Companies | People | Emails */}
              <div className="inline-flex items-center bg-neutral-100 p-1 rounded-xl border border-neutral-200/70 w-fit">
                {(
                  [
                    { id: "companies", label: `Companies (${prospects.length})` },
                    { id: "people", label: `People (${prospects.length})` },
                    { id: "emails", label: `Emails (${emailsReadyCount})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveView(t.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      activeView === t.id ? "bg-white text-neutral-900 shadow-2xs" : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* COMPANIES TABLE (Exact Screenshot 4) */}
            {activeView === "companies" && (
              <div className="bg-white border border-neutral-200/80 rounded-2xl overflow-hidden shadow-2xs">
                {prospects.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <div className="w-6 h-6 border-2 border-neutral-200 border-t-emerald-600 rounded-full animate-spin mx-auto" />
                    <div className="text-xs font-medium text-neutral-700">Discovering matching companies on the web…</div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-neutral-100 text-[10px] uppercase tracking-wider text-neutral-400 bg-neutral-50/70">
                          <th className="py-3 px-5 font-semibold">Company</th>
                          <th className="py-3 px-4 font-semibold">Description</th>
                          <th className="py-3 px-4 font-semibold">Location / Industry</th>
                          <th className="py-3 px-5 font-semibold text-right">Match</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {prospects.map((p) => (
                          <tr
                            key={p.id}
                            onClick={() => {
                              setSelectedProspectId(p.id);
                              if (completedStage >= 6) setActiveView("emails");
                            }}
                            className="hover:bg-neutral-50/80 cursor-pointer"
                          >
                            <td className="py-3.5 px-5 align-top">
                              <div className="font-semibold text-neutral-900">{p.companyName}</div>
                              <div className="text-[11px] text-neutral-400">{p.domain || p.websiteUrl}</div>
                            </td>
                            <td className="py-3.5 px-4 text-neutral-600 max-w-md leading-relaxed">
                              {p.description || p.fitReason || "Verified matching business"}
                            </td>
                            <td className="py-3.5 px-4 text-neutral-600 whitespace-nowrap">
                              {p.industry || profile?.country || country}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <span className="font-semibold text-emerald-700">{p.icpScore || 82}%</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* PEOPLE / DECISION MAKERS TABLE */}
            {activeView === "people" && (
              <div className="bg-white border border-neutral-200/80 rounded-2xl overflow-hidden shadow-2xs">
                {prospects.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <div className="w-6 h-6 border-2 border-neutral-200 border-t-emerald-600 rounded-full animate-spin mx-auto" />
                    <div className="text-xs text-neutral-600">Finding decision makers and verifying emails…</div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-neutral-100 text-[10px] uppercase tracking-wider text-neutral-400 bg-neutral-50/70">
                          <th className="py-3 px-5 font-semibold">Decision Maker</th>
                          <th className="py-3 px-4 font-semibold">Company</th>
                          <th className="py-3 px-4 font-semibold">Verified Email</th>
                          <th className="py-3 px-5 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {prospects.map((p) => (
                          <tr
                            key={p.id}
                            onClick={() => {
                              setSelectedProspectId(p.id);
                              if (completedStage >= 6) setActiveView("emails");
                            }}
                            className="hover:bg-neutral-50/80 cursor-pointer"
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-neutral-100 text-neutral-700 text-[11px] font-semibold flex items-center justify-center">
                                  {getInitials(p.contactName || p.companyName)}
                                </div>
                                <div>
                                  <div className="font-semibold text-neutral-900">{p.contactName || "Founder / Owner"}</div>
                                  <div className="text-[11px] text-neutral-400">{p.contactRole || "Decision Maker"}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-neutral-700 font-medium">{p.companyName}</td>
                            <td className="py-3.5 px-4 font-mono text-[11px] text-neutral-700">{p.email || "Pending"}</td>
                            <td className="py-3.5 px-5 text-right">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                  p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-neutral-100 text-neutral-600"
                                }`}
                              >
                                {p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE" ? "Verified ✓" : "Enriched"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* WRITE EMAILS SPLIT-PANE VIEW (Exact Screenshots 2 & 5) */}
            {activeView === "emails" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Prospect Selector List */}
                <div className="lg:col-span-4 space-y-2 max-h-[580px] overflow-y-auto pr-1">
                  {prospects.map((p) => {
                    const isSelected = selectedProspect?.id === p.id;
                    const hasEmail = (p.emailSequence || []).length > 0;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProspectId(p.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                          isSelected
                            ? "bg-white border-neutral-900 ring-1 ring-neutral-900 shadow-2xs"
                            : "bg-white border-neutral-200/80 hover:border-neutral-300"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(p.contactName || p.companyName)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-neutral-900 truncate">
                              {p.contactName || p.companyName}
                            </div>
                            <div className="text-[11px] text-neutral-500 truncate">
                              {p.contactRole || "Decision Maker"} · {p.domain || p.companyName}
                            </div>
                            {p.email && (
                              <div className="text-[10px] font-mono text-neutral-400 truncate mt-1">{p.email}</div>
                            )}
                          </div>
                        </div>
                        {!hasEmail && currentStage === 6 ? (
                          <span className="w-3.5 h-3.5 rounded-full border-2 border-neutral-200 border-t-emerald-600 animate-spin shrink-0 mt-1" />
                        ) : hasEmail ? (
                          <span className="text-emerald-600 text-xs font-bold shrink-0">✓</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Right Personalised Email Composer Card */}
                <div className="lg:col-span-8">
                  {!selectedProspect || (currentStage === 6 && !(selectedProspect.emailSequence || []).length) ? (
                    <div className="bg-white border border-neutral-200/80 rounded-2xl p-12 text-center space-y-3 shadow-2xs">
                      <div className="w-7 h-7 border-2 border-neutral-200 border-t-emerald-600 rounded-full animate-spin mx-auto" />
                      <div className="text-sm font-semibold text-neutral-900">
                        Reading prospect websites &amp; writing personalised emails…
                      </div>
                      <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                        Every email references real details from each company’s website — nothing is sent until you approve.
                      </p>
                    </div>
                  ) : (
                    <div className="bg-white border border-neutral-200/80 rounded-2xl overflow-hidden shadow-2xs">
                      <div className="px-6 py-3.5 border-b border-neutral-100 flex items-center gap-3 text-xs">
                        <span className="text-neutral-400 w-10">To</span>
                        <span className="font-mono text-neutral-800">{selectedProspect.email || "Add email in Sales"}</span>
                      </div>
                      <div className="px-6 py-3 border-b border-neutral-100 flex items-center gap-3 text-xs">
                        <span className="text-neutral-400 w-10">Subj</span>
                        <input
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          className="flex-1 font-semibold text-neutral-900 bg-transparent focus:outline-none"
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
                      <div className="px-6 py-4 border-t border-neutral-100 bg-neutral-50/60 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={launching}
                            onClick={handleStartOutreach}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            {launching ? "Queuing approval…" : "Approve & start outreach"}
                          </button>
                          <button
                            type="button"
                            disabled={savingEmail}
                            onClick={handleSaveEditedEmail}
                            className="px-4 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium cursor-pointer"
                          >
                            {savingEmail ? "Saving…" : "Save edits"}
                          </button>
                        </div>
                        <span className="text-[11px] text-neutral-400">Click anywhere above to edit</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* + New Campaign Modal */}
      {showNewCampaign && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleAddCustomCampaign} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Define a new campaign</h3>
              <button type="button" onClick={() => setShowNewCampaign(false)} className="text-neutral-400 cursor-pointer">
                ✕
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={customCampaignPrompt}
              onChange={(e) => setCustomCampaignPrompt(e.target.value)}
              placeholder='Describe the customer group you want to reach (e.g. "Private dental clinics in Texas with 5+ staff")'
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCampaign(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingCampaign}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
              >
                {addingCampaign ? "Defining…" : "Create campaign"}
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
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-xs text-neutral-500">
          Opening Lloura…
        </div>
      }
    >
      <AutonomousSetupInner />
    </Suspense>
  );
}
