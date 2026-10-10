"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import InteractiveWorkflowCanvas from "@/components/InteractiveWorkflowCanvas";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  AIEmployee,
  Task,
  ApprovalRequest,
  ActivityLog,
  ConnectedAccount,
} from "@/lib/api";

function renderProviderLogo(provider: string) {
  const p = (provider || "").toLowerCase();
  if (p.includes("github")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
      </svg>
    );
  }
  if (p.includes("slack")) {
    return (
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
        <path fill="#E01E5A" d="M6 15a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zm0 2.5a2.5 2.5 0 0 1 2.5-2.5H11v2.5a2.5 2.5 0 1 1-5 0z"/>
        <path fill="#36C5F0" d="M9 6a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zm-2.5 0A2.5 2.5 0 0 1 9 3.5h2.5V6a2.5 2.5 0 1 1-5 0z"/>
        <path fill="#2EB67D" d="M18 9a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm0-2.5a2.5 2.5 0 0 1-2.5 2.5H13V6.5a2.5 2.5 0 1 1 5 0z"/>
        <path fill="#ECB22E" d="M15 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm2.5 0a2.5 2.5 0 0 1-2.5 2.5H12.5V18a2.5 2.5 0 1 1 5 0z"/>
      </svg>
    );
  }
  if (p.includes("gmail") || p.includes("google")) {
    return (
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22 6.5V18a2 2 0 0 1-2 2h-3v-8.5L22 6.5z"/>
        <path fill="#34A853" d="M2 6.5V18a2 2 0 0 0 2 2h3v-8.5L2 6.5z"/>
        <path fill="#EA4335" d="M17 4l-5 3.5L7 4H4a2 2 0 0 0-2 2.5L12 14l10-7.5A2 2 0 0 0 20 4h-3z"/>
        <path fill="#FBBC04" d="M7 4h10v3.5L12 11 7 7.5V4z"/>
      </svg>
    );
  }
  if (p.includes("linear")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-indigo-600" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3.5 18.5L18.5 3.5M3.5 12.5L12.5 3.5M3.5 6.5L6.5 3.5M11.5 20.5L20.5 11.5M17.5 20.5L20.5 17.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (p.includes("notion")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4.459 4.208c.746.606 1.026.56 2.424.466l11.666-.746c.42 0 .047-.326-.093-.42L16.2.986c-.467-.373-.7-.466-1.54-.42L2.73 1.359c-.42.047-.56.28-.373.513l2.102 2.336zm1.12 3.638v14.041c0 .7.373.933 1.12.887l14.28-.887c.746-.047.933-.513.933-1.12V6.726c0-.606-.233-.887-.84-.84l-14.56.84c-.653.047-.933.373-.933 1.12zm13.16.84v12.268l-4.2-2.333V6.353l4.2 2.333zM9.826 8.593h2.333v9.893H9.826V8.593z" />
      </svg>
    );
  }
  if (p.includes("stripe")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-indigo-600" viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.763-1.444 2.112-1.444 2.517 0 4.158 1.06 4.975 1.67L19.4 3.35C18.069 2.296 15.897 1.5 12.981 1.5c-4.469 0-7.534 2.37-7.534 6.275 0 5.86 8.04 4.887 8.04 7.4 0 .998-.87 1.624-2.33 1.624-2.684 0-4.887-1.426-5.834-2.193L3.6 18.274C5.23 19.645 7.828 20.5 11.082 20.5c4.767 0 7.834-2.37 7.834-6.425 0-6.196-4.94-5.118-4.94-4.925z" />
      </svg>
    );
  }
  if (p.includes("vercel")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1L24 22H0L12 1Z" />
      </svg>
    );
  }
  if (p.includes("sentry")) {
    return (
      <svg className="w-5 h-5 shrink-0 text-slate-900" viewBox="0 0 24 24" fill="currentColor">
        <path d="M16.5 3L8.5 21H12.5L20.5 3H16.5ZM3.5 21H7.5L11.5 12H7.5L3.5 21Z" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5 shrink-0 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );
}

