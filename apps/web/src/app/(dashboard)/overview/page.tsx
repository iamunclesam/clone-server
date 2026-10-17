"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useRef, CSSProperties } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  api, AIEmployee, Task, ApprovalRequest, ActivityLog, ConnectedAccount,
} from "@/lib/api";

// ─── Types ─────────────────────────────────────────────────────────────────────

type WinId = "operators" | "approvals" | "activity" | "tasks" | "integrations";

interface OsPane {
  id: WinId;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minimised: boolean;
  focused: boolean;
  zIndex: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const dicebear = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;

// ─── SVG Icon set ─────────────────────────────────────────────────────────────

const Icons = {
  operators: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="6" r="3" /><path d="M4 17c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    </svg>
  ),
  approvals: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2l7 3v5c0 4-3.1 7.3-7 8-3.9-.7-7-4-7-8V5l7-3z" />
      <path d="M7.5 10l2 2 3.5-4" />
    </svg>
  ),
  activity: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 10h3l2.5-6 3 12 2.5-8L15 10h3" />
    </svg>
  ),
  tasks: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="14" height="14" rx="3" /><path d="M7 7h6M7 10h4M7 13h5" />
    </svg>
  ),
  integrations: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="5" r="2" /><circle cx="15" cy="5" r="2" /><circle cx="15" cy="15" r="2" /><circle cx="5" cy="15" r="2" />
      <path d="M7 5h6M15 7v6M13 15H7M5 13V7" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 4v12M4 10h12" />
    </svg>
  ),
  dispatch: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10l14-7-7 14V10H3z" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <rect x="5" y="4" width="3.5" height="12" rx="1.5" /><rect x="11.5" y="4" width="3.5" height="12" rx="1.5" />
    </svg>
  ),
  resume: (
    <svg viewBox="0 0 20 20" fill="currentColor">
      <path d="M6 4l12 6-12 6V4z" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10l5 5 7-8" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  ),
  refresh: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10a7 7 0 0 1 12-4.9L17 7" /><path d="M17 3v4h-4" /><path d="M17 10a7 7 0 0 1-12 4.9L3 13" /><path d="M3 17v-4h4" />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 10h10M11 6l4 4-4 4" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2l7 3v5c0 4-3.1 7.3-7 8-3.9-.7-7-4-7-8V5l7-3z" />
    </svg>
  ),
  empty: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="10" r="7" strokeDasharray="3 2" /><path d="M10 7v3l2 2" />
    </svg>
  ),
  home: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10l7-7 7 7" /><path d="M5 8v8a1 1 0 001 1h8a1 1 0 001-1V8" />
    </svg>
  ),
};

function StatusDot({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-emerald-400", WORKING: "bg-blue-400 animate-pulse",
    PAUSED: "bg-stone-300", IDLE: "bg-amber-300",
  };
  return <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${map[status] ?? "bg-stone-300"}`} />;
}

function TaskBadge({ status }: { status: string }) {
  const s: Record<string, [string, string]> = {
    IN_PROGRESS: ["bg-blue-50 text-blue-600 border-blue-200", "●"],
    PENDING: ["bg-amber-50 text-amber-600 border-amber-200", "◌"],
    COMPLETED: ["bg-emerald-50 text-emerald-600 border-emerald-200", "✓"],
    FAILED: ["bg-red-50 text-red-600 border-red-200", "✕"],
  };
  const [cls, sym] = s[status] ?? ["bg-stone-50 text-stone-500 border-stone-200", "?"];
  return (
    <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${cls}`}>
      {sym} {status.replace("_", " ")}
    </span>
  );
}

// ─── useIsMobile hook ──────────────────────────────────────────────────────────

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < breakpoint);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [breakpoint]);
  return isMobile;
}

// ─── Liquid Glass Wallpaper ───────────────────────────────────────────────────

function LiquidGlassWallpaper() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
      <div className="absolute inset-0" style={{ background: "#f9fafb" }} />
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="liq" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence id="liq-turb" type="fractalNoise" baseFrequency="0.006 0.004" numOctaves="4" seed="8" result="noise">
              <animate attributeName="baseFrequency" values="0.006 0.004;0.009 0.006;0.006 0.009;0.004 0.006;0.006 0.004" dur="24s" repeatCount="indefinite" />
            </feTurbulence>
            <feColorMatrix type="saturate" values="0" in="noise" result="grey" />
            <feDisplacementMap in="SourceGraphic" in2="grey" scale="90" xChannelSelector="R" yChannelSelector="G" result="displaced" />
            <feGaussianBlur in="displaced" stdDeviation="1.5" />
          </filter>
          <radialGradient id="irid-1" cx="30%" cy="25%" r="55%">
            <stop offset="0%" stopColor="#e0e7ff" stopOpacity="0.55" /><stop offset="40%" stopColor="#fce7f3" stopOpacity="0.35" /><stop offset="100%" stopColor="#d1fae5" stopOpacity="0.0" />
          </radialGradient>
          <radialGradient id="irid-2" cx="75%" cy="70%" r="50%">
            <stop offset="0%" stopColor="#cffafe" stopOpacity="0.5" /><stop offset="40%" stopColor="#ede9fe" stopOpacity="0.3" /><stop offset="100%" stopColor="#fef3c7" stopOpacity="0.0" />
          </radialGradient>
          <radialGradient id="irid-3" cx="60%" cy="15%" r="40%">
            <stop offset="0%" stopColor="#fce7f3" stopOpacity="0.4" /><stop offset="100%" stopColor="#f0fdf4" stopOpacity="0.0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#irid-1)" style={{ filter: "url(#liq)" }} />
        <rect width="100%" height="100%" fill="url(#irid-1)"><animate attributeName="opacity" values="0.7;1;0.7" dur="9s" repeatCount="indefinite" /></rect>
        <rect width="100%" height="100%" fill="url(#irid-2)"><animate attributeName="opacity" values="1;0.6;1" dur="12s" repeatCount="indefinite" /></rect>
        <rect width="100%" height="100%" fill="url(#irid-3)"><animate attributeName="opacity" values="0.5;1;0.5" dur="7s" repeatCount="indefinite" /></rect>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0v40" fill="none" stroke="rgba(100,100,180,0.06)" strokeWidth="0.5" />
        </pattern>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <linearGradient id="streak" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="white" stopOpacity="0" /><stop offset="35%" stopColor="white" stopOpacity="0.12" /><stop offset="65%" stopColor="white" stopOpacity="0.08" /><stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <rect width="100%" height="120" fill="url(#streak)" />
      </svg>
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse 110% 90% at 50% 50%, transparent 55%, rgba(210,215,235,0.35) 100%)" }} />
    </div>
  );
}

