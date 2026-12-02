"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { FormattedText } from "@/components/FormattedText";
import CmoGrowthStudioPage from "../marketing/page";

type StudioDomain = "growth" | "engineering" | "operations" | "finance" | "custom";
type StudioTab = "war_room" | "content" | "research" | "outbound" | "deliverables" | "skills";

type CloneProfile = {
  employeeId: string;
  name: string;
  role: string;
  department: string;
  status: string;
  avatarUrl?: string;
  studioDomain: StudioDomain;
  studioTitle: string;
  tagline: string;
  responsibilities: string[];
  goals: string[];
  recommendedIntegrations: string[];
  playbooks: Array<{
    id: string;
    label: string;
    description: string;
    actionType: string;
    riskLevel: "AUTO_SAFE" | "APPROVAL_REQUIRED";
    requiredIntegrations?: string[];
    inputHint?: string;
  }>;
};

type PlannedAction = {
  id: string;
  title: string;
  whyNow: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  studioDomain: StudioDomain;
  actionType: string;
  riskLevel: "AUTO_SAFE" | "APPROVAL_REQUIRED";
  priority: number;
  expectedImpact: string;
  params?: Record<string, any>;
};

const PLATFORM_STYLE: Record<string, string> = {
  x: "bg-zinc-950 text-white",
  linkedin: "bg-[#0A66C2] text-white",
  instagram: "bg-gradient-to-r from-pink-600 to-amber-500 text-white",
  youtube: "bg-red-600 text-white",
  tiktok: "bg-zinc-900 text-emerald-300",
};

