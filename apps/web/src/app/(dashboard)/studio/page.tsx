"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { FormattedText } from "@/components/FormattedText";
import CmoGrowthStudioPage from "../marketing/page";

type StudioDomain = "growth" | "engineering" | "operations" | "finance" | "custom";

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

const DOMAIN_BADGE: Record<StudioDomain, string> = {
  growth: "bg-emerald-50 text-emerald-800 border-emerald-200",
  engineering: "bg-blue-50 text-blue-800 border-blue-200",
  operations: "bg-amber-50 text-amber-800 border-amber-200",
  finance: "bg-purple-50 text-purple-800 border-purple-200",
  custom: "bg-zinc-100 text-zinc-800 border-zinc-200",
};

const STATUS_BADGE: Record<string, string> = {
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  RUNNING: "bg-blue-50 text-blue-800 border-blue-200",
  WAITING_FOR_APPROVAL: "bg-amber-50 text-amber-800 border-amber-200",
  FAILED: "bg-rose-50 text-rose-800 border-rose-200",
};

function LlouraStudioInner() {
  const { activeCompany } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const companyId = activeCompany?.id || "";
  const urlCloneId = searchParams?.get("clone") || "";

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const [selectedCloneId, setSelectedCloneId] = useState<string>(urlCloneId);
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const [autonomyMode, setAutonomyMode] = useState<"OFF" | "COPILOT" | "AUTOPILOT">("COPILOT");
  const [autonomyInterval, setAutonomyInterval] = useState<number>(30);
  const [lastAutonomyRunAt, setLastAutonomyRunAt] = useState<string | null>(null);

  const [clones, setClones] = useState<CloneProfile[]>([]);
  const [connectedProviders, setConnectedProviders] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState<any>({});
  const [detectedStack, setDetectedStack] = useState<string[]>([]);
  const [openFindings, setOpenFindings] = useState<any[]>([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);

  const [plannedActions, setPlannedActions] = useState<PlannedAction[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [expandedExecId, setExpandedExecId] = useState<string | null>(null);

  // Per-playbook optional input & custom directive runner
  const [playbookInputs, setPlaybookInputs] = useState<Record<string, string>>({});
  const [customDirective, setCustomDirective] = useState("");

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
        setTelemetry(data.telemetry || {});
        setDetectedStack(data.detectedStack || []);
        setOpenFindings(data.openFindings || []);
        setPendingApprovalsCount(data.pendingApprovalsCount || 0);
        setExecutions(data.executions || []);
        if (data.executions?.[0]?.id && !expandedExecId) {
          setExpandedExecId(data.executions[0].id);
        }

        if (alsoPlan) {
          const planRes = await api.planStudioNextActions(companyId, cid || undefined).catch(() => ({ actions: [] }));
          setPlannedActions(planRes.actions || []);
        }
      } catch (err: any) {
        setBanner({ type: "error", text: err?.message || "Failed to load Lloura Studio." });
      } finally {
        setLoading(false);
      }
    },
    [companyId, selectedCloneId, expandedExecId]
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
    setBanner(null);
    if (cloneId) router.replace(`/studio?clone=${encodeURIComponent(cloneId)}`);
    else router.replace("/studio");
  };

  const handleUpdateAutonomy = async (patch: { autonomyMode?: "OFF" | "COPILOT" | "AUTOPILOT"; autonomyIntervalMinutes?: number }) => {
    if (!companyId) return;
    setBusy("autonomy");
    setBanner(null);
    try {
      const res = await api.updateStudioAutonomy(companyId, patch);
      setAutonomyMode(res.autonomyMode);
      setAutonomyInterval(res.autonomyIntervalMinutes);
      setLastAutonomyRunAt(res.lastAutonomyRunAt);
      setBanner({
        type: "success",
        text:
          res.autonomyMode === "AUTOPILOT"
            ? `Autopilot enabled — Lloura will evaluate what ${companyInfo?.name || "your product"} needs every ${res.autonomyIntervalMinutes}m and execute safe actions autonomously.`
            : res.autonomyMode === "COPILOT"
            ? "Copilot mode active — Lloura continuously plans what your product needs next for 1-click execution."
            : "Autonomy paused — background cycles are turned off.",
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not update autonomy mode." });
    } finally {
      setBusy(null);
    }
  };

  const handleRefreshPlan = async () => {
    if (!companyId) return;
    setBusy("plan");
    setBanner(null);
    try {
      const res = await api.planStudioNextActions(companyId, selectedCloneId || undefined);
      setPlannedActions(res.actions || []);
      setBanner({
        type: "info",
        text: `Lloura evaluated live product state and ranked ${res.actions?.length || 0} next best action(s).`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Could not refresh next actions." });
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
      if (res.executed?.[0]?.id) setExpandedExecId(res.executed[0].id);
      const okCount = (res.executed || []).filter((e: any) => e.status === "COMPLETED").length;
      setBanner({
        type: "success",
        text: `Autonomous cycle completed: executed ${okCount}/${res.executed?.length || 0} real action(s)${
          res.escalatedApprovals?.length ? ` and queued ${res.escalatedApprovals.length} founder approval(s)` : ""
        }.`,
      });
    } catch (err: any) {
      setBanner({ type: "error", text: err?.message || "Autonomous cycle failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleExecuteAction = async (payload: {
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
      if (res.execution?.id) setExpandedExecId(res.execution.id);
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

  const selectedClone = clones.find((c) => c.employeeId === selectedCloneId) || null;

  if (!companyId) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold text-zinc-950">No Active Workspace</h1>
          <p className="text-sm text-zinc-500">Create a workspace and provision your AI team to activate Lloura Studio.</p>
          <Link href="/onboarding" className="inline-block px-5 py-2.5 rounded-full bg-zinc-950 text-white text-xs font-medium">
            Start Setup →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* ─── Top Command Header + Autonomy Mode Control ──────────────────────── */}
      <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#2373F4]">
              <span className={`w-2 h-2 rounded-full ${autonomyMode === "AUTOPILOT" ? "bg-emerald-500 animate-pulse" : "bg-[#2373F4]"}`} />
              Lloura Autonomous OS · {companyInfo?.name || "Workspace"}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">
              {selectedClone ? `${selectedClone.name} — ${selectedClone.studioTitle}` : "Lloura Autonomous Studio"}
            </h1>
            <p className="text-sm text-zinc-500 max-w-2xl">
              {selectedClone
                ? selectedClone.tagline
                : "Lloura reads your live product state, decides what needs to happen next across every clone you created, and starts executing automatically."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleRefreshPlan}
              className="px-4 py-2 rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-50 text-xs font-medium text-zinc-800 cursor-pointer"
            >
              {busy === "plan" ? "Evaluating Product…" : "↻ Re-evaluate Needs"}
            </button>
            <button
              type="button"
              disabled={Boolean(busy) || clones.length === 0}
              onClick={handleRunAutonomousCycle}
              className="px-5 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              {busy === "cycle"
                ? "Running Autonomous Cycle…"
                : selectedClone
                ? `Run ${selectedClone.name} Autonomously →`
                : "Run Autonomous Cycle Now →"}
            </button>
          </div>
        </div>

        {/* Autonomy Bar + Dynamic Clone Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-4 border-t border-zinc-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mr-1">
              Autonomy
            </span>
            {(["OFF", "COPILOT", "AUTOPILOT"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={busy === "autonomy"}
                onClick={() => handleUpdateAutonomy({ autonomyMode: mode })}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  autonomyMode === mode
                    ? mode === "AUTOPILOT"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : mode === "COPILOT"
                      ? "bg-[#2373F4] text-white border-[#2373F4]"
                      : "bg-zinc-900 text-white border-zinc-900"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
                }`}
              >
                {mode === "AUTOPILOT" ? "Autopilot (Auto-Execute)" : mode === "COPILOT" ? "Copilot" : "Off"}
              </button>
            ))}

            {autonomyMode === "AUTOPILOT" && (
              <select
                value={autonomyInterval}
                onChange={(e) => handleUpdateAutonomy({ autonomyIntervalMinutes: Number(e.target.value) })}
                className="text-xs rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-zinc-700 focus:outline-none"
              >
                <option value={15}>Every 15m</option>
                <option value={30}>Every 30m</option>
                <option value={60}>Every 60m</option>
              </select>
            )}

            {lastAutonomyRunAt && (
              <span className="text-[11px] text-zinc-400 ml-1">
                Last cycle: {new Date(lastAutonomyRunAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-400">{connectedProviders.length} connected apps</span>
            {pendingApprovalsCount > 0 && (
              <Link
                href="/approvals"
                className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-medium"
              >
                {pendingApprovalsCount} pending approval(s) →
              </Link>
            )}
          </div>
        </div>

        {/* Dynamic Clone Role Switcher — fits ANY clone created! */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => handleSelectClone("")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
              !selectedCloneId
                ? "bg-zinc-950 text-white border-zinc-950"
                : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400"
            }`}
          >
            All Clones · Product Brain ({clones.length})
          </button>

          {clones.map((c) => {
            const active = selectedCloneId === c.employeeId;
            return (
              <button
                key={c.employeeId}
                type="button"
                onClick={() => handleSelectClone(c.employeeId)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? "bg-[#2373F4] text-white border-[#2373F4] shadow-xs"
                    : "bg-white text-zinc-800 border-zinc-200 hover:border-[#2373F4]/50"
                }`}
              >
                <span className="font-semibold">{c.name}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"}`}>
                  {c.studioDomain}
                </span>
              </button>
            );
          })}

          <Link
            href="/employees/new"
            className="px-3 py-1.5 rounded-full text-xs font-medium border border-dashed border-zinc-300 text-zinc-500 hover:text-zinc-900 hover:border-zinc-500 transition-colors"
          >
            + Hire New Clone
          </Link>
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
          <button type="button" onClick={() => setBanner(null)} className="opacity-60 hover:opacity-100 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ─── Lloura Product Brain: "What Your Product Needs Next" ─────────────── */}
      <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              What Your Product Needs Next ({plannedActions.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Ranked dynamically by Lloura from your live code, deployments, leads, tasks, and goals. Click Execute on any action or run a full Autonomous Cycle.
            </p>
          </div>
          {detectedStack.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {detectedStack.slice(0, 6).map((tech) => (
                <span key={tech} className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F5F5F3] border border-zinc-200 text-zinc-700">
                  {tech}
                </span>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-zinc-400">Lloura is evaluating live product state across your team…</div>
        ) : plannedActions.length === 0 ? (
          <div className="rounded-xl bg-[#F5F5F3] p-6 text-center space-y-2">
            <div className="text-xs font-medium text-zinc-800">
              {clones.length === 0 ? "No AI Clones provisioned yet." : "Click Re-evaluate Needs to generate the next action queue."}
            </div>
            {clones.length === 0 && (
              <Link href="/employees/new" className="inline-block px-4 py-1.5 rounded-full bg-zinc-950 text-white text-xs font-medium">
                Create Your First Clone →
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {plannedActions.map((act) => {
              const isRunningThis = busy === `exec:${act.actionType}:${act.employeeId}`;
              return (
                <div
                  key={act.id}
                  className="rounded-2xl border border-zinc-200/90 bg-[#FAFAF8] p-4 flex flex-col justify-between gap-4 hover:border-[#2373F4]/40 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${DOMAIN_BADGE[act.studioDomain] || DOMAIN_BADGE.custom}`}>
                        {act.employeeName} · {act.studioDomain}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {act.riskLevel === "AUTO_SAFE" ? "Auto-Safe" : "Approval Gate"}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-950 leading-snug">{act.title}</h3>
                    <p className="text-xs text-zinc-600 leading-relaxed">{act.whyNow}</p>
                    <div className="text-[11px] text-zinc-500 pt-1">
                      <strong className="text-zinc-800">Impact:</strong> {act.expectedImpact}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      handleExecuteAction({
                        employeeId: act.employeeId,
                        actionType: act.actionType,
                        title: act.title,
                        whyNow: act.whyNow,
                        params: act.params,
                        trigger: "PLAYBOOK",
                      })
                    }
                    className="w-full py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition-colors"
                  >
                    {isRunningThis ? "Executing Live…" : `Execute with ${act.employeeName} →`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Role-Adaptive Dynamic Studio Workspace ──────────────────────────── */}
      {selectedClone && selectedClone.studioDomain === "growth" && (
        <div className="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden">
          <CmoGrowthStudioPage />
        </div>
      )}

      {selectedClone && selectedClone.studioDomain !== "growth" && (
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${DOMAIN_BADGE[selectedClone.studioDomain]}`}>
                  {selectedClone.role}
                </span>
                <span className="text-xs text-zinc-400">{selectedClone.department}</span>
              </div>
              <h2 className="text-lg font-semibold text-zinc-950">{selectedClone.studioTitle} Playbooks</h2>
              <p className="text-xs text-zinc-500">
                Dynamically adapted to {selectedClone.name}&apos;s role, connected tools, and responsibilities.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {selectedClone.recommendedIntegrations.map((prov) => {
                const ok = connectedProviders.includes(prov);
                return (
                  <Link
                    key={prov}
                    href="/integrations"
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      ok ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-white text-zinc-500 border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    {prov.toUpperCase()} {ok ? "✓" : "+"}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Engineering Telemetry Strip when CTO/Engineering clone is selected */}
          {selectedClone.studioDomain === "engineering" && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Repositories", value: Array.isArray(telemetry.repos) ? telemetry.repos.length : 0 },
                { label: "Open PRs", value: telemetry.openPrsTotal || 0 },
                { label: "Open Issues", value: telemetry.openIssuesTotal || 0 },
                { label: "Vercel Builds (Err)", value: `${telemetry.vercelReadyCount || 0} ok / ${telemetry.vercelErrorCount || 0} err` },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-[#F5F5F3] border border-zinc-200/70 px-4 py-3">
                  <div className="text-lg font-semibold text-zinc-950">{m.value}</div>
                  <div className="text-[11px] text-zinc-500">{m.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Executable Role Playbooks Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {selectedClone.playbooks.map((pb) => {
              const isRunning = busy === `exec:${pb.actionType}:${selectedClone.employeeId}`;
              return (
                <div key={pb.id} className="rounded-2xl border border-zinc-200 bg-[#FAFAF8] p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950">{pb.label}</h3>
                      <span className="text-[10px] font-mono text-zinc-400">{pb.actionType}</span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">{pb.description}</p>
                    {pb.inputHint && (
                      <input
                        type="text"
                        value={playbookInputs[pb.id] || ""}
                        onChange={(e) => setPlaybookInputs((prev) => ({ ...prev, [pb.id]: e.target.value }))}
                        placeholder={pb.inputHint}
                        className="w-full mt-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2373F4]"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      handleExecuteAction({
                        employeeId: selectedClone.employeeId,
                        actionType: pb.actionType,
                        title: pb.label,
                        params: playbookInputs[pb.id] ? { directive: playbookInputs[pb.id] } : {},
                        trigger: "PLAYBOOK",
                      })
                    }
                    className="w-full py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                  >
                    {isRunning ? "Running Live…" : `Run ${pb.label} →`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Instant Custom Directive Box for ANY Clone */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customDirective.trim()) return;
              handleExecuteAction({
                employeeId: selectedClone.employeeId,
                actionType: "custom.execute_responsibility",
                title: customDirective.trim().slice(0, 120),
                params: { directive: customDirective.trim() },
                trigger: "CUSTOM_DIRECTIVE",
              });
              setCustomDirective("");
            }}
            className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-zinc-100"
          >
            <input
              type="text"
              value={customDirective}
              onChange={(e) => setCustomDirective(e.target.value)}
              placeholder={`Give ${selectedClone.name} (${selectedClone.role}) any custom mission to execute right now…`}
              className="flex-1 rounded-full border border-zinc-200 px-4 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2373F4]"
            />
            <button
              type="submit"
              disabled={Boolean(busy) || !customDirective.trim()}
              className="px-5 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Execute Mission →
            </button>
          </form>
        </div>
      )}

      {/* ─── Verified Autonomous Execution Feed & Deliverable Inspector ───────── */}
      <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              Autonomous Execution Feed ({executions.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Live verified outcomes and deliverables produced by your clones.
            </p>
          </div>
          {openFindings.length > 0 && (
            <span className="text-xs text-zinc-400">{openFindings.length} open product findings tracked</span>
          )}
        </div>

        {executions.length === 0 ? (
          <div className="rounded-xl bg-[#F5F5F3] p-8 text-center text-xs text-zinc-500">
            No studio executions yet. Click <strong>Run Autonomous Cycle Now</strong> above and watch Lloura pick and execute the highest-leverage next moves for your product.
          </div>
        ) : (
          <div className="space-y-3">
            {executions.map((ex: any) => {
              const isOpen = expandedExecId === ex.id;
              const artifact = ex.artifact || {};
              const deliverableText = artifact.markdown || artifact.diagnosis || artifact.report || artifact.brief || "";
              return (
                <div key={ex.id} className="rounded-2xl border border-zinc-200/90 bg-[#FAFAF8] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedExecId(isOpen ? null : ex.id)}
                    className="w-full p-4 text-left flex flex-wrap items-center justify-between gap-3 hover:bg-zinc-100/50 transition-colors cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE[ex.status] || STATUS_BADGE.COMPLETED}`}>
                          {ex.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${DOMAIN_BADGE[ex.studioDomain as StudioDomain] || DOMAIN_BADGE.custom}`}>
                          {ex.employeeName} · {ex.employeeRole}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">{ex.trigger}</span>
                      </div>
                      <div className="text-sm font-semibold text-zinc-950 truncate">{ex.title}</div>
                      <p className="text-xs text-zinc-600 line-clamp-2">{ex.summary}</p>
                    </div>
                    <div className="text-[11px] text-zinc-400 shrink-0">
                      {ex.createdAt ? new Date(ex.createdAt).toLocaleString() : ""} · {isOpen ? "Hide ▲" : "Inspect ▼"}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 border-t border-zinc-200/70 bg-white space-y-4">
                      {ex.whyNow && (
                        <div className="text-xs text-zinc-600 bg-[#F5F5F3] rounded-xl px-3.5 py-2.5">
                          <strong className="text-zinc-900">Why Lloura triggered this:</strong> {ex.whyNow}
                        </div>
                      )}

                      {artifact.url && (
                        <a
                          href={artifact.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2373F4] hover:underline"
                        >
                          Open Live External Artifact → {artifact.url}
                        </a>
                      )}

                      {Array.isArray(artifact.topProspects || artifact.prospects) && (artifact.topProspects || artifact.prospects).length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Discovered Real Prospects</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(artifact.topProspects || artifact.prospects).map((p: any, idx: number) => (
                              <div key={idx} className="rounded-xl border border-zinc-200 p-2.5 text-xs flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-semibold text-zinc-900 truncate">{p.companyName}</div>
                                  <div className="text-[11px] text-zinc-500 truncate">{p.email || p.domain}</div>
                                </div>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                                  {p.fitScore}% fit
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {deliverableText && (
                        <div className="rounded-xl border border-zinc-200/80 bg-[#FAFAF8] p-4 text-xs text-zinc-800 leading-relaxed">
                          <FormattedText text={deliverableText} />
                        </div>
                      )}

                      {Array.isArray(ex.steps) && ex.steps.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Execution Trace</div>
                          {ex.steps.map((s: any, idx: number) => (
                            <div key={idx} className="text-[11px] text-zinc-600 font-mono flex items-start gap-2">
                              <span className={s.status === "ERROR" ? "text-rose-600" : "text-emerald-700"}>[{s.step}]</span>
                              <span>{s.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LlouraStudioPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-zinc-400">Loading Lloura Autonomous Studio…</div>}>
      <LlouraStudioInner />
    </Suspense>
  );
}