// ─── Glass card ────────────────────────────────────────────────────────────────

const glassCard: CSSProperties = {
  background: "rgba(255,255,255,0.72)",
  border: "1px solid rgba(255,255,255,0.85)",
  boxShadow: "0 2px 8px rgba(0,0,0,0.06), 0 1px 0 rgba(255,255,255,0.9) inset",
};

const glassPanel: CSSProperties = {
  background: "rgba(255,255,255,0.62)",
  backdropFilter: "blur(40px) saturate(200%) brightness(1.05)",
  WebkitBackdropFilter: "blur(40px) saturate(200%) brightness(1.05)",
  border: "1px solid rgba(255,255,255,0.55)",
  boxShadow: "0 8px 32px rgba(0,0,0,0.10), 0 2px 0 rgba(255,255,255,0.85) inset",
};

// ═══════════════════════════════════════════════════════════════════════════════
//  MOBILE APP VIEW
// ═══════════════════════════════════════════════════════════════════════════════

type MobileTab = "home" | "operators" | "tasks" | "approvals" | "activity";

function MobileView({
  employees, tasks, approvals, activities, integrations, loading, refreshing,
  activeCompany, pendingCount, runningCount, activeOps, actionId,
  onToggle, onApprove, onReject, onLoad,
}: {
  employees: AIEmployee[]; tasks: Task[]; approvals: ApprovalRequest[];
  activities: ActivityLog[]; integrations: ConnectedAccount[];
  loading: boolean; refreshing: boolean;
  activeCompany: { name?: string } | null; pendingCount: number;
  runningCount: number; activeOps: number; actionId: string | null;
  onToggle: (e: AIEmployee) => void; onApprove: (id: string) => void;
  onReject: (id: string) => void; onLoad: (s: boolean) => void;
}) {
  const [tab, setTab] = useState<MobileTab>("home");

  const tabs: { id: MobileTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: "Home", icon: Icons.home },
    { id: "operators", label: "Operators", icon: Icons.operators },
    { id: "tasks", label: "Tasks", icon: Icons.tasks, badge: runningCount || undefined },
    { id: "approvals", label: "Approvals", icon: Icons.approvals, badge: pendingCount || undefined },
    { id: "activity", label: "Activity", icon: Icons.activity },
  ];

  return (
    <div className="relative w-full h-[100dvh] flex flex-col overflow-hidden">
      <LiquidGlassWallpaper />

      {/* ── Mobile status bar ── */}
      <div
        className="relative z-30 flex items-center justify-between px-4 py-3 shrink-0"
        style={{
          background: "rgba(255,255,255,0.65)",
          backdropFilter: "blur(24px) saturate(180%)",
          WebkitBackdropFilter: "blur(24px) saturate(180%)",
          borderBottom: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <div>
          <p className="text-[15px] font-bold text-slate-800">
            {tab === "home" ? (activeCompany?.name ?? "Clone") : tabs.find(t => t.id === tab)?.label}
          </p>
          <p className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
            {activeOps} operators live
            {pendingCount > 0 && <span className="text-amber-500 ml-1">· {pendingCount} pending</span>}
          </p>
        </div>
        <button
          onClick={() => onLoad(true)}
          disabled={refreshing}
          className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all active:scale-90"
          style={{
            background: "rgba(255,255,255,0.6)",
            border: "1px solid rgba(0,0,0,0.08)",
          }}
        >
          <span className={`w-4 h-4 text-slate-500 ${refreshing ? "animate-spin" : ""}`}>{Icons.refresh}</span>
        </button>
      </div>

      {/* ── Tab content ── */}
      <div className="relative z-10 flex-1 overflow-y-auto pb-24">
        {tab === "home" && (
          <MobileHomeTab
            employees={employees} tasks={tasks} approvals={approvals}
            integrations={integrations} loading={loading}
            pendingCount={pendingCount} runningCount={runningCount} activeOps={activeOps}
            onSetTab={setTab}
          />
        )}
        {tab === "operators" && (
          <MobileOperatorsTab employees={employees} tasks={tasks} loading={loading} actionId={actionId} onToggle={onToggle} />
        )}
        {tab === "tasks" && (
          <MobileTasksTab tasks={tasks} loading={loading} />
        )}
        {tab === "approvals" && (
          <MobileApprovalsTab approvals={approvals} loading={loading} actionId={actionId} onApprove={onApprove} onReject={onReject} />
        )}
        {tab === "activity" && (
          <MobileActivityTab activities={activities} loading={loading} />
        )}
      </div>

      {/* ── Bottom tab bar ── */}
      <div
        className="absolute bottom-0 left-0 right-0 z-40 flex items-stretch"
        style={{
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(40px) saturate(200%)",
          WebkitBackdropFilter: "blur(40px) saturate(200%)",
          borderTop: "1px solid rgba(0,0,0,0.06)",
          paddingBottom: "env(safe-area-inset-bottom, 8px)",
        }}
      >
        {tabs.map(t => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex-1 flex flex-col items-center gap-0.5 py-2.5 cursor-pointer transition-all active:scale-95"
            >
              <span className="relative">
                <span className={`w-5 h-5 block transition-colors ${active ? "text-indigo-600" : "text-slate-400"}`}>{t.icon}</span>
                {t.badge != null && t.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-red-500 text-white text-[8px] font-bold min-w-[14px] h-[14px] rounded-full flex items-center justify-center leading-none px-1">
                    {t.badge}
                  </span>
                )}
              </span>
              <span className={`text-[10px] font-medium transition-colors ${active ? "text-indigo-600" : "text-slate-400"}`}>
                {t.label}
              </span>
              {active && <span className="w-4 h-0.5 rounded-full bg-indigo-500 mt-0.5" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Mobile Home ─────────────────────────────────────────────────────────────

function MobileHomeTab({
  employees, tasks, approvals, integrations, loading,
  pendingCount, runningCount, activeOps, onSetTab,
}: {
  employees: AIEmployee[]; tasks: Task[]; approvals: ApprovalRequest[];
  integrations: ConnectedAccount[]; loading: boolean;
  pendingCount: number; runningCount: number; activeOps: number;
  onSetTab: (t: MobileTab) => void;
}) {
  const stats = [
    { label: "Operators", value: employees.length, sub: `${activeOps} active`, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100", tap: "operators" as MobileTab },
    { label: "Tasks", value: tasks.length, sub: `${runningCount} running`, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100", tap: "tasks" as MobileTab },
    { label: "Approvals", value: pendingCount, sub: pendingCount > 0 ? "Action needed" : "All clear", color: pendingCount > 0 ? "text-amber-600" : "text-emerald-600", bg: pendingCount > 0 ? "bg-amber-50" : "bg-emerald-50", border: pendingCount > 0 ? "border-amber-100" : "border-emerald-100", tap: "approvals" as MobileTab },
    { label: "Integrations", value: integrations.filter(i => i.status === "CONNECTED").length, sub: `${integrations.length} total`, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
  ];

  return (
    <div className="px-4 py-5 space-y-5">
      {/* Quick stats grid */}
      <div className="grid grid-cols-2 gap-3">
        {stats.map(s => (
          <button
            key={s.label}
            onClick={() => s.tap && onSetTab(s.tap)}
            className="rounded-2xl p-4 text-left cursor-pointer active:scale-[0.97] transition-transform"
            style={glassCard}
          >
            <p className={`text-2xl font-bold ${s.color}`}>
              {loading ? <span className="opacity-30">-</span> : s.value}
            </p>
            <p className="text-[12px] font-semibold text-slate-700 mt-1">{s.label}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{s.sub}</p>
          </button>
        ))}
      </div>

      {/* Pending approvals alert */}
      {pendingCount > 0 && (
        <button
          onClick={() => onSetTab("approvals")}
          className="w-full rounded-2xl p-4 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-transform"
          style={{
            background: "rgba(255,251,235,0.85)",
            border: "1px solid rgba(251,191,36,0.3)",
            boxShadow: "0 2px 12px rgba(251,191,36,0.1)",
          }}
        >
          <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-100 text-amber-600 shrink-0">
            <span className="w-5 h-5">{Icons.shield}</span>
          </span>
          <div className="flex-1 text-left">
            <p className="text-[13px] font-semibold text-slate-800">{pendingCount} approval{pendingCount > 1 ? "s" : ""} waiting</p>
            <p className="text-[11px] text-amber-600">Tap to review gated actions</p>
          </div>
          <span className="w-4 h-4 text-slate-300">{Icons.arrow}</span>
        </button>
      )}

      {/* Active operators preview */}
      {employees.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[12px] font-bold text-slate-500 uppercase tracking-wider">Active operators</p>
            <button onClick={() => onSetTab("operators")} className="text-[11px] text-indigo-500 font-semibold cursor-pointer">View all</button>
          </div>
          <div className="space-y-2">
            {employees.filter(e => e.status !== "PAUSED").slice(0, 3).map(emp => (
              <div key={emp.id} className="flex items-center gap-3 p-3 rounded-2xl" style={glassCard}>
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100" style={{ border: "1.5px solid rgba(0,0,0,0.07)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={emp.avatarUrl || dicebear(emp.name.split(" ")[0])} alt={emp.name} className="w-full h-full object-cover" />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white rounded-full"><StatusDot status={emp.status} /></span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-slate-800 truncate">{emp.name}</p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{emp.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/employees/new"
          className="flex items-center gap-3 p-4 rounded-2xl active:scale-[0.97] transition-transform"
          style={{ ...glassCard, borderColor: "rgba(99,102,241,0.2)" }}
        >
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-indigo-50 text-indigo-500 shrink-0">
            <span className="w-4.5 h-4.5">{Icons.plus}</span>
          </span>
          <div>
            <p className="text-[12px] font-semibold text-slate-800">Deploy</p>
            <p className="text-[10px] text-slate-400">New operator</p>
          </div>
        </Link>
        <Link
          href="/tasks/new"
          className="flex items-center gap-3 p-4 rounded-2xl active:scale-[0.97] transition-transform"
          style={{ ...glassCard, borderColor: "rgba(52,211,153,0.2)" }}
        >
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-500 shrink-0">
            <span className="w-4.5 h-4.5">{Icons.dispatch}</span>
          </span>
          <div>
            <p className="text-[12px] font-semibold text-slate-800">Dispatch</p>
            <p className="text-[10px] text-slate-400">New directive</p>
          </div>
        </Link>
      </div>

      {/* Recent activity */}
      {/* {!loading && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[12px] font-bold text-slate-500 uppercase tracking-wider">Recent activity</p>
            <button onClick={() => onSetTab("activity")} className="text-[11px] text-indigo-500 font-semibold cursor-pointer">View all</button>
          </div>
          <div className="rounded-2xl overflow-hidden" style={glassCard}>
            {([] as ActivityLog[]).concat(/...([activities.slice(0, 5)])).map((act, i) => (
              <div key={act.id} className={`px-4 py-3 ${i > 0 ? "border-t border-slate-100/60" : ""}`}>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[12px] font-semibold text-slate-700 truncate">{act.actorName}</span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                    {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "now"}
                  </span>
                </div>
                <p className="text-[11px] font-mono truncate" style={{ color: "#6366f1" }}>{act.action}</p>
              </div>
            ))}
            {activities.length === 0 && (
              <p className="text-slate-400 text-xs text-center py-6">No activity yet</p>
            )}
          </div>
        </div>
      )} */}
    </div>
  );
}

// ─── Mobile Operators ─────────────────────────────────────────────────────────

function MobileOperatorsTab({
  employees, tasks, loading, actionId, onToggle,
}: {
  employees: AIEmployee[]; tasks: Task[]; loading: boolean;
  actionId: string | null; onToggle: (e: AIEmployee) => void;
}) {
  return (
    <div className="px-4 py-4 space-y-2.5">
      {loading ? (
        [...Array(4)].map((_, i) => <div key={i} className="h-[72px] rounded-2xl bg-white/50 animate-pulse" />)
      ) : employees.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-slate-400">
          <span className="w-10 h-10">{Icons.empty}</span>
          <p className="text-sm">No operators deployed</p>
          <Link href="/employees/new" className="px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-semibold">+ Deploy operator</Link>
        </div>
      ) : employees.map(emp => {
        const empTask = tasks.find(t => t.assignedEmployee?.id === emp.id);
        const paused = emp.status === "PAUSED";
        return (
          <div key={emp.id} className="flex items-center gap-3 p-3.5 rounded-2xl active:scale-[0.98] transition-transform" style={glassCard}>
            <div className="relative shrink-0">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100" style={{ border: "1.5px solid rgba(0,0,0,0.07)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={emp.avatarUrl || dicebear(emp.name.split(" ")[0])} alt={emp.name} className="w-full h-full object-cover" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white rounded-full"><StatusDot status={emp.status} /></span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-semibold text-slate-800 truncate">{emp.name}</p>
              <p className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200/80 inline-block mt-0.5">{emp.role}</p>
              <p className="text-[11px] text-slate-400 truncate mt-1 font-mono">
                {empTask ? `▶ ${empTask.title}` : (emp.shortDescription || "Idle")}
              </p>
            </div>
            <button
              onClick={() => onToggle(emp)}
              disabled={actionId === emp.id}
              className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all active:scale-90 border"
              style={{
                background: paused ? "rgba(209,250,229,0.8)" : "rgba(241,245,249,0.8)",
                borderColor: paused ? "rgba(52,211,153,0.3)" : "rgba(0,0,0,0.08)",
                color: paused ? "#059669" : "#94a3b8",
              }}
            >
              <span className="w-4 h-4">{actionId === emp.id ? "···" : paused ? Icons.resume : Icons.pause}</span>
            </button>
          </div>
        );
      })}
      <Link
        href="/employees/new"
        className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl text-[13px] font-medium text-indigo-500 active:scale-[0.98] transition-transform mt-2"
        style={{ border: "1px dashed rgba(99,102,241,0.3)", background: "rgba(238,242,255,0.5)" }}
      >
        <span className="w-4 h-4">{Icons.plus}</span> Deploy new operator
      </Link>
    </div>
  );
}

// ─── Mobile Tasks ──────────────────────────────────────────────────────────────

function MobileTasksTab({ tasks, loading }: { tasks: Task[]; loading: boolean }) {
  return (
    <div className="px-4 py-4 space-y-2.5">
      {loading ? (
        [...Array(4)].map((_, i) => <div key={i} className="h-[56px] rounded-2xl bg-white/50 animate-pulse" />)
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-slate-400">
          <span className="w-10 h-10">{Icons.tasks}</span>
          <p className="text-sm">No tasks dispatched</p>
          <Link href="/tasks/new" className="px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-semibold">+ Dispatch directive</Link>
        </div>
      ) : tasks.map(task => (
        <div key={task.id} className="flex items-center gap-3 p-3.5 rounded-2xl" style={glassCard}>
          <TaskBadge status={task.status} />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-slate-800 truncate">{task.title}</p>
            {task.assignedEmployee && <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">{task.assignedEmployee.name}</p>}
          </div>
        </div>
      ))}
      <Link
        href="/tasks"
        className="flex items-center justify-center gap-1 text-[11px] font-mono text-slate-400 pt-2"
      >
        All tasks <span className="w-3 h-3">{Icons.arrow}</span>
      </Link>
    </div>
  );
}

// ─── Mobile Approvals ──────────────────────────────────────────────────────────

function MobileApprovalsTab({
  approvals, loading, actionId, onApprove, onReject,
}: {
  approvals: ApprovalRequest[]; loading: boolean;
  actionId: string | null; onApprove: (id: string) => void; onReject: (id: string) => void;
}) {
  const pending = approvals.filter(a => a.status === "PENDING");
  return (
    <div className="px-4 py-4 space-y-3">
      {loading ? (
        [...Array(2)].map((_, i) => <div key={i} className="h-[100px] rounded-2xl bg-white/50 animate-pulse" />)
      ) : pending.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-slate-400">
          <span className="w-12 h-12 text-emerald-400">{Icons.check}</span>
          <p className="text-sm font-medium">All clear</p>
          <p className="text-xs text-slate-400">No pending gates</p>
        </div>
      ) : pending.map(app => (
        <div
          key={app.id}
          className="p-4 rounded-2xl space-y-3"
          style={{
            background: "rgba(255,251,235,0.85)",
            border: "1px solid rgba(251,191,36,0.3)",
            boxShadow: "0 2px 12px rgba(251,191,36,0.1)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-slate-800 truncate">{app.actionName}</p>
              <p className="text-[11px] font-mono text-amber-700 mt-0.5">{app.toolName}</p>
            </div>
            <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 shrink-0">GATE</span>
          </div>
          {app.riskReason && <p className="text-[12px] text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-100">{app.riskReason}</p>}
          <div className="flex gap-2.5">
            <button onClick={() => onApprove(app.id)} disabled={actionId === app.id}
              className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer transition-all active:scale-[0.97] flex items-center justify-center gap-1.5"
              style={{ background: "rgba(5,150,105,0.9)", color: "white", border: "none", boxShadow: "0 2px 8px rgba(5,150,105,0.3)" }}
            >
              <span className="w-4 h-4">{Icons.check}</span> Approve
            </button>
            <button onClick={() => onReject(app.id)} disabled={actionId === app.id}
              className="flex-1 py-2.5 rounded-xl border text-[13px] font-semibold cursor-pointer transition-all active:scale-[0.97] flex items-center justify-center gap-1.5"
              style={{ background: "rgba(255,255,255,0.8)", color: "#dc2626", borderColor: "rgba(220,38,38,0.25)" }}
            >
              <span className="w-4 h-4">{Icons.x}</span> Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Mobile Activity ──────────────────────────────────────────────────────────

function MobileActivityTab({ activities, loading }: { activities: ActivityLog[]; loading: boolean }) {
  return (
    <div className="px-4 py-4">
      <div className="rounded-2xl overflow-hidden" style={glassCard}>
        {loading ? (
          [...Array(6)].map((_, i) => <div key={i} className="h-14 mx-4 my-2 rounded-xl bg-white/40 animate-pulse" />)
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-slate-400">
            <span className="w-8 h-8">{Icons.activity}</span>
            <p className="text-sm">No activity yet</p>
          </div>
        ) : activities.slice(0, 30).map((act, i) => (
          <div key={act.id} className={`px-4 py-3 ${i > 0 ? "border-t border-slate-100/60" : ""}`}>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[12px] font-semibold text-slate-700 truncate">{act.actorName}</span>
              <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "now"}
              </span>
            </div>
            <p className="text-[11px] font-mono truncate" style={{ color: "#6366f1" }}>
              {act.action}
              <span className="text-slate-400">{(act as any).target ? ` → ${(act as any).target}` : ""}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
//  DESKTOP OS VIEW — OsWindow + Dock (unchanged logic, kept for md+)
// ═══════════════════════════════════════════════════════════════════════════════

interface OsWindowProps {
  pane: OsPane;
  onFocus: () => void;
  onClose: () => void;
  onMinimise: () => void;
  onDrag: (dx: number, dy: number) => void;
  children: React.ReactNode;
  badge?: number;
  icon: React.ReactNode;
}

function OsWindow({ pane, onFocus, onClose, onMinimise, onDrag, children, badge, icon }: OsWindowProps) {
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });

  const startDrag = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button,a,input,select,textarea")) return;
    onFocus();
    dragging.current = true;
    last.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  };

  useEffect(() => {
    const move = (e: MouseEvent) => {
      if (!dragging.current) return;
      onDrag(e.clientX - last.current.x, e.clientY - last.current.y);
      last.current = { x: e.clientX, y: e.clientY };
    };
    const up = () => { dragging.current = false; };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
  }, [onDrag]);

  if (pane.minimised) return null;

  const gs: CSSProperties = {
    position: "absolute", left: pane.x, top: pane.y, width: pane.w, height: pane.h, zIndex: pane.zIndex,
    borderRadius: 20, overflow: "hidden",
    background: "rgba(255,255,255,0.62)",
    backdropFilter: "blur(40px) saturate(200%) brightness(1.05)",
    WebkitBackdropFilter: "blur(40px) saturate(200%) brightness(1.05)",
    border: pane.focused ? "1px solid rgba(120,130,255,0.35)" : "1px solid rgba(255,255,255,0.55)",
    boxShadow: pane.focused
      ? "0 24px 72px rgba(80,90,200,0.18), 0 2px 0 rgba(255,255,255,0.9) inset, 0 -1px 0 rgba(0,0,0,0.06) inset"
      : "0 8px 32px rgba(0,0,0,0.10), 0 2px 0 rgba(255,255,255,0.85) inset",
    transition: "box-shadow .25s, border .25s",
  };

  return (
    <div style={gs} onClick={onFocus}>
      <div className="flex items-center gap-2 px-4 h-11 cursor-grab active:cursor-grabbing shrink-0"
        style={{ background: "rgba(255,255,255,0.55)", borderBottom: "1px solid rgba(0,0,0,0.06)", backdropFilter: "blur(20px)" }}
        onMouseDown={startDrag}
      >
        <div className="flex items-center gap-1.5">
          <button onClick={onClose} className="w-3 h-3 rounded-full border-0 cursor-pointer flex items-center justify-center group" style={{ background: "#ff5f57", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }} title="Close">
            <span className="opacity-0 group-hover:opacity-100 text-[7px] font-bold text-red-900 leading-none">×</span>
          </button>
          <button onClick={onMinimise} className="w-3 h-3 rounded-full border-0 cursor-pointer flex items-center justify-center group" style={{ background: "#febc2e", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }} title="Minimise">
            <span className="opacity-0 group-hover:opacity-100 text-[7px] font-bold text-yellow-900 leading-none">−</span>
          </button>
          <span className="w-3 h-3 rounded-full" style={{ background: "#28c840", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }} />
        </div>
        <div className="flex-1 flex items-center justify-center gap-2 pointer-events-none">
          <span className="w-4 h-4 text-slate-500/80">{icon}</span>
          <span className="text-[12px] font-semibold text-slate-600">{pane.title}</span>
          {badge != null && badge > 0 && <span className="bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none min-w-[18px] text-center">{badge}</span>}
        </div>
        <div className="w-[52px]" />
      </div>
      <div className="overflow-y-auto" style={{ height: "calc(100% - 44px)" }}>{children}</div>
    </div>
  );
}

function DockBtn({ pane, minimised, onToggle, badge, icon }: {
  pane: OsPane; minimised: boolean; onToggle: () => void; badge?: number; icon: React.ReactNode;
}) {
  return (
    <button onClick={onToggle} title={pane.title} className="relative group flex flex-col items-center gap-1.5 cursor-pointer">
      <div className="w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 group-hover:scale-125 group-hover:-translate-y-3"
        style={{
          background: minimised ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.72)",
          border: minimised ? "1px solid rgba(0,0,0,0.08)" : "1px solid rgba(255,255,255,0.9)",
          boxShadow: minimised ? "0 2px 8px rgba(0,0,0,0.08)" : "0 4px 20px rgba(0,0,0,0.14), 0 1px 0 rgba(255,255,255,1) inset",
          backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <span className={`w-5 h-5 ${minimised ? "text-slate-400" : "text-slate-600"}`}>{icon}</span>
        {badge != null && badge > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-bold w-[18px] h-[18px] rounded-full flex items-center justify-center leading-none shadow">{badge}</span>
        )}
      </div>
      {!minimised && <span className="w-1 h-1 rounded-full bg-slate-400" />}
      <span className="absolute -top-9 left-1/2 -translate-x-1/2 bg-slate-900/80 text-white text-[11px] font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap backdrop-blur-sm">{pane.title}</span>
    </button>
  );
}

// ─── Pane defaults ──────────────────────────────────────────────────────────────

const DEFAULT_PANES: OsPane[] = [
  { id: "operators",    title: "Operators",      x: 36,  y: 52,  w: 480, h: 430, minimised: false, focused: true,  zIndex: 5 },
  { id: "approvals",    title: "Approvals",      x: 536, y: 52,  w: 360, h: 310, minimised: false, focused: false, zIndex: 4 },
  { id: "activity",     title: "Live Activity",  x: 536, y: 382, w: 360, h: 280, minimised: false, focused: false, zIndex: 3 },
  { id: "tasks",        title: "Running Tasks",  x: 36,  y: 502, w: 480, h: 240, minimised: false, focused: false, zIndex: 2 },
  { id: "integrations", title: "Integrations",   x: 916, y: 52,  w: 300, h: 370, minimised: false, focused: false, zIndex: 1 },
];

const PANE_ICONS: Record<WinId, React.ReactNode> = {
  operators: Icons.operators, approvals: Icons.approvals,
  activity: Icons.activity, tasks: Icons.tasks, integrations: Icons.integrations,
};

// ═══════════════════════════════════════════════════════════════════════════════
//  PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function OverviewPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;
  const isMobile = useIsMobile();

  const [employees,    setEmployees]    = useState<AIEmployee[]>([]);
  const [tasks,        setTasks]        = useState<Task[]>([]);
  const [approvals,    setApprovals]    = useState<ApprovalRequest[]>([]);
  const [activities,   setActivities]   = useState<ActivityLog[]>([]);
  const [integrations, setIntegrations] = useState<ConnectedAccount[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [actionId,     setActionId]     = useState<string | null>(null);
  const [timeStr,      setTimeStr]      = useState("");
  const [panes,        setPanes]        = useState<OsPane[]>(DEFAULT_PANES);
  const zTop = useRef(10);

  useEffect(() => {
    const tick = () => setTimeStr(new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!companyId) { setLoading(false); return; }
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const [er, tr, ar, acr, ir] = await Promise.allSettled([
        api.getEmployees(companyId), api.getTasks(companyId), api.getApprovals(companyId),
        api.getActivity(companyId, 30), api.getIntegrations(companyId),
      ]);
      if (er.status  === "fulfilled") setEmployees(er.value.employees || []);
      if (tr.status  === "fulfilled") setTasks(tr.value.tasks || []);
      if (ar.status  === "fulfilled") setApprovals(ar.value.approvals || []);
      if (acr.status === "fulfilled") setActivities(acr.value.activities || []);
      if (ir.status  === "fulfilled") setIntegrations(ir.value.connections || []);
    } finally { setLoading(false); setRefreshing(false); }
  }, [companyId]);

  useEffect(() => { load(); const t = setInterval(() => load(true), 10000); return () => clearInterval(t); }, [load]);

  const handleApprove = async (id: string) => {
    if (!companyId) return; setActionId(id);
    try { await api.approveAction(companyId, id); await load(true); }
    catch (e: any) { alert(e?.message ?? "Error"); } finally { setActionId(null); }
  };
  const handleReject = async (id: string) => {
    if (!companyId) return; const reason = prompt("Rejection reason:"); if (!reason) return;
    setActionId(id);
    try { await api.rejectAction(companyId, id, reason); await load(true); }
    catch (e: any) { alert(e?.message ?? "Error"); } finally { setActionId(null); }
  };
  const handleToggle = async (emp: AIEmployee) => {
    if (!companyId) return; setActionId(emp.id);
    try {
      emp.status === "PAUSED" ? await api.resumeEmployee(companyId, emp.id) : await api.pauseEmployee(companyId, emp.id);
      await load(true);
    } catch (e: any) { alert(e?.message ?? "Error"); } finally { setActionId(null); }
  };

  const focusPane = useCallback((id: WinId) => { zTop.current += 1; const z = zTop.current; setPanes(ps => ps.map(p => ({ ...p, focused: p.id === id, ...(p.id === id ? { zIndex: z, minimised: false } : {}) }))); }, []);
  const closePane = useCallback((id: WinId) => setPanes(ps => ps.map(p => p.id === id ? { ...p, minimised: true } : p)), []);
  const miniPane  = useCallback((id: WinId) => setPanes(ps => ps.map(p => p.id === id ? { ...p, minimised: true } : p)), []);
  const togglePane = useCallback((id: WinId) => { zTop.current += 1; const z = zTop.current; setPanes(ps => ps.map(p => { if (p.id !== id) return { ...p, focused: false }; if (!p.minimised) return { ...p, minimised: true }; return { ...p, minimised: false, focused: true, zIndex: z }; })); }, []);
  const dragPane = useCallback((id: WinId, dx: number, dy: number) => { setPanes(ps => ps.map(p => p.id !== id ? p : { ...p, x: clamp(p.x + dx, 0, (typeof window !== "undefined" ? window.innerWidth : 1440) - 80), y: clamp(p.y + dy, 28, (typeof window !== "undefined" ? window.innerHeight : 900) - 60) })); }, []);

  const pById = Object.fromEntries(panes.map(p => [p.id, p])) as Record<WinId, OsPane>;
  const pendingCount = approvals.filter(a => a.status === "PENDING").length;
  const runningCount = tasks.filter(t => ["IN_PROGRESS", "PENDING"].includes(t.status)).length;
  const activeOps = employees.filter(e => e.status !== "PAUSED").length;
  const winBadge: Partial<Record<WinId, number>> = { approvals: pendingCount, tasks: runningCount };

  // ─── MOBILE ──────────────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <MobileView
        employees={employees} tasks={tasks} approvals={approvals}
        activities={activities} integrations={integrations}
        loading={loading} refreshing={refreshing}
        activeCompany={activeCompany} pendingCount={pendingCount}
        runningCount={runningCount} activeOps={activeOps} actionId={actionId}
        onToggle={handleToggle} onApprove={handleApprove}
        onReject={handleReject} onLoad={load}
      />
    );
  }

  // ─── DESKTOP ─────────────────────────────────────────────────────────────────
  return (
    <div className="relative w-full overflow-hidden" style={{ height: "calc(100vh - 0px)" }}>
      <LiquidGlassWallpaper />

      {/* Status bar */}
      <div className="absolute top-0 left-0 right-0 h-7 flex items-center justify-between px-5 text-[11px] font-medium z-50"
        style={{ background: "rgba(255,255,255,0.55)", backdropFilter: "blur(20px) saturate(160%)", WebkitBackdropFilter: "blur(20px) saturate(160%)", borderBottom: "1px solid rgba(0,0,0,0.07)", color: "#3d3f52" }}>
        <div className="flex items-center gap-4">
          <span className="font-semibold" style={{ color: "#3730a3" }}>Clone</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500">{activeCompany?.name ?? "Workspace"}</span>
        </div>
        <div className="flex items-center gap-5">
          {refreshing && <span className="text-slate-400 flex items-center gap-1"><span className="w-3 h-3 text-slate-400">{Icons.refresh}</span> syncing</span>}
          <span className="flex items-center gap-1.5 text-emerald-600 font-medium"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />{activeOps} live</span>
          {pendingCount > 0 && <span className="flex items-center gap-1 text-amber-600 font-semibold"><span className="w-3 h-3">{Icons.shield}</span>{pendingCount} pending</span>}
          <span className="font-mono text-slate-400">{timeStr}</span>
          <button onClick={() => load(true)} className="w-4 h-4 text-slate-400 hover:text-slate-600 cursor-pointer transition-colors" title="Refresh">{Icons.refresh}</button>
        </div>
      </div>

      {/* Desktop canvas */}
      <div className="absolute inset-0" style={{ top: 28, bottom: 84 }}>
        {/* OPERATORS */}
        <OsWindow pane={pById.operators} icon={PANE_ICONS.operators} onFocus={() => focusPane("operators")} onClose={() => closePane("operators")} onMinimise={() => miniPane("operators")} onDrag={(dx, dy) => dragPane("operators", dx, dy)}>
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">{employees.length} Operators · {activeOps} active</span>
              <Link href="/employees" className="flex items-center gap-1 text-[11px] font-mono text-indigo-500 hover:text-indigo-700 font-semibold transition-colors">All <span className="w-3 h-3">{Icons.arrow}</span></Link>
            </div>
            {loading ? [...Array(3)].map((_, i) => <div key={i} className="h-[68px] rounded-2xl bg-white/60 animate-pulse" />) : employees.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-slate-400"><span className="w-8 h-8">{Icons.empty}</span><p className="text-sm">No operators yet</p><Link href="/employees/new" className="text-xs text-indigo-500 font-semibold hover:underline">+ Deploy first operator</Link></div>
            ) : employees.map(emp => {
              const empTask = tasks.find(t => t.assignedEmployee?.id === emp.id);
              const paused = emp.status === "PAUSED";
              return (
                <div key={emp.id} className="flex items-center gap-3 p-3 rounded-2xl transition-all cursor-default" style={glassCard}>
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-100" style={{ border: "1.5px solid rgba(0,0,0,0.07)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={emp.avatarUrl || dicebear(emp.name.split(" ")[0])} alt={emp.name} className="w-full h-full object-cover" />
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white rounded-full"><StatusDot status={emp.status} /></span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><span className="text-[13px] font-semibold text-slate-800 truncate">{emp.name}</span><span className="text-[9px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200/80 shrink-0 truncate max-w-[90px]">{emp.role}</span></div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">{empTask ? `▶ ${empTask.title}` : (emp.shortDescription || "Idle")}</p>
                  </div>
                  <button onClick={() => handleToggle(emp)} disabled={actionId === emp.id} title={paused ? "Resume" : "Pause"} className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all border"
                    style={{ background: paused ? "rgba(209,250,229,0.8)" : "rgba(241,245,249,0.8)", borderColor: paused ? "rgba(52,211,153,0.3)" : "rgba(0,0,0,0.08)", color: paused ? "#059669" : "#94a3b8" }}>
                    <span className="w-3.5 h-3.5">{actionId === emp.id ? "···" : paused ? Icons.resume : Icons.pause}</span>
                  </button>
                </div>
              );
            })}
            <Link href="/employees/new" className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl text-[12px] font-medium text-indigo-500 hover:text-indigo-700 transition-colors mt-1"
              style={{ border: "1px dashed rgba(99,102,241,0.3)", background: "rgba(238,242,255,0.5)" }}>
              <span className="w-4 h-4">{Icons.plus}</span> Deploy operator
            </Link>
          </div>
        </OsWindow>

        {/* APPROVALS */}
        <OsWindow pane={pById.approvals} icon={PANE_ICONS.approvals} badge={pendingCount} onFocus={() => focusPane("approvals")} onClose={() => closePane("approvals")} onMinimise={() => miniPane("approvals")} onDrag={(dx, dy) => dragPane("approvals", dx, dy)}>
          <div className="p-4 space-y-3">
            {approvals.filter(a => a.status === "PENDING").length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-slate-400"><span className="w-8 h-8 text-emerald-400">{Icons.check}</span><p className="text-sm font-medium">All clear — no pending gates</p></div>
            ) : approvals.filter(a => a.status === "PENDING").map(app => (
              <div key={app.id} className="p-3.5 rounded-2xl space-y-3" style={{ background: "rgba(255,251,235,0.8)", border: "1px solid rgba(251,191,36,0.3)", boxShadow: "0 2px 12px rgba(251,191,36,0.1)" }}>
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[13px] font-semibold text-slate-800 truncate">{app.actionName}</p><p className="text-[10px] font-mono text-amber-700 mt-0.5">{app.toolName}</p></div><span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 shrink-0">GATE</span></div>
                {app.riskReason && <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-xl border border-amber-100">{app.riskReason}</p>}
                <div className="flex gap-2">
                  <button onClick={() => handleApprove(app.id)} disabled={actionId === app.id} className="flex-1 py-1.5 rounded-xl text-[12px] font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5" style={{ background: "rgba(5,150,105,0.9)", color: "white", border: "none", boxShadow: "0 2px 8px rgba(5,150,105,0.3)" }}><span className="w-3.5 h-3.5">{Icons.check}</span> Approve</button>
                  <button onClick={() => handleReject(app.id)} disabled={actionId === app.id} className="flex-1 py-1.5 rounded-xl border text-[12px] font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5" style={{ background: "rgba(255,255,255,0.8)", color: "#dc2626", borderColor: "rgba(220,38,38,0.25)" }}><span className="w-3.5 h-3.5">{Icons.x}</span> Reject</button>
                </div>
              </div>
            ))}
            <Link href="/approvals" className="flex items-center justify-center gap-1 text-[10px] font-mono text-slate-400 hover:text-indigo-500 transition-colors pt-1">View all <span className="w-3 h-3">{Icons.arrow}</span></Link>
          </div>
        </OsWindow>

        {/* ACTIVITY */}
        <OsWindow pane={pById.activity} icon={PANE_ICONS.activity} onFocus={() => focusPane("activity")} onClose={() => closePane("activity")} onMinimise={() => miniPane("activity")} onDrag={(dx, dy) => dragPane("activity", dx, dy)}>
          <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.05)" }}>
            {loading ? [...Array(5)].map((_, i) => <div key={i} className="h-12 mx-4 my-2 rounded-xl bg-white/50 animate-pulse" />) : activities.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-slate-400"><span className="w-6 h-6">{Icons.activity}</span><p className="text-sm">No activity yet</p></div>
            ) : activities.slice(0, 25).map(act => (
              <div key={act.id} className="px-4 py-2.5 hover:bg-white/40 transition-colors">
                <div className="flex items-center justify-between mb-0.5"><span className="text-[12px] font-semibold text-slate-700 truncate">{act.actorName}</span><span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">{act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "now"}</span></div>
                <p className="text-[11px] font-mono truncate" style={{ color: "#6366f1" }}>{act.action}<span className="text-slate-400">{(act as any).target ? ` → ${(act as any).target}` : ""}</span></p>
              </div>
            ))}
          </div>
        </OsWindow>

        {/* TASKS */}
        <OsWindow pane={pById.tasks} icon={PANE_ICONS.tasks} badge={runningCount} onFocus={() => focusPane("tasks")} onClose={() => closePane("tasks")} onMinimise={() => miniPane("tasks")} onDrag={(dx, dy) => dragPane("tasks", dx, dy)}>
          <div className="p-4 space-y-2">
            {loading ? [...Array(3)].map((_, i) => <div key={i} className="h-[52px] rounded-2xl bg-white/60 animate-pulse" />) : tasks.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8 text-slate-400"><span className="w-6 h-6">{Icons.tasks}</span><p className="text-sm">No tasks dispatched</p><Link href="/tasks/new" className="text-xs text-indigo-500 font-semibold hover:underline">+ Dispatch directive</Link></div>
            ) : tasks.slice(0, 8).map(task => (
              <div key={task.id} className="flex items-center gap-3 px-3 py-2.5 rounded-2xl" style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.85)", boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
                <TaskBadge status={task.status} /><div className="flex-1 min-w-0"><p className="text-[12px] font-semibold text-slate-800 truncate">{task.title}</p>{task.assignedEmployee && <p className="text-[10px] font-mono text-slate-400 truncate">{task.assignedEmployee.name}</p>}</div>
              </div>
            ))}
            <Link href="/tasks" className="flex items-center justify-center gap-1 text-[10px] font-mono text-slate-400 hover:text-indigo-500 transition-colors pt-1">All tasks <span className="w-3 h-3">{Icons.arrow}</span></Link>
          </div>
        </OsWindow>

        {/* INTEGRATIONS */}
        <OsWindow pane={pById.integrations} icon={PANE_ICONS.integrations} onFocus={() => focusPane("integrations")} onClose={() => closePane("integrations")} onMinimise={() => miniPane("integrations")} onDrag={(dx, dy) => dragPane("integrations", dx, dy)}>
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">{integrations.filter(i => i.status === "CONNECTED").length}/{integrations.length} connected</span>
              <Link href="/integrations" className="flex items-center gap-1 text-[11px] font-mono text-indigo-500 hover:text-indigo-700 font-semibold">Manage <span className="w-3 h-3">{Icons.arrow}</span></Link>
            </div>
            {integrations.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8 text-slate-400"><span className="w-6 h-6">{Icons.integrations}</span><p className="text-sm">No tools connected</p><Link href="/integrations" className="text-xs text-indigo-500 font-semibold hover:underline">+ Connect tool</Link></div>
            ) : integrations.map(intg => (
              <div key={intg.id} className="flex items-center gap-3 px-3 py-2.5 rounded-2xl" style={{ background: "rgba(255,255,255,0.7)", border: "1px solid rgba(255,255,255,0.85)" }}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${intg.status === "CONNECTED" ? "bg-emerald-400" : "bg-slate-300"}`} />
                <span className="text-[12px] font-medium text-slate-700 flex-1 truncate capitalize">{intg.provider}</span>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0" style={intg.status === "CONNECTED" ? { background: "rgba(209,250,229,0.7)", color: "#047857", borderColor: "rgba(52,211,153,0.3)" } : { background: "rgba(248,250,252,0.7)", color: "#94a3b8", borderColor: "rgba(0,0,0,0.08)" }}>{intg.status}</span>
              </div>
            ))}
          </div>
        </OsWindow>
      </div>

      {/* Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-end gap-3 px-6 py-3 rounded-[24px] z-50"
        style={{ background: "rgba(255,255,255,0.55)", backdropFilter: "blur(40px) saturate(180%) brightness(1.05)", WebkitBackdropFilter: "blur(40px) saturate(180%) brightness(1.05)", border: "1px solid rgba(255,255,255,0.80)", boxShadow: "0 8px 40px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,1) inset, 0 -1px 0 rgba(0,0,0,0.04) inset" }}>
        {panes.map(p => <DockBtn key={p.id} pane={p} minimised={p.minimised} icon={PANE_ICONS[p.id as WinId]} onToggle={() => togglePane(p.id as WinId)} badge={winBadge[p.id as WinId]} />)}
        <div className="w-px h-8 bg-slate-200 mx-0.5" />
        <Link href="/employees/new" title="Deploy operator" className="group w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 hover:scale-125 hover:-translate-y-3 cursor-pointer" style={{ background: "rgba(238,242,255,0.8)", border: "1px solid rgba(99,102,241,0.25)", boxShadow: "0 4px 16px rgba(99,102,241,0.15)" }}><span className="w-5 h-5 text-indigo-500">{Icons.plus}</span></Link>
        <Link href="/tasks/new" title="Dispatch task" className="group w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 hover:scale-125 hover:-translate-y-3 cursor-pointer" style={{ background: "rgba(240,253,244,0.8)", border: "1px solid rgba(52,211,153,0.25)", boxShadow: "0 4px 16px rgba(52,211,153,0.12)" }}><span className="w-5 h-5 text-emerald-500">{Icons.dispatch}</span></Link>
      </div>
    </div>
  );
}