const SENTIMENT_BADGE: Record<string, string> = {
  PAIN_POINT: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  COMPETITOR_GAP: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  VIRAL_FORMAT: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  OPPORTUNITY: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

const DOMAIN_PILL: Record<StudioDomain, string> = {
  growth: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  engineering: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  operations: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  finance: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  custom: "bg-zinc-500/20 text-zinc-200 border-zinc-500/30",
};

function LlouraStudioInner() {
  const { activeCompany } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const companyId = activeCompany?.id || "";
  const urlCloneId = searchParams?.get("clone") || "";

  const [activeTab, setActiveTab] = useState<StudioTab>("war_room");
  const [selectedCloneId, setSelectedCloneId] = useState<string>(urlCloneId);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const [autonomyMode, setAutonomyMode] = useState<"OFF" | "COPILOT" | "AUTOPILOT">("COPILOT");
  const [autonomyInterval, setAutonomyInterval] = useState<number>(30);
  const [lastAutonomyRunAt, setLastAutonomyRunAt] = useState<string | null>(null);

  const [clones, setClones] = useState<CloneProfile[]>([]);
  const [connectedProviders, setConnectedProviders] = useState<string[]>([]);
  const [plannedActions, setPlannedActions] = useState<PlannedAction[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [contentItems, setContentItems] = useState<any[]>([]);
  const [marketResearch, setMarketResearch] = useState<any[]>([]);
  const [sops, setSops] = useState<any[]>([]);
  const [algorithmLearnings, setAlgorithmLearnings] = useState<string[]>([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);

  // Sub-view UI states
  const [contentPlatformFilter, setContentPlatformFilter] = useState<string>("all");
  const [selectedContentItem, setSelectedContentItem] = useState<any | null>(null);
  const [editContentBody, setEditContentBody] = useState("");
  const [editContentSchedule, setEditContentSchedule] = useState("");
  const [researchTopicInput, setResearchTopicInput] = useState("");
  const [deliverableFilterClone, setDeliverableFilterClone] = useState<string>("all");
  const [selectedDeliverable, setSelectedDeliverable] = useState<any | null>(null);
  const [newSopTitle, setNewSopTitle] = useState("");
  const [newSopCloneId, setNewSopCloneId] = useState("");
  const [customDirective, setCustomDirective] = useState("");
  const [customDirectiveCloneId, setCustomDirectiveCloneId] = useState("");

  const loadStudio = useCallback(
    async (cloneIdOverride?: string, alsoPlan = false) => {
      if (!companyId) return;
      const cid = cloneIdOverride !== undefined ? cloneIdOverride : selectedCloneId;
      try {
        const data = await api.getStudioOverview(companyId, cid || undefined);
        setCompanyInfo(data.company);
        setAutonomyMode(data.company?.autonomyMode || "COPILOT");
        setAutonomyInterval(data.company?.autonomyIntervalMinutes || 30);
        setLastAutonomyRunAt(data.company?.lastAutonomyRunAt || null);
        setClones(data.clones || []);
        setConnectedProviders(data.connectedProviders || []);
        setExecutions(data.executions || []);
        setTasks(data.tasks || []);
        setContentItems(data.contentItems || []);
        setMarketResearch(data.marketResearch || []);
        setSops(data.sops || []);
        setAlgorithmLearnings(data.algorithmLearnings || []);
        setPendingApprovalsCount(data.pendingApprovalsCount || 0);
        if (!customDirectiveCloneId && data.clones?.[0]?.employeeId) {
          setCustomDirectiveCloneId(data.clones[0].employeeId);
          setNewSopCloneId(data.clones[0].employeeId);
        }
        if (alsoPlan) {
          const planRes = await api.planStudioNextActions(companyId, cid || undefined).catch(() => ({ actions: [] }));
          setPlannedActions(planRes.actions || []);
        }
      } catch (err: any) {
        setBanner({ type: "error", text: err?.message || "Failed to load Lloura War Room." });
      } finally {
        setLoading(false);
      }
    },
    [companyId, selectedCloneId, customDirectiveCloneId]
  );

  useEffect(() => {
    setSelectedCloneId(urlCloneId);
  }, [urlCloneId]);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    loadStudio(selectedCloneId, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, selectedCloneId]);

  const handleSelectClone = (cloneId: string) => {
    setSelectedCloneId(cloneId);
    if (cloneId) {
      setCustomDirectiveCloneId(cloneId);
      router.replace(`/studio?clone=${encodeURIComponent(cloneId)}`);
    } else {
      router.replace("/studio");
    }
  };

  const handleUpdateAutonomy = async (patch: { autonomyMode?: "OFF" | "COPILOT" | "AUTOPILOT"; autonomyIntervalMinutes?: number }) => {
    if (!companyId) return;
    setBusy("autonomy");
    setBanner(null);
    try {
      const res = await api.updateStudioAutonomy(companyId, patch);
      setAutonomyMode(res.autonomyMode);
      setAutonomyInterval(res.autonomyIntervalMinutes);
      setBanner({
        type: "success",
        text:
          res.autonomyMode === "AUTOPILOT"
            ? `Autopilot LIVE — Lloura evaluates your product every ${res.autonomyIntervalMinutes}m, executes safe tasks, and auto-publishes due scheduled posts.`
            : res.autonomyMode === "COPILOT"
            ? "Copilot mode active — Lloura plans next moves for 1-click execution."
            : "Background autonomy paused.",
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not update autonomy." });
    } finally {
      setBusy(null);
    }
  };

  const handleFullAutopilotKickoff = async () => {
    if (!companyId) return;
    setBusy("kickoff");
    setBanner(null);
    try {
      const res = await api.kickoffStudioAutonomy(companyId);
      await loadStudio(selectedCloneId, true);
      setBanner({
        type: "success",
        text: `Lloura Autopilot launched: scraped ${res.kickoff?.researchCount || 0} live market signals, generated ${res.kickoff?.contentCount || 0} weekly posts/scripts, seeded SOPs, and executed ${res.cycle?.executed?.length || 0} autonomous action(s).`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Autopilot kickoff failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleRunAutonomousCycle = async () => {
    if (!companyId) return;
    setBusy("cycle");
    setBanner(null);
    try {
      const res = await api.runStudioAutonomousCycle(companyId, {
        maxActions: selectedCloneId ? 2 : 3,
        employeeId: selectedCloneId || undefined,
      });
      await loadStudio(selectedCloneId, true);
      setBanner({
        type: "success",
        text: `Autonomous cycle completed: executed ${res.executed?.length || 0} real action(s) across your team.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Autonomous cycle failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleExecuteStudioAction = async (payload: {
    employeeId: string;
    actionType: string;
    title: string;
    whyNow?: string;
    params?: Record<string, any>;
    trigger?: "PLAYBOOK" | "CUSTOM_DIRECTIVE";
  }) => {
    if (!companyId) return;
    setBusy(`exec:${payload.actionType}:${payload.employeeId}`);
    setBanner(null);
    try {
      const res = await api.executeStudioAction(companyId, payload);
      await loadStudio(selectedCloneId, false);
      setBanner({
        type: res.execution?.status === "FAILED" ? "error" : "success",
        text: res.execution?.summary || `Executed ${payload.title}.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || `Failed to execute ${payload.title}.` });
    } finally {
      setBusy(null);
    }
  };

  const handleRunTaskNow = async (taskId: string) => {
    if (!companyId) return;
    setBusy(`task:${taskId}`);
    setBanner(null);
    try {
      await api.executeTask(companyId, taskId);
      await loadStudio(selectedCloneId, false);
      setBanner({ type: "success", text: "Task executed and verified." });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Task execution failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleRunMarketResearch = async () => {
    if (!companyId) return;
    setBusy("research");
    setBanner(null);
    try {
      const res = await api.runStudioMarketResearch(companyId, {
        focusTopic: researchTopicInput.trim() || undefined,
      });
      setResearchTopicInput("");
      await loadStudio(selectedCloneId, false);
      setBanner({
        type: "success",
        text: `Scraped ${res.items?.length || 0} live market discussions across Reddit, Hacker News & X for "${res.queries?.join(", ")}".`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Market research failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateWeeklyContent = async () => {
    if (!companyId) return;
    setBusy("weekly_content");
    setBanner(null);
    try {
      const res = await api.generateStudioWeeklyContent(companyId, {});
      await loadStudio(selectedCloneId, false);
      setBanner({
        type: "success",
        text: `Generated ${res.items?.length || 0} posts & scripts for the week across your channels.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Weekly content generation failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleStudyAlgorithm = async () => {
    if (!companyId) return;
    setBusy("algo_study");
    setBanner(null);
    try {
      const res = await api.studyStudioAnalytics(companyId, {});
      await loadStudio(selectedCloneId, false);
      setBanner({
        type: "success",
        text: res.summary || `Synced ${res.syncedCount} analytics sources and updated algorithm rules.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Analytics & algorithm study failed." });
    } finally {
      setBusy(null);
    }
  };

  const handlePublishContentNow = async (itemId: string) => {
    if (!companyId) return;
    setBusy(`pub:${itemId}`);
    setBanner(null);
    try {
      const res = await api.publishStudioContentItem(companyId, itemId);
      await loadStudio(selectedCloneId, false);
      if (selectedContentItem?.id === itemId) setSelectedContentItem(res.item);
      setBanner({
        type: "success",
        text: `Published live to ${String(res.item.platform).toUpperCase()}${res.item.publishedUrl ? ` — ${res.item.publishedUrl}` : "!"}`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not publish post." });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveContentEdit = async () => {
    if (!companyId || !selectedContentItem) return;
    setBusy("save_content");
    try {
      const res = await api.updateStudioContentItem(companyId, selectedContentItem.id, {
        body: editContentBody,
        ...(editContentSchedule ? { scheduledFor: new Date(editContentSchedule).toISOString(), status: "SCHEDULED" } : {}),
      });
      setSelectedContentItem(res.item);
      await loadStudio(selectedCloneId, false);
      setBanner({ type: "success", text: "Content updated & scheduled." });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Failed to update content item." });
    } finally {
      setBusy(null);
    }
  };

  const handleTurnResearchIntoPost = async (item: any) => {
    if (!companyId) return;
    setBusy(`turn:${item.id}`);
    try {
      const cmo = clones.find((c) => c.studioDomain === "growth") || clones[0];
      await api.createStudioContentItem(companyId, {
        employeeId: cmo?.employeeId,
        employeeName: cmo?.name || "CMO",
        platform: connectedProviders.includes("x") ? "x" : connectedProviders.includes("linkedin") ? "linkedin" : "x",
        format: "post",
        status: connectedProviders.includes("x") || connectedProviders.includes("linkedin") ? "SCHEDULED" : "SCRIPTED",
        title: item.title.slice(0, 90),
        hook: item.contentAngle || item.title,
        body: `${item.contentAngle || item.title}\n\nInsight from ${item.community}: ${item.insight}`,
        pillar: "Market Research",
      });
      await loadStudio(selectedCloneId, false);
      setActiveTab("content");
      setBanner({ type: "success", text: "Added to Content Pipeline from Market Research signal." });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not create content item." });
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateSOP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !newSopTitle.trim()) return;
    setBusy("sop");
    try {
      await api.generateStudioSOP(companyId, {
        employeeId: newSopCloneId || undefined,
        title: newSopTitle.trim(),
      });
      setNewSopTitle("");
      await loadStudio(selectedCloneId, false);
      setBanner({ type: "success", text: "Generated and saved new Company SOP." });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not generate SOP." });
    } finally {
      setBusy(null);
    }
  };

  // Filtered Kanban tasks for War Room
  const visibleTasks = selectedCloneId
    ? tasks.filter((t) => String(t.assignedEmployeeId || t.assignedEmployee?.id || "") === selectedCloneId)
    : tasks;
  const backlogTasks = visibleTasks.filter((t) => ["PENDING", "QUEUED", "PLANNED", "WAITING_FOR_APPROVAL"].includes(t.status));
  const inProgressTasks = visibleTasks.filter((t) => ["IN_PROGRESS", "RUNNING", "BLOCKED"].includes(t.status));
  const doneTasks = visibleTasks.filter((t) => ["COMPLETED", "DONE"].includes(t.status));

  // Filtered Content Calendar items
  const filteredContent =
    contentPlatformFilter === "all"
      ? contentItems
      : contentItems.filter((c) => c.platform === contentPlatformFilter);
  const contentCols: Array<{ key: string; label: string; items: any[] }> = [
    { key: "IDEA", label: "Ideas", items: filteredContent.filter((c) => c.status === "IDEA") },
    { key: "SCRIPTED", label: "Scripts & Drafts", items: filteredContent.filter((c) => c.status === "SCRIPTED") },
    { key: "SCHEDULED", label: "Scheduled (Auto-Publish)", items: filteredContent.filter((c) => c.status === "SCHEDULED") },
    { key: "PUBLISHED", label: "Published & Tracked", items: filteredContent.filter((c) => c.status === "PUBLISHED" || c.status === "FAILED") },
  ];

  const totalImpressions = contentItems.reduce((acc, c) => acc + Number(c.metrics?.impressions || c.metrics?.views || 0), 0);
  const totalEngagements = contentItems.reduce(
    (acc, c) => acc + Number(c.metrics?.likes || 0) + Number(c.metrics?.replies || 0) + Number(c.metrics?.reposts || 0),
    0
  );

  const filteredDeliverables =
    deliverableFilterClone === "all"
      ? executions
      : executions.filter((e) => String(e.employeeId || "") === deliverableFilterClone);

  if (!companyId) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold text-zinc-950">No Active Workspace</h1>
          <p className="text-sm text-zinc-500">Complete onboarding first so Lloura can launch your autonomous AI workforce.</p>
          <Link href="/onboarding" className="inline-block px-5 py-2.5 rounded-full bg-zinc-950 text-white text-xs font-medium">
            Start Onboarding →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0C10] text-zinc-100">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* ─── Top Command Header (War Room Style) ───────────────────────────── */}
        <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                <span className={`w-2 h-2 rounded-full ${autonomyMode === "AUTOPILOT" ? "bg-emerald-400 animate-pulse" : "bg-blue-400"}`} />
                <span>Lloura Autonomous OS · {companyInfo?.name || "Workspace"}</span>
                <span className="text-zinc-600">|</span>
                <span className="text-zinc-400">
                  Agents Online {clones.filter((c) => c.status !== "PAUSED").length}/{clones.length}
                </span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                {activeTab === "war_room"
                  ? "War Room"
                  : activeTab === "content"
                  ? "Content & Social Engine"
                  : activeTab === "research"
                  ? "Market & Competitor Research"
                  : activeTab === "outbound"
                  ? "Outbound Lead Engine (Explee)"
                  : activeTab === "deliverables"
                  ? "Agent Deliverables Vault"
                  : "Agent Skills & Company SOPs"}
              </h1>
            </div>

            {/* Autonomy Mode Switcher + Autonomous Triggers */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-zinc-800 bg-[#0B0C10] p-1">
                {(["OFF", "COPILOT", "AUTOPILOT"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={busy === "autonomy"}
                    onClick={() => handleUpdateAutonomy({ autonomyMode: mode })}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      autonomyMode === mode
                        ? mode === "AUTOPILOT"
                          ? "bg-emerald-500 text-zinc-950"
                          : mode === "COPILOT"
                          ? "bg-[#2373F4] text-white"
                          : "bg-zinc-700 text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {mode === "AUTOPILOT" ? "Autopilot" : mode === "COPILOT" ? "Copilot" : "Off"}
                  </button>
                ))}
              </div>

              {autonomyMode === "AUTOPILOT" && (
                <select
                  value={autonomyInterval}
                  onChange={(e) => handleUpdateAutonomy({ autonomyIntervalMinutes: Number(e.target.value) })}
                  className="text-xs rounded-full border border-zinc-800 bg-[#0B0C10] px-3 py-1.5 text-zinc-300 focus:outline-none"
                >
                  <option value={15}>Every 15m</option>
                  <option value={30}>Every 30m</option>
                  <option value={60}>Every 60m</option>
                </select>
              )}

              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={handleFullAutopilotKickoff}
                className="px-4 py-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                {busy === "kickoff" ? "Running Full Kickoff…" : "Launch Weekly Kickoff"}
              </button>

              <button
                type="button"
                disabled={Boolean(busy) || clones.length === 0}
                onClick={handleRunAutonomousCycle}
                className="px-4 py-2 rounded-full bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer"
              >
                {busy === "cycle" ? "Executing Cycle…" : "Run Autonomous Cycle →"}
              </button>
            </div>
          </div>

          {/* Primary Studio Navigation Tabs (Matches Reference Video Sections) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "war_room", label: "War Room", count: visibleTasks.length },
                  { id: "content", label: "Content & Social", count: contentItems.length },
                  { id: "research", label: "Market Research", count: marketResearch.length },
                  { id: "outbound", label: "Outbound Leads" },
                  { id: "deliverables", label: "Deliverables", count: executions.length },
                  { id: "skills", label: "Skills & SOPs", count: sops.length },
                ] as Array<{ id: StudioTab; label: string; count?: number }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-[#2373F4] text-white"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800/70"
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${activeTab === tab.id ? "bg-white/20 text-white" : "bg-zinc-800 text-zinc-400"}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              {lastAutonomyRunAt && <span>Last cycle: {new Date(lastAutonomyRunAt).toLocaleTimeString()}</span>}
              {pendingApprovalsCount > 0 && (
                <Link href="/approvals" className="text-amber-300 hover:underline font-medium">
                  {pendingApprovalsCount} pending approval(s) →
                </Link>
              )}
              <Link href="/integrations" className="text-zinc-300 hover:text-white">
                {connectedProviders.length} apps connected
              </Link>
            </div>
          </div>
        </div>

        {/* ─── Status Banner ─────────────────────────────────────────────────── */}
        {banner && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 border ${
              banner.type === "error"
                ? "bg-rose-500/10 text-rose-200 border-rose-500/30"
                : banner.type === "success"
                ? "bg-emerald-500/10 text-emerald-200 border-emerald-500/30"
                : "bg-blue-500/10 text-blue-200 border-blue-500/30"
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: WAR ROOM (Active Agents Strip + 3-Col Operations Kanban)     */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "war_room" && (
          <div className="space-y-6">
            {/* Active Agents Strip (Every clone created dynamically appears here!) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Active Agents ({clones.length}) — click any clone to filter War Room or jump to Chat
                </span>
                <div className="flex items-center gap-2">
                  {selectedCloneId && (
                    <button
                      type="button"
                      onClick={() => handleSelectClone("")}
                      className="text-[11px] text-[#2373F4] hover:underline cursor-pointer"
                    >
                      Show All Agents
                    </button>
                  )}
                  <Link href="/employees/new" className="text-[11px] text-zinc-300 hover:text-white border border-zinc-700 rounded-full px-3 py-0.5">
                    + Hire Clone
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {clones.map((c) => {
                  const isSel = selectedCloneId === c.employeeId;
                  const agentTaskCount = tasks.filter((t) => String(t.assignedEmployeeId || "") === c.employeeId).length;
                  return (
                    <div
                      key={c.employeeId}
                      onClick={() => handleSelectClone(isSel ? "" : c.employeeId)}
                      className={`rounded-xl border p-3.5 cursor-pointer transition-all space-y-2.5 ${
                        isSel
                          ? "border-[#2373F4] bg-[#2373F4]/10"
                          : "border-zinc-800 bg-[#12141B] hover:border-zinc-600"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-white truncate">{c.name}</span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                            c.status === "WORKING"
                              ? "bg-blue-500/20 text-blue-300"
                              : c.status === "PAUSED"
                              ? "bg-zinc-700 text-zinc-400"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {c.status === "WORKING" ? "WORKING" : c.status === "PAUSED" ? "PAUSED" : "ONLINE"}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">{c.role}</div>
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80 text-[10px]">
                        <span className={`px-1.5 py-0.5 rounded border ${DOMAIN_PILL[c.studioDomain]}`}>{c.studioDomain}</span>
                        <Link
                          href={`/employees/${c.employeeId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-zinc-400 hover:text-white"
                        >
                          Chat ({agentTaskCount}) →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Operations Board (3-Column Kanban: BACKLOG | IN PROGRESS | DONE) */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Operations Board
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {[
                  { title: "BACKLOG", accent: "text-amber-300 border-amber-500/30", list: backlogTasks, canRun: true },
                  { title: "IN PROGRESS", accent: "text-blue-300 border-blue-500/30", list: inProgressTasks, canRun: false },
                  { title: "DONE", accent: "text-emerald-300 border-emerald-500/30", list: doneTasks, canRun: false },
                ].map((col) => (
                  <div key={col.title} className="rounded-2xl border border-zinc-800 bg-[#12141B] p-4 space-y-3 min-h-[260px]">
                    <div className={`flex items-center justify-between pb-2.5 border-b ${col.accent}`}>
                      <span className="text-xs font-mono font-semibold tracking-wider">{col.title}</span>
                      <span className="text-xs font-mono text-zinc-400">{col.list.length}</span>
                    </div>
                    {col.list.length === 0 ? (
                      <div className="py-10 text-center text-xs text-zinc-500">No tasks in {col.title.toLowerCase()}.</div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {col.list.slice(0, 15).map((t: any) => {
                          const owner = clones.find((c) => c.employeeId === String(t.assignedEmployeeId || ""));
                          return (
                            <div key={t.id} className="rounded-xl border border-zinc-800 bg-[#0B0C10] p-3 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-semibold text-zinc-100 leading-snug">{t.title}</div>
                                {col.canRun && (
                                  <button
                                    type="button"
                                    disabled={Boolean(busy)}
                                    onClick={() => handleRunTaskNow(t.id)}
                                    className="px-2 py-0.5 rounded bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-[10px] font-semibold shrink-0 cursor-pointer"
                                  >
                                    {busy === `task:${t.id}` ? "…" : "▶ Run"}
                                  </button>
                                )}
                              </div>
                              {(t.result || t.description) && (
                                <p className="text-[11px] text-zinc-400 line-clamp-2">{t.result || t.description}</p>
                              )}
                              <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1">
                                <span>{owner ? `${owner.name} · ${owner.role}` : "Assigned Agent"}</span>
                                <span className="font-mono">{t.priority || "MEDIUM"}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Lloura Product Brain: What Your Product Needs Next */}
            <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">What Lloura Says Your Product Needs Next ({plannedActions.length})</h2>
                  <p className="text-xs text-zinc-400">
                    Autonomous priority queue derived live from your code, deployments, market research, content calendar, and goals.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => loadStudio(selectedCloneId, true)}
                  className="text-xs text-zinc-300 hover:text-white border border-zinc-700 rounded-full px-3 py-1 cursor-pointer"
                >
                  ↻ Re-evaluate
                </button>
              </div>
              {loading ? (
                <div className="py-6 text-center text-xs text-zinc-500">Evaluating live product signals…</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {plannedActions.map((act) => (
                    <div key={act.id} className="rounded-xl border border-zinc-800 bg-[#0B0C10] p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border ${DOMAIN_PILL[act.studioDomain]}`}>
                            {act.employeeName} · {act.studioDomain}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">{act.actionType}</span>
                        </div>
                        <div className="text-xs font-semibold text-white">{act.title}</div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">{act.whyNow}</p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          handleExecuteStudioAction({
                            employeeId: act.employeeId,
                            actionType: act.actionType,
                            title: act.title,
                            whyNow: act.whyNow,
                            params: act.params,
                            trigger: "PLAYBOOK",
                          })
                        }
                        className="w-full py-1.5 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-40 text-zinc-950 text-xs font-semibold cursor-pointer"
                      >
                        {busy === `exec:${act.actionType}:${act.employeeId}` ? "Executing…" : `Execute with ${act.employeeName} →`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: CONTENT & SOCIAL ENGINE (Calendar, Scripts, Scheduler, Algo) */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "content" && (
          <div className="space-y-5">
            {/* Controls & Analytics KPI Strip */}
            <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {["all", "x", "linkedin", "instagram", "youtube", "tiktok"].map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setContentPlatformFilter(plat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                        contentPlatformFilter === plat
                          ? "bg-white text-zinc-950 border-white"
                          : "bg-[#0B0C10] text-zinc-400 border-zinc-800 hover:text-white"
                      }`}
                    >
                      {plat === "all" ? `All Channels (${contentItems.length})` : plat.toUpperCase()}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={handleGenerateWeeklyContent}
                    className="px-4 py-2 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    {busy === "weekly_content" ? "Building 7-Day Strategy…" : "+ Generate Weekly Strategy & Scripts"}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={handleStudyAlgorithm}
                    className="px-4 py-2 rounded-full border border-zinc-700 bg-[#0B0C10] hover:border-zinc-500 disabled:opacity-50 text-zinc-200 text-xs font-medium cursor-pointer"
                  >
                    {busy === "algo_study" ? "Studying Analytics & Algorithm…" : "Sync Analytics & Study Algorithm"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: "Total Calendar Items", value: contentItems.length },
                  { label: "Scheduled (Auto)", value: contentItems.filter((c) => c.status === "SCHEDULED").length },
                  { label: "Published Live", value: contentItems.filter((c) => c.status === "PUBLISHED").length },
                  { label: "Tracked Impressions", value: totalImpressions.toLocaleString() },
                  { label: "Likes / Replies / Shares", value: totalEngagements.toLocaleString() },
                ].map((k) => (
                  <div key={k.label} className="rounded-xl border border-zinc-800 bg-[#0B0C10] px-4 py-3">
                    <div className="text-lg font-semibold text-white tabular-nums">{k.value}</div>
                    <div className="text-[11px] text-zinc-400">{k.label}</div>
                  </div>
                ))}
              </div>

              {algorithmLearnings.length > 0 && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                    Active Algorithm Rules (Auto-Applied To Next Week&apos;s Posts)
                  </div>
                  <ul className="list-disc list-inside text-xs text-zinc-300 space-y-1">
                    {algorithmLearnings.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* 4-Column Content Pipeline Board */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {contentCols.map((col) => (
                <div key={col.key} className="rounded-2xl border border-zinc-800 bg-[#12141B] p-4 space-y-3 min-h-[340px]">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                    <span className="text-xs font-mono font-semibold text-zinc-200">{col.label}</span>
                    <span className="text-xs font-mono text-zinc-500">{col.items.length}</span>
                  </div>

                  {col.items.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">Empty</div>
                  ) : (
                    <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                      {col.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-zinc-800 bg-[#0B0C10] p-3.5 space-y-2.5 hover:border-zinc-600 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${PLATFORM_STYLE[item.platform] || "bg-zinc-700 text-white"}`}>
                              {item.platform} · {item.format}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400">
                              {item.dayOfWeek || ""}{" "}
                              {item.scheduledFor ? new Date(item.scheduledFor).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-white leading-snug">{item.title}</div>
                          {item.hook && <p className="text-[11px] text-zinc-300 italic">&ldquo;{item.hook}&rdquo;</p>}
                          <p className="text-[11px] text-zinc-400 line-clamp-3 whitespace-pre-wrap">{item.body}</p>

                          {item.status === "PUBLISHED" && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-zinc-800 text-[10px]">
                              <span className="text-emerald-400">
                                {item.metrics?.impressions || 0} views · {item.metrics?.likes || 0} likes · {item.metrics?.replies || 0} replies
                              </span>
                              {item.publishedUrl && (
                                <a href={item.publishedUrl} target="_blank" rel="noreferrer" className="text-[#2373F4] hover:underline">
                                  View Live →
                                </a>
                              )}
                            </div>
                          )}

                          {item.publishError && (
                            <div className="text-[10px] text-rose-400 bg-rose-500/10 rounded px-2 py-1">{item.publishError}</div>
                          )}

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedContentItem(item);
                                setEditContentBody(item.body || "");
                                setEditContentSchedule(
                                  item.scheduledFor ? new Date(item.scheduledFor).toISOString().slice(0, 16) : ""
                                );
                              }}
                              className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                            >
                              Open / Edit
                            </button>

                            {item.status !== "PUBLISHED" && (item.platform === "x" || item.platform === "linkedin") && (
                              <button
                                type="button"
                                disabled={Boolean(busy)}
                                onClick={() => handlePublishContentNow(item.id)}
                                className="px-2.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[10px] font-bold cursor-pointer"
                              >
                                {busy === `pub:${item.id}` ? "Publishing…" : "Publish Live"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Content / Script Editor Modal */}
            {selectedContentItem && (
              <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
                <div className="w-full max-w-2xl rounded-2xl border border-zinc-700 bg-[#12141B] p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${PLATFORM_STYLE[selectedContentItem.platform] || "bg-zinc-700"}`}>
                        {selectedContentItem.platform} · {selectedContentItem.format}
                      </span>
                      <h3 className="text-base font-semibold text-white mt-2">{selectedContentItem.title}</h3>
                    </div>
                    <button type="button" onClick={() => setSelectedContentItem(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                      ✕
                    </button>
                  </div>

                  {selectedContentItem.mediaNotes && (
                    <div className="rounded-xl bg-[#0B0C10] border border-zinc-800 p-3 text-xs text-zinc-300">
                      <strong className="text-zinc-100">Visual / B-Roll Notes:</strong> {selectedContentItem.mediaNotes}
                    </div>
                  )}

                  {selectedContentItem.algorithmNotes && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 text-xs text-emerald-200">
                      <strong>Algorithm Angle:</strong> {selectedContentItem.algorithmNotes}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Post Copy / Full Script</label>
                    <textarea
                      rows={9}
                      value={editContentBody}
                      onChange={(e) => setEditContentBody(e.target.value)}
                      className="w-full rounded-xl border border-zinc-700 bg-[#0B0C10] p-3 text-xs text-zinc-100 focus:outline-none focus:border-[#2373F4]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-zinc-400">Auto-Publish Schedule:</label>
                      <input
                        type="datetime-local"
                        value={editContentSchedule}
                        onChange={(e) => setEditContentSchedule(e.target.value)}
                        className="rounded-lg border border-zinc-700 bg-[#0B0C10] px-2.5 py-1.5 text-xs text-zinc-200"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveContentEdit}
                        disabled={busy === "save_content"}
                        className="px-4 py-2 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-xs font-semibold cursor-pointer"
                      >
                        {busy === "save_content" ? "Saving…" : "Save & Schedule"}
                      </button>
                      {(selectedContentItem.platform === "x" || selectedContentItem.platform === "linkedin") && (
                        <button
                          type="button"
                          onClick={() => handlePublishContentNow(selectedContentItem.id)}
                          className="px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
                        >
                          Publish Now
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: MARKET & COMPETITOR RESEARCH (Reddit Report / HN / X)        */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "research" && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                value={researchTopicInput}
                onChange={(e) => setResearchTopicInput(e.target.value)}
                placeholder="Optional topic or competitor (leave blank to auto-research your product's niche on Reddit, HN & X)…"
                className="flex-1 rounded-full border border-zinc-700 bg-[#0B0C10] px-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#2373F4]"
              />
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={handleRunMarketResearch}
                className="px-5 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {busy === "research" ? "Scraping Reddit, HN & X…" : "Run Live Market Research →"}
              </button>
            </div>

            {marketResearch.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-12 text-center space-y-2">
                <div className="text-sm font-medium text-white">No market research scraped yet</div>
                <p className="text-xs text-zinc-400">
                  Click <strong>Run Live Market Research</strong> so your CMO scrapes real Reddit, Hacker News, and X threads to uncover buyer pain points and viral hooks.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {marketResearch.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-zinc-800 bg-[#12141B] p-4 sm:p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-200">
                          {item.community || item.source}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${SENTIMENT_BADGE[item.sentiment] || SENTIMENT_BADGE.OPPORTUNITY}`}>
                          {item.sentiment}
                        </span>
                        <span className="text-[11px] text-zinc-400 font-mono">
                          ▲ {item.score || 0} · 💬 {item.commentsCount || 0}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.url && (
                          <a href={item.url} target="_blank" rel="noreferrer" className="text-[11px] text-zinc-400 hover:text-white">
                            Open Thread ↗
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={busy === `turn:${item.id}`}
                          onClick={() => handleTurnResearchIntoPost(item)}
                          className="px-3 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                        >
                          → Turn Into Post
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    {item.insight && (
                      <p className="text-xs text-zinc-300">
                        <strong className="text-zinc-100">CMO Takeaway:</strong> {item.insight}
                      </p>
                    )}
                    {item.contentAngle && (
                      <p className="text-xs text-emerald-300/90 bg-emerald-500/5 border border-emerald-500/20 rounded-xl px-3 py-2">
                        <strong>Content Hook:</strong> {item.contentAngle}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 4: OUTBOUND LEADS (Full Explee-style GTM Engine)                */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "outbound" && (
          <div className="rounded-2xl bg-white text-zinc-900 overflow-hidden">
            <CmoGrowthStudioPage />
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 5: DELIVERABLES VAULT ("Every deliverable from each agent")     */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "deliverables" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDeliverableFilterClone("all")}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                  deliverableFilterClone === "all" ? "bg-white text-zinc-950 border-white" : "bg-[#12141B] text-zinc-400 border-zinc-800"
                }`}
              >
                All Agents ({executions.length})
              </button>
              {clones.map((c) => (
                <button
                  key={c.employeeId}
                  type="button"
                  onClick={() => setDeliverableFilterClone(c.employeeId)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                    deliverableFilterClone === c.employeeId ? "bg-[#2373F4] text-white border-[#2373F4]" : "bg-[#12141B] text-zinc-400 border-zinc-800"
                  }`}
                >
                  {c.name} ({c.role})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredDeliverables.map((ex) => {
                const art = ex.artifact || {};
                const body = art.markdown || art.diagnosis || art.report || art.brief || "";
                const isOpen = selectedDeliverable?.id === ex.id;
                return (
                  <div key={ex.id} className="rounded-2xl border border-zinc-800 bg-[#12141B] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${DOMAIN_PILL[ex.studioDomain as StudioDomain] || DOMAIN_PILL.custom}`}>
                        {ex.employeeName} · {ex.employeeRole}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {ex.createdAt ? new Date(ex.createdAt).toLocaleString() : ""}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{ex.title}</h3>
                    <p className="text-xs text-zinc-400">{ex.summary}</p>
                    {art.url && (
                      <a href={art.url} target="_blank" rel="noreferrer" className="block text-xs text-[#2373F4] hover:underline">
                        Open Live Artifact ↗ {art.url}
                      </a>
                    )}
                    {body && (
                      <button
                        type="button"
                        onClick={() => setSelectedDeliverable(isOpen ? null : ex)}
                        className="text-xs font-medium text-emerald-300 hover:underline cursor-pointer"
                      >
                        {isOpen ? "Hide Full Deliverable ▲" : "Read Full Deliverable ▼"}
                      </button>
                    )}
                    {isOpen && body && (
                      <div className="mt-2 rounded-xl border border-zinc-800 bg-[#0B0C10] p-4 text-xs text-zinc-200 leading-relaxed max-h-96 overflow-y-auto">
                        <FormattedText text={body} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* TAB 6: SKILLS & SOPs ("Each agent's skills & all SOPs in one place")*/}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {activeTab === "skills" && (
          <div className="space-y-6">
            {/* Custom Mission Executor for ANY Clone */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customDirective.trim() || !customDirectiveCloneId) return;
                handleExecuteStudioAction({
                  employeeId: customDirectiveCloneId,
                  actionType: "custom.execute_responsibility",
                  title: customDirective.trim().slice(0, 120),
                  params: { directive: customDirective.trim() },
                  trigger: "CUSTOM_DIRECTIVE",
                });
                setCustomDirective("");
              }}
              className="rounded-2xl border border-zinc-800 bg-[#12141B] p-4 flex flex-col sm:flex-row gap-2.5"
            >
              <select
                value={customDirectiveCloneId}
                onChange={(e) => setCustomDirectiveCloneId(e.target.value)}
                className="rounded-full border border-zinc-700 bg-[#0B0C10] px-3.5 py-2 text-xs text-zinc-200"
              >
                {clones.map((c) => (
                  <option key={c.employeeId} value={c.employeeId}>
                    {c.name} ({c.role})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={customDirective}
                onChange={(e) => setCustomDirective(e.target.value)}
                placeholder="Assign any live autonomous skill or mission to this clone right now…"
                className="flex-1 rounded-full border border-zinc-700 bg-[#0B0C10] px-4 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#2373F4]"
              />
              <button
                type="submit"
                disabled={Boolean(busy) || !customDirective.trim()}
                className="px-5 py-2 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Run Mission →
              </button>
            </form>

            {/* Agent Skills Grouped By Every Clone */}
            <div className="space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Agent Skills (Dynamically Mapped To Every Clone You Created)
              </div>
              {clones.map((c) => (
                <div key={c.employeeId} className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm font-semibold text-white">{c.name}</h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${DOMAIN_PILL[c.studioDomain]}`}>
                        {c.role}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-500">{c.playbooks.length} autonomous skills</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {c.playbooks.map((pb) => (
                      <div key={pb.id} className="rounded-xl border border-zinc-800 bg-[#0B0C10] p-3.5 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-zinc-100">{pb.label}</div>
                          <p className="text-[11px] text-zinc-400 leading-relaxed">{pb.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            handleExecuteStudioAction({
                              employeeId: c.employeeId,
                              actionType: pb.actionType,
                              title: pb.label,
                              trigger: "PLAYBOOK",
                            })
                          }
                          className="w-full py-1.5 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-100 cursor-pointer"
                        >
                          {busy === `exec:${pb.actionType}:${c.employeeId}` ? "Running…" : "Run Skill →"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Company SOPs Library */}
            <div className="rounded-2xl border border-zinc-800 bg-[#12141B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Company SOPs Library ({sops.length})</h2>
                  <p className="text-xs text-zinc-400">Repeatable standard operating procedures owned and executed by your AI team.</p>
                </div>
                <form onSubmit={handleGenerateSOP} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newSopTitle}
                    onChange={(e) => setNewSopTitle(e.target.value)}
                    placeholder="New SOP title (e.g. Weekly Viral Video Pipeline)…"
                    className="rounded-full border border-zinc-700 bg-[#0B0C10] px-3.5 py-1.5 text-xs text-zinc-100 w-64"
                  />
                  <button
                    type="submit"
                    disabled={busy === "sop" || !newSopTitle.trim()}
                    className="px-4 py-1.5 rounded-full bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
                  >
                    {busy === "sop" ? "Generating…" : "+ Generate SOP"}
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {sops.map((sop) => (
                  <div key={sop.id} className="rounded-xl border border-zinc-800 bg-[#0B0C10] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">{sop.category}</span>
                      <span className="text-[10px] font-mono text-emerald-400">{sop.triggerSchedule}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{sop.title}</h3>
                    <p className="text-xs text-zinc-400">{sop.summary}</p>
                    {Array.isArray(sop.steps) && sop.steps.length > 0 && (
                      <ol className="list-decimal list-inside text-[11px] text-zinc-300 space-y-1 pt-1">
                        {sop.steps.map((st: string, i: number) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ol>
                    )}
                    <div className="text-[10px] text-zinc-500 pt-1">
                      Owner: <strong className="text-zinc-300">{sop.employeeName}</strong> ({sop.employeeRole})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LlouraStudioPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B0C10] p-8 text-center text-xs text-zinc-400">Loading Lloura War Room…</div>}>
      <LlouraStudioInner />
    </Suspense>
  );
}
