"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useRef, CSSProperties } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  AIEmployee,
  Task,
  ApprovalRequest,
  ActivityLog,
  ConnectedAccount,
} from "@/lib/api";
import { LouraSiriOrb } from "@/components/LouraSiriOrb";
import { FormattedText } from "@/components/FormattedText";

// ─── Types ─────────────────────────────────────────────────────────────────────

type WinId = "operators" | "approvals" | "activity" | "tasks" | "integrations" | "loura";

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

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const dicebear = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=transparent`;

// ─── SVG Icon set ─────────────────────────────────────────────────────────────

const Icons = {
  operators: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="6" r="3" />
      <path d="M4 17c0-3.3 2.7-6 6-6s6 2.7 6 6" />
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
      <rect x="3" y="3" width="14" height="14" rx="3" />
      <path d="M7 7h6M7 10h4M7 13h5" />
    </svg>
  ),
  integrations: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="5" r="2" />
      <circle cx="15" cy="5" r="2" />
      <circle cx="15" cy="15" r="2" />
      <circle cx="5" cy="15" r="2" />
      <path d="M7 5h6M15 7v6M13 15H7M5 13V7" />
    </svg>
  ),
  loura: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a8 8 0 0 0-8 8c0 3.3 2 6.1 5 7.4V20a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2.6c3-1.3 5-4.1 5-7.4a8 8 0 0 0-8-8z" />
      <path d="M10 10l2 2 4-4" />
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
      <rect x="5" y="4" width="3.5" height="12" rx="1.5" />
      <rect x="11.5" y="4" width="3.5" height="12" rx="1.5" />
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
      <path d="M3 10a7 7 0 0 1 12-4.9L17 7" />
      <path d="M17 3v4h-4" />
      <path d="M17 10a7 7 0 0 1-12 4.9L3 13" />
      <path d="M3 17v-4h4" />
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
  folder: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-9 h-9 text-[#2373F4]/80">
      <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
    </svg>
  ),
  file: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-8 h-8 text-slate-600">
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  ),
  empty: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="10" r="7" strokeDasharray="3 2" />
      <path d="M10 7v3l2 2" />
    </svg>
  ),
  home: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10l7-7 7 7" />
      <path d="M5 8v8a1 1 0 001 1h8a1 1 0 001-1V8" />
    </svg>
  ),
};

function StatusDot({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: "bg-emerald-400",
    WORKING: "bg-blue-400 animate-pulse",
    PAUSED: "bg-stone-300",
    IDLE: "bg-amber-300",
  };
  return <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${map[status] ?? "bg-stone-300"}`} />;
}