export default function OverviewPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [employees, setEmployees] = useState<AIEmployee[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [integrations, setIntegrations] = useState<ConnectedAccount[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [workflowOpen, setWorkflowOpen] = useState<boolean>(false);
  const [timeStr, setTimeStr] = useState<string>("");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Daily Briefing modal & audio state
  const [isBriefingModalOpen, setIsBriefingModalOpen] = useState<boolean>(false);
  const [briefingPlaying, setBriefingPlaying] = useState<boolean>(false);
  const [briefingCopied, setBriefingCopied] = useState<boolean>(false);

  // Cancel speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Keyboard listener (Escape to close briefing modal) & background scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isBriefingModalOpen) {
        setIsBriefingModalOpen(false);
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          setBriefingPlaying(false);
        }
      }
    };
    if (isBriefingModalOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isBriefingModalOpen]);

  // Real-time clock update
  useEffect(() => {
    const updateTime = () => {
      setTimeStr(new Date().toLocaleTimeString("en-US", { hour12: false }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch real backend data
  const loadDashboardData = useCallback(async (isSilent = false) => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const [empRes, taskRes, appRes, actRes, intRes] = await Promise.allSettled([
        api.getEmployees(companyId),
        api.getTasks(companyId),
        api.getApprovals(companyId),
        api.getActivity(companyId, 20),
        api.getIntegrations(companyId),
      ]);

      if (empRes.status === "fulfilled") setEmployees(empRes.value.employees || []);
      if (taskRes.status === "fulfilled") setTasks(taskRes.value.tasks || []);
      if (appRes.status === "fulfilled") setApprovals(appRes.value.approvals || []);
      if (actRes.status === "fulfilled") setActivities(actRes.value.activities || []);
      if (intRes.status === "fulfilled") setIntegrations(intRes.value.connections || []);

      if (
        empRes.status === "rejected" &&
        taskRes.status === "rejected" &&
        appRes.status === "rejected"
      ) {
        console.warn("Backend API unavailable or initializing...");
      }
    } catch (err: any) {
      console.error("Dashboard error:", err);
      setError("Unable to sync with live API. Retrying connection...");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [companyId]);

  // Initial load & 10s auto-polling loop
  useEffect(() => {
    loadDashboardData(false);
    const interval = setInterval(() => {
      loadDashboardData(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [loadDashboardData]);

  // Pause / Resume Employee Action
  const handleToggleEmployeeStatus = async (employee: AIEmployee) => {
    if (!companyId) return;
    setActionLoadingId(employee.id);
    try {
      if (employee.status === "PAUSED") {
        await api.resumeEmployee(companyId, employee.id);
      } else {
        await api.pauseEmployee(companyId, employee.id);
      }
      await loadDashboardData(true);
    } catch (err: any) {
      alert(`Action failed: ${err?.message || "Error updating employee"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Approve Request Action
  const handleApprove = async (approvalId: string) => {
    if (!companyId) return;
    setActionLoadingId(approvalId);
    try {
      await api.approveAction(companyId, approvalId);
      await loadDashboardData(true);
    } catch (err: any) {
      alert(`Approval failed: ${err?.message || "Error approving request"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Reject Request Action
  const handleReject = async (approvalId: string) => {
    if (!companyId) return;
    const reason = prompt("Enter rejection reason:");
    if (!reason) return;
    setActionLoadingId(approvalId);
    try {
      await api.rejectAction(companyId, approvalId, reason);
      await loadDashboardData(true);
    } catch (err: any) {
      alert(`Rejection failed: ${err?.message || "Error rejecting request"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Dynamically computed metrics
  const activeEmployeesCount = employees.filter((e) => e.status !== "PAUSED").length;
  const runningTasksCount = tasks.filter((t) => ["IN_PROGRESS", "PENDING"].includes(t.status)).length;
  const pendingApprovalsCount = approvals.filter((a) => a.status === "PENDING").length;
  const activeIntegrationsCount = integrations.filter((i) => i.status === "CONNECTED").length;

  const isEmptyState = !loading && employees.length === 0;

  // Computed Daily Briefing Narrative & Context
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, []);

  const briefingNarrative = useMemo(() => {
    const companyName = activeCompany?.name || "your organization";
    const totalEmp = employees.length;
    const activeEmp = employees.filter((e) => e.status !== "PAUSED").length;
    const workingEmp = employees.filter((e) => e.status === "WORKING").length;
    const inProgressTasks = tasks.filter((t) => ["IN_PROGRESS", "PENDING"].includes(t.status));
    const urgentTasks = tasks.filter((t) => t.priority === "URGENT" || t.priority === "HIGH");
    const pendingApps = approvals.filter((a) => a.status === "PENDING");
    const connCount = integrations.filter((i) => i.status === "CONNECTED").length;

    if (totalEmp === 0) {
      return `Welcome to ${companyName}. Your autonomous AI operations environment is initialized and awaiting its initial workforce deployment. Follow the onboarding directives below to deploy specialized agents, connect workspace tools, and dispatch your first workflow.`;
    }

    let narrative = `Good day. Across ${companyName}, your autonomous workforce currently deploys ${totalEmp} AI employees (${activeEmp} operational, ${workingEmp} actively executing). `;

    if (inProgressTasks.length > 0) {
      narrative += `There are ${inProgressTasks.length} directives actively running in production${
        urgentTasks.length > 0 ? `, with ${urgentTasks.length} prioritized high-risk` : ""
      }. `;
    } else {
      narrative += `All task queues are currently cleared and ready for new operational directives. `;
    }

    if (pendingApps.length > 0) {
      narrative += `Attention required: ${pendingApps.length} governance ${
        pendingApps.length === 1 ? "action is" : "actions are"
      } paused awaiting human executive sign-off. `;
    } else {
      narrative += `Governance protocols report zero blocked approvals with full PIA&T safety compliance. `;
    }

    if (connCount > 0) {
      narrative += `Telemetry verifies ${connCount} active workspace ${
        connCount === 1 ? "integration" : "integrations"
      } operating nominally with valid credentials.`;
    } else {
      narrative += `Connect workspace integrations to unlock grounded tool execution across your tooling stack.`;
    }

    return narrative;
  }, [activeCompany?.name, employees, tasks, approvals, integrations]);

  const handleCloseBriefingModal = () => {
    setIsBriefingModalOpen(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setBriefingPlaying(false);
    }
  };

  const handleToggleAudio = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Audio speech synthesis is not supported in this browser.");
      return;
    }
    if (briefingPlaying) {
      window.speechSynthesis.cancel();
      setBriefingPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(briefingNarrative);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => setBriefingPlaying(false);
    utterance.onerror = () => setBriefingPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setBriefingPlaying(true);
  };

  const handleCopyBriefing = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      const summaryText = `EXECUTIVE DAILY BRIEFING — ${activeCompany?.name || "Clone"}
Date: ${todayFormatted} (${timeStr || "Live"})

OPERATIONAL SYNTHESIS:
${briefingNarrative}

KEY METRICS:
- Autonomous Workforce: ${employees.length} AI Employees (${activeEmployeesCount} active, ${employees.filter(e => e.status === "WORKING").length} executing)
- Directives In-Flight: ${runningTasksCount} active tasks
- Pending Approvals: ${pendingApprovalsCount} awaiting sign-off
- Connected Tool Integrations: ${activeIntegrationsCount} active services

Clone Autonomous Operations Platform.`;
      await navigator.clipboard.writeText(summaryText);
      setBriefingCopied(true);
      setTimeout(() => setBriefingCopied(false), 2000);
    }
  };

  const STAT_TILES = [
    {
      id: "agents",
      label: "AI Employees",
      value: String(employees.length || 0),
      note: `${activeEmployeesCount} currently active`,
      tag: "WORKFORCE",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60 flex items-center justify-center shrink-0 shadow-xs">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
      ),
    },
    {
      id: "tasks",
      label: "Tasks Executing",
      value: String(runningTasksCount || 0),
      note: `${tasks.length} total assigned`,
      tag: "EXECUTION",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 border border-violet-200/60 flex items-center justify-center shrink-0 shadow-xs">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      ),
    },
    {
      id: "approvals",
      label: "Pending Actions",
      value: String(pendingApprovalsCount || 0),
      note: pendingApprovalsCount > 0 ? "Requires sign-off" : "All cleared",
      tag: "GOVERNANCE",
      href: "/approvals",
      urgent: pendingApprovalsCount > 0,
      icon: (
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border shadow-xs ${
          pendingApprovalsCount > 0
            ? "bg-amber-50 text-amber-700 border-amber-200/70"
            : "bg-emerald-50 text-emerald-600 border-emerald-200/60"
        }`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
      ),
    },
    {
      id: "integrations",
      label: "Tool Connections",
      value: String(integrations.length || 0),
      note: `${activeIntegrationsCount} active tokens`,
      tag: "INTEGRATIONS",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0 shadow-xs">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
      {/* ─── ERROR BANNER ─────────────────────────────────────────────────── */}
      {error && (
        <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/90 text-amber-900 text-xs font-mono flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData(false)}
            className="px-3 py-1.5 rounded-lg bg-amber-100/80 hover:bg-amber-200/80 border border-amber-300/80 text-amber-900 font-semibold cursor-pointer transition-colors shadow-xs"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* ─── OVERVIEW EXECUTIVE HEADER ───────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 font-sans">
              Operations Overview
            </h1>
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              LIVE TELEMETRY
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-sans">
            Autonomous multi-agent workforce orchestration for {activeCompany?.name || "your organization"}.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsBriefingModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            <span>Daily Briefing</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-bold">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => loadDashboardData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            title="Refresh live telemetry"
          >
            <svg className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="hidden sm:inline">{refreshing ? "Syncing…" : "Sync"}</span>
          </button>
        </div>
      </div>

      {/* ─── STAT TILES GRID ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_TILES.map((tile) => {
          const content = (
            <div
              key={tile.id}
              className={`rounded-xl bg-white border p-5 transition-all relative shadow-xs hover:shadow-sm ${
                tile.urgent
                  ? "border-amber-300 bg-amber-50/20"
                  : "border-slate-200/90 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono font-bold tracking-widest text-slate-500 uppercase px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/60">
                  {tile.tag}
                </span>
                {tile.icon}
              </div>
              <div className="text-3xl font-bold font-sans tracking-tight text-slate-900">
                {loading ? <span className="opacity-30">...</span> : tile.value}
              </div>
              <div className="text-[13px] font-medium text-slate-600 mt-1">
                {tile.label}
              </div>
              <div className="text-[12px] text-slate-500 font-sans mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span>{tile.note}</span>
                {tile.urgent && (
                  <span className="text-[10px] font-bold text-amber-700 font-mono px-2 py-0.5 rounded-md bg-amber-100/70 border border-amber-200">
                    ACTION
                  </span>
                )}
              </div>
            </div>
          );

          return tile.href ? (
            <Link key={tile.id} href={tile.href}>
              {content}
            </Link>
          ) : (
            content
          );
        })}
      </div>

      {/* ─── ZERO DATA ONBOARDING BANNER (SHOWS ONLY WHEN NO EMPLOYEES/DATA EXIST) ────── */}
      {isEmptyState ? (
        <div className="rounded-xl bg-white border border-slate-200/90 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-mono font-semibold mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                WORKSPACE ONBOARDING
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Set Up {activeCompany?.name || "Your Workspace"} AI Workforce
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
                Deploy specialized AI teammates with dedicated permissions, connect your existing tools, and dispatch your first workflow directive.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Hire Employee */}
            <div className="rounded-xl p-6 border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-xs hover:shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">1. Hire & Deploy Teammates</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Deploy roles like AI CTO, Support Agent, SDR, or CMO with system prompts, permissions, and spend caps.
                  </p>
                </div>
              </div>
              <Link
                href="/employees/new"
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold text-center transition-colors block shadow-xs"
              >
                + Deploy Teammate →
              </Link>
            </div>

            {/* Card 2: Connect Tools */}
            <div className="rounded-xl p-6 border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-xs hover:shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">2. Connect Application Tools</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Grant secure OAuth permissions to GitHub repositories, Slack, Linear, Notion, or Gmail for task execution.
                  </p>
                </div>
              </div>
              <Link
                href="/integrations"
                className="w-full py-2.5 px-4 rounded-lg bg-white border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-semibold text-center transition-colors block shadow-xs"
              >
                Connect App Tools →
              </Link>
            </div>

            {/* Card 3: Dispatch Task */}
            <div className="rounded-xl p-6 border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-xs hover:shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">3. Dispatch First Directive</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Assign a natural prompt directive with safety thresholds and approval sign-off requirements.
                  </p>
                </div>
              </div>
              <Link
                href="/tasks/new"
                className="w-full py-2.5 px-4 rounded-lg bg-white border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-semibold text-center transition-colors block shadow-xs"
              >
                Dispatch Task →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* ─── DATA SECTIONS (RENDERED ONLY WHEN DATA EXISTS) ───────────────── */
        <>
          {/* ─── MAIN TWO-COLUMN SECTION ──────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* LEFT (2 Cols): AI Employees Workforce */}
            <div className="lg:col-span-2 rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    Active AI Employees ({employees.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live status and active tasks in {activeCompany?.name || "Your Workspace"}
                  </p>
                </div>
                <Link
                  href="/employees"
                  className="text-xs font-mono text-blue-600 hover:text-blue-700 font-semibold"
                >
                  Manage All →
                </Link>
              </div>

              <div className="divide-y divide-slate-100 flex-1">
                {employees.map((emp) => {
                  const isPaused = emp.status === "PAUSED";
                  const assignedTasks = tasks.filter((t) => t.assignedEmployee?.id === emp.id);
                  const currentTask = assignedTasks[0]?.title || emp.shortDescription || "Available for tasks";

                  return (
                    <div
                      key={emp.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-mono font-bold shrink-0 shadow-xs">
                          {emp.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {emp.name}
                            </h3>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                              {emp.role}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 truncate mt-1">
                            <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                              TASK:
                            </span>
                            {currentTask}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                            isPaused
                              ? "bg-slate-100 text-slate-500 border-slate-200"
                              : emp.status === "WORKING"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          ● {emp.status}
                        </span>

                        <button
                          onClick={() => handleToggleEmployeeStatus(emp)}
                          disabled={actionLoadingId === emp.id}
                          className="text-[11px] font-mono font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                        >
                          {actionLoadingId === emp.id
                            ? "..."
                            : isPaused
                            ? "Resume"
                            : "Pause"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT (1 Col): Activity Stream & Pending Approvals */}
            <div className="space-y-6">
              {/* Pending Approvals Card */}
              {pendingApprovalsCount > 0 && (
                <div className="rounded-xl bg-amber-50/40 border border-amber-200/90 p-5 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-amber-700 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      <span className="text-xs font-mono font-bold text-amber-900 uppercase">
                        Action Approvals ({pendingApprovalsCount})
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100/70 border border-amber-200 px-2 py-0.5 rounded-md">
                      HIGH RISK
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {approvals
                      .filter((a) => a.status === "PENDING")
                      .map((app) => (
                        <div key={app.id} className="p-3.5 rounded-lg bg-white border border-amber-200/80 text-xs space-y-2 shadow-xs">
                          <div className="font-semibold text-slate-900">
                            {app.actionName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            Tool: <span className="text-slate-800 font-bold">{app.toolName}</span>
                          </div>
                          {app.riskReason && (
                            <div className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-md border border-amber-200/60">
                              {app.riskReason}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1.5">
                            <button
                              onClick={() => handleApprove(app.id)}
                              disabled={actionLoadingId === app.id}
                              className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-[11px] font-semibold cursor-pointer shadow-xs transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReject(app.id)}
                              disabled={actionLoadingId === app.id}
                              className="flex-1 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-semibold cursor-pointer shadow-xs transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Activity Stream */}
              <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    Live Audit Stream
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    REAL-TIME
                  </span>
                </div>

                <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                  {activities.map((act) => (
                    <div key={act.id} className="px-5 py-3 text-xs space-y-1 hover:bg-slate-50/60 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{act.actorName}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {act.createdAt ? new Date(act.createdAt).toLocaleTimeString() : "Just now"}
                        </span>
                      </div>
                      <p className="text-slate-600 font-mono text-[11px]">
                        <span className="text-blue-600 font-bold">{act.action}</span>{" "}
                        {act.resource}
                      </p>
                      {act.details && (
                        <p className="text-[10px] text-slate-400 truncate">{act.details}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ─── TOOL CONNECTIONS & CANVAS STRIP ──────────────────────────────── */}
          <div className="rounded-xl bg-white border border-slate-200/90 p-5 space-y-4 shadow-xs">
            <div className="grid grid-cols-1 gap-3 md:gap-0 md:flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Connected Tool Integrations ({integrations.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active OAuth connections used by AI Employees
                </p>
              </div>
              <Link
                href="/integrations"
                className="text-xs font-mono text-blue-600 hover:text-blue-700 font-semibold"
              >
                + Connect Tool →
              </Link>
            </div>

            {integrations.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {integrations.map((conn) => (
                  <div
                    key={conn.id}
                    className="rounded-xl p-3.5 border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 flex flex-col justify-between shadow-xs transition-all"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0 shadow-xs">
                        {renderProviderLogo(conn.provider)}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        ACTIVE
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 font-mono uppercase block">
                        {conn.provider}
                      </span>
                      <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {conn.accountName || conn.accountEmail || "Connected"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { name: "GitHub", provider: "github", note: "Code & PRs" },
                  { name: "Slack", provider: "slack", note: "Alerts & bots" },
                  { name: "Google", provider: "gmail", note: "Email & Calendar" },
                  { name: "Linear", provider: "linear", note: "Issues & tasks" },
                  { name: "Notion", provider: "notion", note: "Wiki & docs" },
                  { name: "Stripe", provider: "stripe", note: "Billing & revenue" },
                ].map((app) => (
                  <Link
                    key={app.provider}
                    href="/integrations"
                    className="rounded-xl p-3.5 border border-slate-200/90 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300 flex flex-col justify-between shadow-xs hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0 shadow-xs">
                        {renderProviderLogo(app.provider)}
                      </div>
                      <span className="text-[10px] font-mono font-medium text-slate-400 group-hover:text-blue-600 transition-colors">
                        + Connect
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 font-mono block">
                        {app.name}
                      </span>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        {app.note}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* ─── WORKFLOW CANVAS COLLAPSIBLE STRIP ───────────────────────────── */}
          <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
            <button
              onClick={() => setWorkflowOpen(!workflowOpen)}
              className="w-full p-5 grid grid-cols-1 gap-3 md:flex items-center justify-between hover:bg-slate-50/70 transition-colors cursor-pointer"
            >
              <div className="md:flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                <div className="text-left">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    Interactive Multi-Agent Execution Canvas
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Visual node orchestration trace & system output terminal
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg shadow-xs">
                {workflowOpen ? (
                  <>
                    <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                    </svg>
                    Collapse Canvas
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                    Expand Canvas
                  </>
                )}
              </span>
            </button>

            {workflowOpen && (
              <div className="border-t border-slate-200 p-4 bg-slate-50/50">
                <InteractiveWorkflowCanvas />
              </div>
            )}
          </div>
        </>
      )}

      {/* ─── FLOATING PULSATING DAILY BRIEF TRIGGER (BOTTOM RIGHT) ───────── */}
      <div className="fixed bottom-6 right-6 z-40 flex items-center gap-3">
        {/* Subtle tooltip / label on desktop */}
        <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/95 backdrop-blur-md text-white border border-slate-700/80 shadow-xl text-xs font-medium tracking-wide">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
          </span>
          <span>Daily Briefing</span>
          {pendingApprovalsCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-mono text-[10px] font-bold">
              {pendingApprovalsCount} ALERTS
            </span>
          )}
        </div>

        {/* Pulsating Floating Trigger Button */}
        <button
          onClick={() => setIsBriefingModalOpen(true)}
          aria-label="Open Daily Operations Briefing"
          title="Open Daily Operations Briefing"
          className="relative group p-0 w-14 h-14 rounded-full bg-slate-950 text-white shadow-2xl border border-slate-700/80 hover:border-slate-500 flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer focus:outline-none focus:ring-4 focus:ring-slate-900/30"
        >
          {/* Ambient pulsating wave ring */}
          <span className="absolute -inset-1 rounded-full bg-blue-500/30 animate-ping opacity-75 group-hover:opacity-100 pointer-events-none" />
          <span className="absolute -inset-2.5 rounded-full border border-blue-400/20 animate-pulse pointer-events-none" />

          {/* Center SVG Icon */}
          <div className="relative z-10 flex items-center justify-center">
            <svg className="w-6 h-6 text-white group-hover:text-blue-300 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
          </div>

          {/* Badge count or health dot */}
          {pendingApprovalsCount > 0 ? (
            <span className="absolute -top-1 -right-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-slate-950 font-mono text-[10px] font-extrabold shadow-md border-2 border-slate-950">
              {pendingApprovalsCount}
            </span>
          ) : (
            <span className="absolute top-0 right-0 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 border-2 border-slate-950">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </span>
          )}
        </button>
      </div>

      {/* ─── DAILY BRIEFING MODAL WITH OVERLAY ──────────────────────────── */}
      {isBriefingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="briefing-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseBriefingModal();
          }}
        >
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white shrink-0">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                  </svg>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                    <span className="text-[10px] font-mono font-bold tracking-widest text-slate-500 uppercase px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                      DAILY OPERATIONAL DIGEST
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {todayFormatted} · {timeStr || "Live"}
                    </span>
                    {isEmptyState ? (
                      <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        ONBOARDING DIRECTIVE
                      </span>
                    ) : pendingApprovalsCount > 0 ? (
                      <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        ATTENTION REQUIRED ({pendingApprovalsCount})
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        WORKFORCE OPERATIONAL
                      </span>
                    )}
                  </div>
                  <h2 id="briefing-modal-title" className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-1 font-sans">
                    Executive Operations Brief
                  </h2>
                </div>
              </div>

              {/* Utility controls */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  onClick={handleToggleAudio}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer shadow-xs ${
                    briefingPlaying
                      ? "bg-blue-50 border-blue-300 text-blue-700"
                      : "bg-white border-slate-200/90 text-slate-700 hover:bg-slate-50"
                  }`}
                  title={briefingPlaying ? "Pause audio briefing" : "Listen to audio briefing"}
                >
                  {briefingPlaying ? (
                    <>
                      <svg className="w-3.5 h-3.5 animate-pulse text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                      <span>Pause Audio</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                      <span>Listen Brief</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleCopyBriefing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-xs"
                  title="Copy briefing to clipboard"
                >
                  {briefingCopied ? (
                    <>
                      <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => loadDashboardData(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                  title="Refresh live telemetry"
                >
                  <svg className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>{refreshing ? "Syncing…" : "Sync"}</span>
                </button>

                <button
                  onClick={handleCloseBriefingModal}
                  className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  title="Close (Esc)"
                  aria-label="Close daily briefing modal"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1 font-sans bg-slate-50/40">
              {/* 1. Executive Synthesis & Situation Report */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-900" />
                    <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                      Executive Synthesis &amp; Situation Report
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono font-medium text-slate-500">
                    Live Operational Narrative
                  </span>
                </div>
                <p className="text-[13px] text-slate-700 leading-relaxed font-sans">
                  {briefingNarrative}
                </p>

                {/* Inline operational metrics strip (Not stat cards) */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="font-mono text-slate-600">
                    <span className="text-slate-400 block text-[10px] uppercase">Workforce</span>
                    <strong className="text-slate-900 text-[13px]">{activeEmployeesCount}</strong>
                    <span className="text-slate-400 text-[11px]"> / {employees.length} Active</span>
                  </div>
                  <div className="font-mono text-slate-600">
                    <span className="text-slate-400 block text-[10px] uppercase">Directives</span>
                    <strong className="text-slate-900 text-[13px]">{runningTasksCount}</strong>
                    <span className="text-slate-400 text-[11px]"> Executing</span>
                  </div>
                  <div className="font-mono text-slate-600">
                    <span className="text-slate-400 block text-[10px] uppercase">Approvals</span>
                    <strong className={`${pendingApprovalsCount > 0 ? "text-amber-600" : "text-emerald-600"} text-[13px]`}>
                      {pendingApprovalsCount}
                    </strong>
                    <span className="text-slate-400 text-[11px]"> Pending</span>
                  </div>
                  <div className="font-mono text-slate-600">
                    <span className="text-slate-400 block text-[10px] uppercase">Connections</span>
                    <strong className="text-slate-900 text-[13px]">{activeIntegrationsCount}</strong>
                    <span className="text-slate-400 text-[11px]"> Grounded</span>
                  </div>
                </div>
              </div>

              {/* 2. Two-Column Operational Detail Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Left: Workforce Focus & Active Directives */}
                <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                        Workforce Focus &amp; Active Directives
                      </h3>
                    </div>
                    <Link
                      href="/tasks"
                      onClick={() => setIsBriefingModalOpen(false)}
                      className="text-[11px] font-mono font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                    >
                      <span>All Tasks</span>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Real-time operational directives actively executing across your autonomous workforce:
                  </p>

                  {tasks.filter((t) => ["IN_PROGRESS", "PENDING"].includes(t.status)).length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500 font-sans space-y-2 border border-dashed border-slate-200 rounded-lg p-4">
                      <p>All task execution queues are cleared. Employees are idle and ready for dispatch.</p>
                      <Link
                        href="/tasks/new"
                        onClick={() => setIsBriefingModalOpen(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors shadow-xs"
                      >
                        <span>+ Dispatch New Directive</span>
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {tasks
                        .filter((t) => ["IN_PROGRESS", "PENDING"].includes(t.status))
                        .slice(0, 4)
                        .map((task) => (
                          <div
                            key={task.id}
                            className="p-3 rounded-lg bg-slate-50/70 border border-slate-200/80 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="font-semibold text-slate-900 truncate">
                                  {task.title}
                                </span>
                                <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md border ${
                                  task.priority === "URGENT" || task.priority === "HIGH"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}>
                                  {task.priority}
                                </span>
                              </div>
                              {task.assignedEmployee && (
                                <p className="text-[11px] text-slate-500 font-sans flex items-center gap-1.5">
                                  <span>Assigned:</span>
                                  <span className="font-medium text-slate-800">{task.assignedEmployee.name}</span>
                                  <span className="text-slate-400 font-mono text-[10px]">({task.assignedEmployee.role})</span>
                                </p>
                              )}
                            </div>
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                              {task.status}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Right: Governance & Safeguards Status */}
                <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                        Governance &amp; Safeguards Status
                      </h3>
                    </div>
                    <Link
                      href="/approvals"
                      onClick={() => setIsBriefingModalOpen(false)}
                      className="text-[11px] font-mono font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                    >
                      <span>Approvals</span>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    High-risk actions intercepted by PIA&amp;T policy requiring human executive sign-off:
                  </p>

                  {pendingApprovalsCount > 0 ? (
                    <div className="space-y-2.5">
                      {approvals
                        .filter((a) => a.status === "PENDING")
                        .slice(0, 3)
                        .map((app) => (
                          <div
                            key={app.id}
                            className="p-3 rounded-lg bg-amber-50/40 border border-amber-200/90 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 truncate">
                                {app.actionName}
                              </span>
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                                {app.riskLevel} RISK
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 font-mono">
                              Tool: <strong className="text-slate-800">{app.toolName}</strong> · Requires authorization
                            </p>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                onClick={() => handleApprove(app.id)}
                                disabled={actionLoadingId === app.id}
                                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-[11px] font-semibold cursor-pointer shadow-xs transition-colors"
                              >
                                {actionLoadingId === app.id ? "Approving…" : "Approve"}
                              </button>
                              <button
                                onClick={() => handleReject(app.id)}
                                disabled={actionLoadingId === app.id}
                                className="px-2.5 py-1 rounded-md bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-semibold cursor-pointer shadow-xs transition-colors"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-lg bg-emerald-50/50 border border-emerald-200/80 flex items-start gap-2.5 text-xs text-emerald-900">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <div>
                        <p className="font-semibold text-[12px]">All Operational Guardrails Cleared</p>
                        <p className="text-[11px] text-emerald-800 mt-0.5">
                          Autonomous executions operate under active PIA&amp;T policies with zero blocked approvals or escalation thresholds triggered.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Connected Tool Integrations & Infrastructure Health */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                      Connected Tool Ecosystem ({integrations.length})
                    </h3>
                  </div>
                  <Link
                    href="/integrations"
                    onClick={() => setIsBriefingModalOpen(false)}
                    className="text-[11px] font-mono font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                  >
                    <span>Manage Integrations</span>
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>

                <p className="text-[11px] text-slate-500">
                  Active workspace OAuth connections enabling grounded context and multi-agent tool execution:
                </p>

                {integrations.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {integrations.map((conn) => (
                      <div
                        key={conn.id}
                        className="rounded-lg p-2.5 border border-slate-200/90 bg-slate-50/50 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="w-6 h-6 rounded bg-white border border-slate-200 flex items-center justify-center shrink-0">
                            {renderProviderLogo(conn.provider)}
                          </div>
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold text-slate-900 font-mono uppercase block">
                            {conn.provider}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 truncate block">
                            {conn.accountName || conn.accountEmail || "Active"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-600">No external integrations connected yet. Connect tools to give AI employees grounded access.</span>
                    <Link
                      href="/integrations"
                      onClick={() => setIsBriefingModalOpen(false)}
                      className="px-2.5 py-1 rounded-md bg-slate-900 text-white font-mono text-[11px] font-semibold shrink-0"
                    >
                      + Connect
                    </Link>
                  </div>
                )}
              </div>

              {/* 4. Recent Chronological Operational Events */}
              {activities.length > 0 && (
                <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                        Recent Operational Event Stream
                      </h3>
                    </div>
                    <Link
                      href="/activity"
                      onClick={() => setIsBriefingModalOpen(false)}
                      className="text-[11px] font-mono font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                    >
                      <span>Full Feed</span>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>

                  <div className="space-y-2">
                    {activities.slice(0, 3).map((act) => (
                      <div key={act.id} className="p-2.5 rounded-lg bg-slate-50/60 border border-slate-200/70 text-xs flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate text-[11px]">
                            {act.actorName} · <span className="font-mono text-blue-600">{act.action}</span>
                          </p>
                          {act.details && (
                            <p className="text-[10px] text-slate-500 truncate">{act.details}</p>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0 text-xs">
              <div className="flex items-center gap-2 text-slate-500 text-[11px] font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Autonomous orchestration loop: 10s sync telemetry</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {pendingApprovalsCount > 0 && (
                  <Link
                    href="/approvals"
                    onClick={() => setIsBriefingModalOpen(false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors shadow-xs"
                  >
                    <span>Resolve Approvals ({pendingApprovalsCount})</span>
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                )}
                <Link
                  href="/tasks/new"
                  onClick={() => setIsBriefingModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors shadow-xs"
                >
                  + Dispatch Directive
                </Link>
                <button
                  onClick={handleCloseBriefingModal}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Close Briefing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