function TaskBadge({ status }: { status: string }) {
  const s: Record<string, [string, string]> = {
    IN_PROGRESS: ["bg-blue-50 text-blue-600 border-blue-200", "●"],
    PENDING: ["bg-amber-50 text-amber-600 border-amber-200", "◌"],
    COMPLETED: ["bg-emerald-50 text-emerald-600 border-emerald-200", "✓"],
    FAILED: ["bg-red-50 text-red-600 border-red-200", "✕"],
    WAITING_FOR_APPROVAL: ["bg-amber-50 text-amber-700 border-amber-300", "⚠"],
  };
  const [cls, sym] = s[status] ?? ["bg-stone-50 text-stone-500 border-stone-200", "?"];
  return (
    <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${cls}`}>
      {sym} {status.replace(/_/g, " ")}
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
      <div className="absolute inset-0" style={{ background: "#f8fafc" }} />
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="grad-1" cx="20%" cy="25%" r="60%">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.75" />
            <stop offset="45%" stopColor="#fef3c7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ede9fe" stopOpacity="0.0" />
          </radialGradient>
          <radialGradient id="grad-2" cx="80%" cy="65%" r="55%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.6" />
            <stop offset="40%" stopColor="#e0e7ff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#dcfce7" stopOpacity="0.0" />
          </radialGradient>
          <radialGradient id="grad-3" cx="50%" cy="10%" r="45%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
          </radialGradient>
          <pattern id="desktop-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0v48" fill="none" stroke="rgba(35,115,244,0.04)" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grad-1)" />
        <rect width="100%" height="100%" fill="url(#grad-2)" />
        <rect width="100%" height="100%" fill="url(#grad-3)" />
        <rect width="100%" height="100%" fill="url(#desktop-grid)" />
      </svg>
      {/* Subtle organic light sheen */}
      <div
        className="absolute inset-0 opacity-40 mix-blend-soft-light"
        style={{
          background: "radial-gradient(ellipse 100% 70% at 50% 30%, rgba(242,247,160,0.6) 0%, transparent 75%)",
        }}
      />
    </div>
  );
}

// ─── Desktop OS Window Component ─────────────────────────────────────────────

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
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [onDrag]);

  if (pane.minimised) return null;

  const gs: CSSProperties = {
    position: "absolute",
    left: pane.x,
    top: pane.y,
    width: pane.w,
    height: pane.h,
    zIndex: pane.zIndex,
    borderRadius: 18,
    overflow: "hidden",
    background: "rgba(255,255,255,0.78)",
    backdropFilter: "blur(40px) saturate(190%) brightness(1.02)",
    WebkitBackdropFilter: "blur(40px) saturate(190%) brightness(1.02)",
    border: pane.focused ? "1.5px solid rgba(35,115,244,0.4)" : "1px solid rgba(255,255,255,0.7)",
    boxShadow: pane.focused
      ? "0 20px 60px rgba(15,23,42,0.18), 0 2px 0 rgba(255,255,255,0.95) inset, 0 -1px 0 rgba(0,0,0,0.05) inset"
      : "0 8px 30px rgba(15,23,42,0.08), 0 2px 0 rgba(255,255,255,0.85) inset",
    transition: "box-shadow .2s, border-color .2s",
  };

  return (
    <div style={gs} onClick={onFocus} className="flex flex-col select-none">
      {/* Titlebar */}
      <div
        className="flex items-center gap-2 px-4 h-10.5 cursor-grab active:cursor-grabbing shrink-0 select-none border-b border-slate-200/60 bg-white/60 backdrop-blur-md"
        onMouseDown={startDrag}
      >
        {/* macOS Traffic Lights */}
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="w-3 h-3 rounded-full border-0 cursor-pointer flex items-center justify-center group transition-all"
            style={{ background: "#ff5f57", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }}
            title="Close"
          >
            <span className="opacity-0 group-hover:opacity-100 text-[8px] font-bold text-red-950 leading-none">×</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMinimise();
            }}
            className="w-3 h-3 rounded-full border-0 cursor-pointer flex items-center justify-center group transition-all"
            style={{ background: "#febc2e", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }}
            title="Minimize"
          >
            <span className="opacity-0 group-hover:opacity-100 text-[8px] font-bold text-yellow-950 leading-none">−</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFocus();
            }}
            className="w-3 h-3 rounded-full border-0 cursor-pointer flex items-center justify-center group transition-all"
            style={{ background: "#28c840", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.15)" }}
            title="Focus"
          >
            <span className="opacity-0 group-hover:opacity-100 text-[7px] font-bold text-emerald-950 leading-none">+</span>
          </button>
        </div>

        {/* Center Title */}
        <div className="flex-1 flex items-center justify-center gap-2 pointer-events-none">
          <span className="w-4 h-4 text-slate-500">{icon}</span>
          <span className="text-[12px] font-semibold text-slate-700 tracking-tight">{pane.title}</span>
          {badge != null && badge > 0 && (
            <span className="bg-[#2373F4] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none min-w-[18px] text-center font-mono">
              {badge}
            </span>
          )}
        </div>

        <div className="w-[52px]" />
      </div>

      {/* Window Body */}
      <div className="flex-1 overflow-y-auto select-text text-slate-800">{children}</div>
    </div>
  );
}

// ─── Dock Button Component ────────────────────────────────────────────────────

function DockBtn({
  pane,
  minimised,
  onToggle,
  badge,
  icon,
}: {
  pane: OsPane;
  minimised: boolean;
  onToggle: () => void;
  badge?: number;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={onToggle}
      title={pane.title}
      className="relative group flex flex-col items-center gap-1.5 cursor-pointer outline-none"
    >
      <div
        className="w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 group-hover:scale-125 group-hover:-translate-y-2.5 active:scale-95"
        style={{
          background: minimised ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.85)",
          border: minimised ? "1px solid rgba(0,0,0,0.08)" : "1px solid rgba(255,255,255,0.95)",
          boxShadow: minimised
            ? "0 2px 8px rgba(0,0,0,0.06)"
            : "0 6px 20px rgba(35,115,244,0.15), 0 1px 0 rgba(255,255,255,1) inset",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        <span className={`w-5 h-5 ${minimised ? "text-slate-400" : "text-[#2373F4]"}`}>{icon}</span>
        {badge != null && badge > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[9px] font-bold w-[18px] h-[18px] rounded-full flex items-center justify-center leading-none shadow font-mono ring-2 ring-white">
            {badge}
          </span>
        )}
      </div>
      {!minimised && <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />}
      <span className="absolute -top-9 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[11px] font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap backdrop-blur-md shadow-lg z-50">
        {pane.title}
      </span>
    </button>
  );
}

// ─── Default Panes ─────────────────────────────────────────────────────────────

const DEFAULT_PANES: OsPane[] = [
  { id: "operators", title: "AI Workforce", x: 40, y: 52, w: 460, h: 420, minimised: false, focused: true, zIndex: 6 },
  { id: "approvals", title: "Pending Approvals", x: 520, y: 52, w: 380, h: 320, minimised: false, focused: false, zIndex: 5 },
  { id: "tasks", title: "Running Tasks", x: 40, y: 490, w: 460, h: 260, minimised: false, focused: false, zIndex: 4 },
  { id: "activity", title: "Audit & Activity", x: 520, y: 390, w: 380, h: 360, minimised: false, focused: false, zIndex: 3 },
  { id: "integrations", title: "Connected Apps", x: 920, y: 52, w: 320, h: 360, minimised: false, focused: false, zIndex: 2 },
  { id: "loura", title: "Loura Intelligence", x: 920, y: 430, w: 340, h: 320, minimised: true, focused: false, zIndex: 1 },
];

const PANE_ICONS: Record<WinId, React.ReactNode> = {
  operators: Icons.operators,
  approvals: Icons.approvals,
  activity: Icons.activity,
  tasks: Icons.tasks,
  integrations: Icons.integrations,
  loura: Icons.loura,
};

// ═══════════════════════════════════════════════════════════════════════════════
//  MAIN OVERVIEW PAGE — MACOS DESKTOP
// ═══════════════════════════════════════════════════════════════════════════════

export default function OverviewPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;
  const isMobile = useIsMobile();

  const [employees, setEmployees] = useState<AIEmployee[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [integrations, setIntegrations] = useState<ConnectedAccount[]>([]);
  const [overviewData, setOverviewData] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [timeStr, setTimeStr] = useState("");
  const [dateStr, setDateStr] = useState("");
  const [panes, setPanes] = useState<OsPane[]>(DEFAULT_PANES);
  const zTop = useRef(15);

  // Loura Floating Chat State
  const [isLouraChatOpen, setIsLouraChatOpen] = useState(false);
  const [louraMessages, setLouraMessages] = useState<ChatMessage[]>([]);
  const [louraInput, setLouraInput] = useState("");
  const [louraLoading, setLouraLoading] = useState(false);

  // Menu Dropdown
  const [appleMenuOpen, setAppleMenuOpen] = useState(false);

  // Clock tick
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }));
      setDateStr(now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Keyboard shortcut: ⌘J or Ctrl+J to toggle Loura
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setIsLouraChatOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setAppleMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // Load chat history from sessionStorage
  useEffect(() => {
    if (!companyId || typeof window === "undefined") return;
    const saved = sessionStorage.getItem(`loura_desktop_chat_${companyId}`);
    if (saved) {
      try {
        setLouraMessages(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  }, [companyId]);

  const saveLouraMessages = (msgs: ChatMessage[]) => {
    setLouraMessages(msgs);
    if (companyId && typeof window !== "undefined") {
      sessionStorage.setItem(`loura_desktop_chat_${companyId}`, JSON.stringify(msgs.slice(-20)));
    }
  };

  const handleSendLouraMessage = async (e?: React.FormEvent, presetPrompt?: string) => {
    if (e) e.preventDefault();
    const prompt = (presetPrompt ?? louraInput).trim();
    if (!prompt || !companyId || louraLoading) return;

    const next: ChatMessage[] = [
      ...louraMessages,
      { role: "user", content: prompt, timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
    ];
    saveLouraMessages(next);
    if (!presetPrompt) setLouraInput("");
    setLouraLoading(true);

    try {
      const res = await api.chatWithNora(
        companyId,
        prompt,
        next.map((m) => ({ role: m.role, content: m.content })),
        "/overview"
      );
      const updated: ChatMessage[] = [
        ...next,
        {
          role: "assistant",
          content: res.response,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      saveLouraMessages(updated);
    } catch (err: any) {
      const updated: ChatMessage[] = [
        ...next,
        {
          role: "assistant",
          content: `Could not reach Loura intelligence: ${err?.message || "unknown error"}.`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
      saveLouraMessages(updated);
    } finally {
      setLouraLoading(false);
    }
  };

  const load = useCallback(
    async (silent = false) => {
      if (!companyId) {
        setLoading(false);
        return;
      }
      silent ? setRefreshing(true) : setLoading(true);
      try {
        const [er, tr, ar, acr, ir, ovr] = await Promise.allSettled([
          api.getEmployees(companyId),
          api.getTasks(companyId),
          api.getApprovals(companyId),
          api.getActivity(companyId, 30),
          api.getIntegrations(companyId),
          api.getNoraOverview(companyId),
        ]);
        if (er.status === "fulfilled") setEmployees(er.value.employees || []);
        if (tr.status === "fulfilled") setTasks(tr.value.tasks || []);
        if (ar.status === "fulfilled") setApprovals(ar.value.approvals || []);
        if (acr.status === "fulfilled") setActivities(acr.value.activities || []);
        if (ir.status === "fulfilled") setIntegrations(ir.value.connections || []);
        if (ovr.status === "fulfilled") setOverviewData(ovr.value);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [companyId]
  );

  useEffect(() => {
    load();
    const interval = setInterval(() => load(true), 15000);
    return () => clearInterval(interval);
  }, [load]);

  // Window management
  const focusPane = (id: WinId) => {
    zTop.current += 1;
    setPanes((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, focused: true, minimised: false, zIndex: zTop.current } : { ...p, focused: false }
      )
    );
  };

  const closePane = (id: WinId) => {
    setPanes((prev) => prev.map((p) => (p.id === id ? { ...p, minimised: true, focused: false } : p)));
  };

  const miniPane = (id: WinId) => {
    setPanes((prev) => prev.map((p) => (p.id === id ? { ...p, minimised: true, focused: false } : p)));
  };

  const togglePane = (id: WinId) => {
    setPanes((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target) return prev;
      if (target.minimised) {
        zTop.current += 1;
        return prev.map((p) =>
          p.id === id ? { ...p, minimised: false, focused: true, zIndex: zTop.current } : { ...p, focused: false }
        );
      }
      if (target.focused) {
        return prev.map((p) => (p.id === id ? { ...p, minimised: true, focused: false } : p));
      }
      zTop.current += 1;
      return prev.map((p) =>
        p.id === id ? { ...p, focused: true, zIndex: zTop.current } : { ...p, focused: false }
      );
    });
  };

  const dragPane = (id: WinId, dx: number, dy: number) => {
    setPanes((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const screenW = typeof window !== "undefined" ? window.innerWidth : 1400;
        const screenH = typeof window !== "undefined" ? window.innerHeight : 900;
        return {
          ...p,
          x: clamp(p.x + dx, 10, screenW - p.w - 10),
          y: clamp(p.y + dy, 40, screenH - p.h - 80),
        };
      })
    );
  };

  // Actions
  const handleToggleEmployee = async (emp: AIEmployee) => {
    if (!companyId || actionId) return;
    setActionId(emp.id);
    try {
      if (emp.status === "PAUSED") {
        await api.resumeEmployee(companyId, emp.id);
      } else {
        await api.pauseEmployee(companyId, emp.id);
      }
      await load(true);
    } finally {
      setActionId(null);
    }
  };

  const handleApprove = async (approvalId: string) => {
    if (!companyId || actionId) return;
    setActionId(approvalId);
    try {
      await api.approveAction(companyId, approvalId);
      await load(true);
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (approvalId: string) => {
    if (!companyId || actionId) return;
    setActionId(approvalId);
    try {
      await api.rejectAction(companyId, approvalId, "Rejected by founder via desktop overview");
      await load(true);
    } finally {
      setActionId(null);
    }
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === "PENDING").length;
  const runningTasksCount = tasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "PENDING").length;
  const activeEmployeesCount = employees.filter((e) => e.status !== "PAUSED").length;

  const pById = Object.fromEntries(panes.map((p) => [p.id, p])) as Record<WinId, OsPane>;
  const winBadge: Record<WinId, number | undefined> = {
    operators: employees.length,
    approvals: pendingApprovalsCount || undefined,
    tasks: runningTasksCount || undefined,
    activity: undefined,
    integrations: integrations.filter((i) => i.status === "CONNECTED").length || undefined,
    loura: undefined,
  };

  // ─── Mobile View Fallback ───────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 space-y-4">
        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2373F4] text-white font-bold flex items-center justify-center text-sm ring-2 ring-[#F2F7A0]">
              L
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">{activeCompany?.name || "Workspace"}</h1>
              <p className="text-[11px] text-slate-500 font-mono">Lloura Mobile Overview</p>
            </div>
          </div>
          <button
            onClick={() => load(false)}
            className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <span className="w-4 h-4">{Icons.refresh}</span>
          </button>
        </div>

        {/* Pending approvals alert */}
        {pendingApprovalsCount > 0 && (
          <div className="rounded-2xl p-4 bg-amber-50 border border-amber-200 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-xs">
              <span className="w-4 h-4">{Icons.shield}</span>
              <span>{pendingApprovalsCount} Approval{pendingApprovalsCount > 1 ? "s" : ""} Waiting</span>
            </div>
            {approvals.filter((a) => a.status === "PENDING").map((app) => (
              <div key={app.id} className="p-3 rounded-xl bg-white border border-amber-200 text-xs space-y-2">
                <div className="font-bold text-slate-900">{app.actionName}</div>
                <div className="text-[11px] text-slate-600">{app.riskReason || app.toolName}</div>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleApprove(app.id)}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => handleReject(app.id)}
                    className="flex-1 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Operators */}
        <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">AI Employees ({employees.length})</h2>
            <Link href="/employees/new" className="text-xs text-[#2373F4] font-semibold">+ Hire</Link>
          </div>
          <div className="space-y-2">
            {employees.map((emp) => (
              <div key={emp.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={emp.avatarUrl || dicebear(emp.name.split(" ")[0])} alt={emp.name} className="w-8 h-8 rounded-lg bg-slate-200 object-cover" />
                  <div>
                    <div className="font-bold text-slate-900">{emp.name}</div>
                    <div className="text-[11px] text-slate-500">{emp.role}</div>
                  </div>
                </div>
                <button
                  onClick={() => handleToggleEmployee(emp)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-white"
                >
                  {emp.status === "PAUSED" ? "Resume" : "Pause"}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Floating Loura Mobile Button */}
        <div className="fixed bottom-6 right-6 z-50">
          <LouraSiriOrb
            size={56}
            active={isLouraChatOpen || louraLoading}
            pulsing={louraLoading}
            onClick={() => setIsLouraChatOpen(true)}
            title="Loura Intelligence"
          />
        </div>

        {isLouraChatOpen && (
          <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-end">
            <div className="w-full bg-white text-slate-900 rounded-t-3xl max-h-[85vh] flex flex-col p-4 space-y-3 border-t border-slate-200/90 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <LouraSiriOrb size={28} active={louraLoading} pulsing={louraLoading} />
                  <span className="font-bold text-sm text-slate-900">Loura Intelligence</span>
                </div>
                <button
                  onClick={() => setIsLouraChatOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[50vh] p-1">
                {louraMessages.map((m, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-2xl text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-[#2373F4] text-white ml-6 shadow-xs"
                        : "bg-slate-100/90 border border-slate-200/70 text-slate-800 mr-4"
                    }`}
                  >
                    {m.content}
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => handleSendLouraMessage(e)} className="flex gap-2 pt-2 border-t border-slate-100">
                <input
                  value={louraInput}
                  onChange={(e) => setLouraInput(e.target.value)}
                  placeholder="Ask Loura a question or give a directive…"
                  className="flex-1 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={louraLoading || !louraInput.trim()}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                >
                  Send
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── Desktop OS Layout ──────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden font-sans select-none flex flex-col">
      <LiquidGlassWallpaper />

      {/* ─── macOS Menu Bar ──────────────────────────────────────────────── */}
      <div
        className="h-7.5 px-3 flex items-center justify-between text-[12px] font-medium text-slate-800 shrink-0 select-none z-40"
        style={{
          background: "rgba(255, 255, 255, 0.65)",
          backdropFilter: "blur(30px) saturate(180%)",
          WebkitBackdropFilter: "blur(30px) saturate(180%)",
          borderBottom: "1px solid rgba(0,0,0,0.06)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
        }}
      >
        {/* Left Side: Logo & macOS Menus */}
        <div className="flex items-center gap-4">
          {/* Apple/Lloura Icon with dropdown */}
          <div className="relative">
            <button
              onClick={() => setAppleMenuOpen(!appleMenuOpen)}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-slate-200/50 cursor-pointer font-bold text-slate-900"
            >
              <span className="w-4.5 h-4.5 rounded bg-[#2373F4] text-white flex items-center justify-center text-[10px] ring-1 ring-[#F2F7A0]">
                L
              </span>
              <span className="font-semibold">{activeCompany?.name || "Lloura OS"}</span>
            </button>

            {appleMenuOpen && (
              <div className="absolute top-full left-0 mt-1 w-52 bg-white/95 backdrop-blur-xl border border-slate-200 shadow-xl rounded-xl py-1 text-[12px] text-slate-700 z-50">
                <div className="px-3 py-1.5 font-bold text-slate-900 border-b border-slate-100 flex items-center justify-between">
                  <span>About Lloura AI OS</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F2F7A0] text-slate-950">v2.4</span>
                </div>
                <button
                  onClick={() => {
                    load(false);
                    setAppleMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2373F4] hover:text-white flex items-center justify-between cursor-pointer"
                >
                  <span>Sync Workspace State</span>
                  <span className="text-[10px] font-mono">⌘R</span>
                </button>
                <button
                  onClick={() => {
                    setIsLouraChatOpen(true);
                    setAppleMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-[#2373F4] hover:text-white flex items-center justify-between cursor-pointer"
                >
                  <span>Ask Loura Assistant</span>
                  <span className="text-[10px] font-mono">⌘J</span>
                </button>
                <div className="border-t border-slate-100 my-1" />
                <Link
                  href="/settings"
                  className="block px-3 py-1.5 hover:bg-[#2373F4] hover:text-white"
                  onClick={() => setAppleMenuOpen(false)}
                >
                  System Preferences...
                </Link>
                <Link
                  href="/audit-logs"
                  className="block px-3 py-1.5 hover:bg-[#2373F4] hover:text-white"
                  onClick={() => setAppleMenuOpen(false)}
                >
                  Audit Ledger &amp; Security
                </Link>
              </div>
            )}
          </div>

          {/* Top Bar Nav Actions */}
          <div className="hidden sm:flex items-center gap-1 text-slate-700 font-normal">
            <button
              onClick={() => togglePane("operators")}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer"
            >
              Workforce
            </button>
            <button
              onClick={() => togglePane("approvals")}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer flex items-center gap-1"
            >
              <span>Approvals</span>
              {pendingApprovalsCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              )}
            </button>
            <button
              onClick={() => togglePane("tasks")}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer"
            >
              Directives
            </button>
            <button
              onClick={() => togglePane("activity")}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer"
            >
              Ledger
            </button>
            <button
              onClick={() => togglePane("integrations")}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer"
            >
              Apps
            </button>
            <button
              onClick={() => setIsLouraChatOpen(true)}
              className="px-2 py-0.5 rounded hover:bg-slate-200/50 cursor-pointer font-semibold text-[#2373F4] flex items-center gap-1"
            >
              <span>Loura AI</span>
              <span className="text-[10px] font-mono bg-[#F2F7A0] text-slate-900 px-1 py-0.2 rounded font-bold">●</span>
            </button>
          </div>
        </div>

        {/* Right Side: Status, Live Refresh, Clock */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/70 border border-slate-200/70 text-[11px] font-mono text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="hidden md:inline">Live Engine</span>
          </div>

          {pendingApprovalsCount > 0 && (
            <button
              onClick={() => focusPane("approvals")}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-mono font-bold cursor-pointer hover:bg-amber-200 transition-colors"
            >
              <span>{pendingApprovalsCount} Gate{pendingApprovalsCount > 1 ? "s" : ""}</span>
            </button>
          )}

          <button
            onClick={() => load(true)}
            disabled={refreshing}
            title="Refresh OS State"
            className={`p-1 rounded hover:bg-slate-200/60 text-slate-600 cursor-pointer ${
              refreshing ? "animate-spin text-[#2373F4]" : ""
            }`}
          >
            <span className="w-3.5 h-3.5">{Icons.refresh}</span>
          </button>

          <div className="flex items-center gap-2 text-slate-700 font-mono text-[11px] pl-1 border-l border-slate-200">
            <span className="hidden lg:inline text-slate-500">{dateStr}</span>
            <span className="font-semibold">{timeStr}</span>
          </div>
        </div>
      </div>

      {/* ─── Desktop Area (Windows & Icons) ───────────────────────────────── */}
      <div className="relative flex-1 overflow-hidden" onClick={() => setAppleMenuOpen(false)}>
        {/* Desktop Shortcuts (Right-Hand Side) */}
        <div className="absolute top-6 right-6 flex flex-col gap-5 z-0 select-none">
          <button
            onDoubleClick={() => togglePane("operators")}
            onClick={() => focusPane("operators")}
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-1.5 rounded-xl hover:bg-white/40 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-white/80 border border-white/90 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
              <span className="w-6 h-6 text-[#2373F4]">{Icons.operators}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-800 text-center leading-tight drop-shadow-xs">
              AI Workforce
            </span>
          </button>

          <button
            onDoubleClick={() => togglePane("approvals")}
            onClick={() => focusPane("approvals")}
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-1.5 rounded-xl hover:bg-white/40 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-white/80 border border-white/90 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform relative">
              <span className="w-6 h-6 text-amber-600">{Icons.approvals}</span>
              {pendingApprovalsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4.5 h-4.5 bg-rose-500 text-white rounded-full text-[9px] font-mono font-bold flex items-center justify-center ring-2 ring-white">
                  {pendingApprovalsCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold text-slate-800 text-center leading-tight drop-shadow-xs">
              Approvals
            </span>
          </button>

          <button
            onDoubleClick={() => togglePane("tasks")}
            onClick={() => focusPane("tasks")}
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-1.5 rounded-xl hover:bg-white/40 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-white/80 border border-white/90 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
              <span className="w-6 h-6 text-emerald-600">{Icons.tasks}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-800 text-center leading-tight drop-shadow-xs">
              Directives
            </span>
          </button>

          <button
            onDoubleClick={() => togglePane("integrations")}
            onClick={() => focusPane("integrations")}
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-1.5 rounded-xl hover:bg-white/40 transition-all"
          >
            <div className="w-12 h-12 rounded-xl bg-white/80 border border-white/90 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
              <span className="w-6 h-6 text-indigo-600">{Icons.integrations}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-800 text-center leading-tight drop-shadow-xs">
              Integrations
            </span>
          </button>

          <button
            onClick={() => setIsLouraChatOpen(true)}
            className="flex flex-col items-center gap-1 group w-20 cursor-pointer p-1.5 rounded-xl hover:bg-white/40 transition-all"
          >
            <LouraSiriOrb size={46} active={isLouraChatOpen || louraLoading} pulsing={louraLoading} />
            <span className="text-[11px] font-bold text-[#2373F4] text-center leading-tight drop-shadow-xs">
              Ask Loura
            </span>
          </button>
        </div>

        {/* ─── WINDOW 1: OPERATORS / AI WORKFORCE ───────────────────────── */}
        <OsWindow
          pane={pById.operators}
          icon={PANE_ICONS.operators}
          badge={employees.length}
          onFocus={() => focusPane("operators")}
          onClose={() => closePane("operators")}
          onMinimise={() => miniPane("operators")}
          onDrag={(dx, dy) => dragPane("operators", dx, dy)}
        >
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                  Active Operators ({activeEmployeesCount}/{employees.length})
                </span>
              </div>
              <Link
                href="/employees/new"
                className="flex items-center gap-1 text-[11px] font-semibold text-[#2373F4] hover:underline"
              >
                <span className="w-3.5 h-3.5">{Icons.plus}</span>
                Hire Teammate
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2 py-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-14 rounded-xl bg-white/60 animate-pulse border border-slate-100" />
                ))}
              </div>
            ) : employees.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-slate-400">
                <span className="w-8 h-8">{Icons.empty}</span>
                <p className="text-xs">No AI teammates provisioned yet</p>
                <Link
                  href="/onboarding"
                  className="px-4 py-2 rounded-xl bg-[#2373F4] text-white text-xs font-semibold"
                >
                  Provision AI Team
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {employees.map((emp) => {
                  const isPaused = emp.status === "PAUSED";
                  return (
                    <div
                      key={emp.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-white/70 border border-white/80 shadow-xs hover:border-[#2373F4]/30 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={emp.avatarUrl || dicebear(emp.name.split(" ")[0])}
                            alt={emp.name}
                            className="w-9 h-9 rounded-xl bg-slate-100 object-cover border border-slate-200/60"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white rounded-full">
                            <StatusDot status={emp.status} />
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-bold text-slate-900 truncate">{emp.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/60 shrink-0">
                              {emp.role}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {emp.shortDescription || (Array.isArray(emp.responsibilities) ? emp.responsibilities[0] : "Active operator")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleToggleEmployee(emp)}
                          disabled={actionId === emp.id}
                          className="px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-all active:scale-95"
                          style={{
                            background: isPaused ? "rgba(209,250,229,0.9)" : "rgba(241,245,249,0.9)",
                            borderColor: isPaused ? "rgba(52,211,153,0.4)" : "rgba(0,0,0,0.08)",
                            color: isPaused ? "#059669" : "#64748b",
                          }}
                        >
                          {actionId === emp.id ? "···" : isPaused ? "Resume" : "Pause"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </OsWindow>

        {/* ─── WINDOW 2: PENDING APPROVALS ──────────────────────────────── */}
        <OsWindow
          pane={pById.approvals}
          icon={PANE_ICONS.approvals}
          badge={pendingApprovalsCount}
          onFocus={() => focusPane("approvals")}
          onClose={() => closePane("approvals")}
          onMinimise={() => miniPane("approvals")}
          onDrag={(dx, dy) => dragPane("approvals", dx, dy)}
        >
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                Founder Governance Gates
              </span>
              <span className="text-[10px] font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                {pendingApprovalsCount} Pending
              </span>
            </div>

            {loading ? (
              <div className="space-y-2 py-4">
                <div className="h-20 rounded-xl bg-white/60 animate-pulse border border-slate-100" />
              </div>
            ) : pendingApprovalsCount === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-slate-400">
                <span className="w-8 h-8 text-emerald-500">{Icons.check}</span>
                <p className="text-xs font-semibold text-slate-700">All Gates Clear</p>
                <p className="text-[11px] text-slate-400">No consequential actions pending founder signoff</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {approvals
                  .filter((a) => a.status === "PENDING")
                  .map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/70 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[12px] font-bold text-slate-900">{app.actionName}</div>
                          <div className="text-[10px] font-mono text-amber-900">{app.toolName}</div>
                        </div>
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 uppercase shrink-0">
                          {app.riskLevel || "GATE"}
                        </span>
                      </div>

                      {app.riskReason && (
                        <p className="text-[11px] text-amber-900 leading-snug bg-amber-100/70 p-2 rounded-lg border border-amber-200/60">
                          {app.riskReason}
                        </p>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleApprove(app.id)}
                          disabled={actionId === app.id}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1 shadow-xs"
                        >
                          <span className="w-3.5 h-3.5">{Icons.check}</span>
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleReject(app.id)}
                          disabled={actionId === app.id}
                          className="flex-1 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1"
                        >
                          <span className="w-3.5 h-3.5">{Icons.x}</span>
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </OsWindow>

        {/* ─── WINDOW 3: RUNNING TASKS / DIRECTIVES ──────────────────────── */}
        <OsWindow
          pane={pById.tasks}
          icon={PANE_ICONS.tasks}
          badge={runningTasksCount}
          onFocus={() => focusPane("tasks")}
          onClose={() => closePane("tasks")}
          onMinimise={() => miniPane("tasks")}
          onDrag={(dx, dy) => dragPane("tasks", dx, dy)}
        >
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                Directives &amp; Tasks
              </span>
              <Link
                href="/tasks/new"
                className="flex items-center gap-1 text-[11px] font-semibold text-[#2373F4] hover:underline"
              >
                <span className="w-3.5 h-3.5">{Icons.plus}</span>
                Dispatch
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2 py-4">
                <div className="h-12 rounded-xl bg-white/60 animate-pulse border border-slate-100" />
              </div>
            ) : tasks.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
                <span className="w-7 h-7">{Icons.tasks}</span>
                <p className="text-xs">No active directives dispatched</p>
                <Link
                  href="/tasks/new"
                  className="text-xs font-semibold text-[#2373F4] hover:underline"
                >
                  + Dispatch directive
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.slice(0, 8).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white/80 shadow-xs text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TaskBadge status={task.status} />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{task.title}</div>
                        {task.assignedEmployee && (
                          <div className="text-[10px] font-mono text-slate-500 truncate">
                            Owner: {task.assignedEmployee.name}
                          </div>
                        )}
                      </div>
                    </div>
                    <Link
                      href={`/tasks/${task.id}`}
                      className="text-[11px] text-[#2373F4] font-semibold hover:underline shrink-0 pl-2"
                    >
                      View
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </OsWindow>

        {/* ─── WINDOW 4: LIVE ACTIVITY / LEDGER ─────────────────────────── */}
        <OsWindow
          pane={pById.activity}
          icon={PANE_ICONS.activity}
          onFocus={() => focusPane("activity")}
          onClose={() => closePane("activity")}
          onMinimise={() => miniPane("activity")}
          onDrag={(dx, dy) => dragPane("activity", dx, dy)}
        >
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                Real-Time Operational Ledger
              </span>
              <Link href="/activity" className="text-[11px] font-semibold text-[#2373F4] hover:underline">
                Full Log →
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2 py-4">
                <div className="h-12 rounded-xl bg-white/60 animate-pulse border border-slate-100" />
              </div>
            ) : activities.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
                <span className="w-7 h-7">{Icons.activity}</span>
                <p className="text-xs">No runtime events recorded yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {activities.slice(0, 10).map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-xl bg-white/60 border border-slate-100 text-xs flex items-start justify-between gap-2 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        <span className="text-[#2373F4]">{act.actorName}</span> · {act.action}
                      </div>
                      {act.details && (
                        <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">{act.details}</p>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {act.createdAt
                        ? new Date(act.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                        : "now"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </OsWindow>

        {/* ─── WINDOW 5: CONNECTED APPS & INTEGRATIONS ──────────────────── */}
        <OsWindow
          pane={pById.integrations}
          icon={PANE_ICONS.integrations}
          badge={integrations.filter((i) => i.status === "CONNECTED").length}
          onFocus={() => focusPane("integrations")}
          onClose={() => closePane("integrations")}
          onMinimise={() => miniPane("integrations")}
          onDrag={(dx, dy) => dragPane("integrations", dx, dy)}
        >
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                Connected Applications
              </span>
              <Link href="/integrations" className="text-[11px] font-semibold text-[#2373F4] hover:underline">
                Manage →
              </Link>
            </div>

            {integrations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
                <span className="w-7 h-7">{Icons.integrations}</span>
                <p className="text-xs">No tools connected</p>
                <Link
                  href="/integrations"
                  className="px-3.5 py-1.5 rounded-lg bg-[#2373F4] text-white text-xs font-semibold"
                >
                  Connect GitHub / Slack
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {integrations.map((intg) => (
                  <div
                    key={intg.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white/80 shadow-xs text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          intg.status === "CONNECTED" ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                      <span className="font-bold text-slate-900 capitalize truncate">{intg.provider}</span>
                    </div>
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        intg.status === "CONNECTED"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {intg.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </OsWindow>
      </div>

      {/* ─── PERSISTENT FLOATING LOURA SIRI ORB ICON ──────────────────────── */}
      <div className="fixed bottom-22 right-8 z-40 select-none">
        <LouraSiriOrb
          size={68}
          active={isLouraChatOpen || louraLoading}
          pulsing={louraLoading}
          onClick={() => setIsLouraChatOpen((prev) => !prev)}
          title="Loura Intelligence (⌘J)"
        />
      </div>

      {/* ─── LOURA CHAT ASSISTANT PANEL / WINDOW (LIGHT THEMED) ───────────── */}
      {isLouraChatOpen && (
        <aside
          aria-label="Loura AI Desktop Chat"
          className="fixed bottom-20 right-8 z-50 w-[420px] max-w-[calc(100vw-2.5rem)] bg-white/95 backdrop-blur-2xl text-slate-900 rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[75vh] animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          {/* Header */}
          <div className="p-4 bg-white/90 backdrop-blur-md border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <LouraSiriOrb size={36} active={louraLoading} pulsing={louraLoading} />
              <div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <span>Loura Intelligence</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 font-semibold">
                    {activeCompany?.name || "Workspace"}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 font-mono">
                  Grounded in company memory &amp; verified facts
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsLouraChatOpen(false)}
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"
              title="Close"
            >
              <span className="text-sm font-bold">✕</span>
            </button>
          </div>

          {/* Quick Context Summary */}
          {overviewData && (
            <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-600 shrink-0">
              <span>Team: {employees.length} operators</span>
              <span>Open: {runningTasksCount} tasks</span>
              <span className="text-amber-600 font-semibold">Gates: {pendingApprovalsCount}</span>
            </div>
          )}

          {/* Messages Stream */}
          <div className="p-4 flex-1 overflow-y-auto space-y-3 min-h-[220px] max-h-[380px] bg-slate-50/40">
            {louraMessages.length === 0 ? (
              <div className="space-y-3 text-xs text-slate-600">
                <p className="leading-relaxed">
                  Hi! I&apos;m <strong>Loura</strong>, your central company intelligence. Ask me anything about your product architecture, operational priorities, or task delegation.
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-mono uppercase text-slate-400 font-bold">Recommended questions:</div>
                  {[
                    "Summarize our current priorities and blockers",
                    "What tasks need founder approval?",
                    "Status of active operators in our team",
                    "What is our verified product architecture?",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleSendLouraMessage(undefined, preset)}
                      className="w-full text-left p-2.5 rounded-xl bg-white hover:bg-blue-50/60 border border-slate-200/90 hover:border-blue-300 text-[11px] text-slate-700 shadow-2xs cursor-pointer transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              louraMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#2373F4] text-white ml-8 shadow-xs"
                      : "bg-white border border-slate-200/80 text-slate-800 mr-6 shadow-2xs"
                  }`}
                >
                  <div className={`text-[9px] font-mono uppercase mb-1 flex items-center justify-between ${m.role === "user" ? "text-blue-100" : "text-slate-400"}`}>
                    <span>{m.role === "user" ? "Founder" : "Loura"}</span>
                    {m.timestamp && <span>{m.timestamp}</span>}
                  </div>
                  <FormattedText content={m.content} isUser={m.role === "user"} />
                </div>
              ))
            )}
            {louraLoading && (
              <div className="flex items-center gap-2 text-xs font-mono text-blue-700 p-2 bg-blue-50 border border-blue-100 rounded-xl animate-pulse">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                <span>Loura is synthesizing workspace evidence…</span>
              </div>
            )}
          </div>

          {/* Input Footer */}
          <form
            onSubmit={(e) => handleSendLouraMessage(e)}
            className="p-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={louraInput}
              onChange={(e) => setLouraInput(e.target.value)}
              placeholder="Ask Loura a question or give a directive…"
              className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={louraLoading || !louraInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors shrink-0 shadow-xs"
            >
              Send
            </button>
          </form>
        </aside>
      )}

      {/* ─── macOS Dock ───────────────────────────────────────────────────── */}
      <div
        className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-end gap-3 px-6 py-2.5 rounded-[24px] z-30"
        style={{
          background: "rgba(255, 255, 255, 0.65)",
          backdropFilter: "blur(40px) saturate(180%) brightness(1.05)",
          WebkitBackdropFilter: "blur(40px) saturate(180%) brightness(1.05)",
          border: "1px solid rgba(255, 255, 255, 0.9)",
          boxShadow:
            "0 12px 40px rgba(15,23,42,0.14), 0 1px 0 rgba(255,255,255,1) inset, 0 -1px 0 rgba(0,0,0,0.04) inset",
        }}
      >
        {panes.map((p) => (
          <DockBtn
            key={p.id}
            pane={p}
            minimised={p.minimised}
            icon={PANE_ICONS[p.id as WinId]}
            onToggle={() => togglePane(p.id as WinId)}
            badge={winBadge[p.id as WinId]}
          />
        ))}

        <div className="w-px h-8 bg-slate-300/80 mx-1 self-center" />

        {/* Quick Launch Buttons */}
        <Link
          href="/employees/new"
          title="Hire AI Teammate"
          className="group w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 hover:scale-125 hover:-translate-y-2.5 active:scale-95 cursor-pointer"
          style={{
            background: "rgba(238,242,255,0.85)",
            border: "1px solid rgba(35,115,244,0.3)",
            boxShadow: "0 4px 16px rgba(35,115,244,0.15)",
          }}
        >
          <span className="w-5 h-5 text-[#2373F4]">{Icons.plus}</span>
        </Link>

        <Link
          href="/tasks/new"
          title="Dispatch Directive"
          className="group w-12 h-12 rounded-[14px] flex items-center justify-center transition-all duration-200 hover:scale-125 hover:-translate-y-2.5 active:scale-95 cursor-pointer"
          style={{
            background: "rgba(240,253,244,0.85)",
            border: "1px solid rgba(52,211,153,0.3)",
            boxShadow: "0 4px 16px rgba(52,211,153,0.15)",
          }}
        >
          <span className="w-5 h-5 text-emerald-600">{Icons.dispatch}</span>
        </Link>
      </div>
    </div>
  );
}
