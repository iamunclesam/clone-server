"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { CreateWorkspaceModal } from "@/components/CreateWorkspaceModal";
import { LouraSiriOrb } from "@/components/LouraSiriOrb";
import { LlouraLogoMark } from "@/components/LlouraLogo";
import { FormattedText } from "@/components/FormattedText";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: null,
    items: [
      {
        href: "/overview",
        label: "Loura",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        ),
      },
    ],
  },
  {
    label: "AI Workforce",
    items: [
      {
        href: "/employees",
        label: "AI Employees",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <circle cx="12" cy="8" r="4" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
        ),
      },
      {
        href: "/marketing",
        label: "CMO Growth Studio",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8m0 0h-5m5 0v5" />
          </svg>
        ),
      },
      {
        href: "/teams",
        label: "Teams",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m10-6a4 4 0 11-8 0 4 4 0 018 0zM7 10a4 4 0 110-8 4 4 0 010 8z" />
          </svg>
        ),
      },
      {
        href: "/channels",
        label: "Team Channels",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        ),
      },
      {
        href: "/tasks",
        label: "Tasks",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        ),
      },
      {
        href: "/workflows",
        label: "Workflows",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <circle cx="18" cy="5" r="2" />
            <circle cx="6" cy="12" r="2" />
            <circle cx="18" cy="19" r="2" />
            <path strokeLinecap="round" d="M8 12h8M16 5H8l-2 7 2 7h8" />
          </svg>
        ),
      },
      {
        href: "/runtime",
        label: "Runtime Engine",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        ),
      },
    ],
  },
  {
    label: "Platform",
    items: [
      {
        href: "/integrations",
        label: "Connect Apps",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 005.656-5.656l-1.1 1.1" />
          </svg>
        ),
      },
      {
        href: "/workspaces",
        label: "Workspaces",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4" />
          </svg>
        ),
      },
      {
        href: "/memory",
        label: "Memory",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
        ),
      },
      {
        href: "/approvals",
        label: "Approvals",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        ),
      },
      {
        href: "/activity",
        label: "Activity",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        ),
      },
    ],
  },
  {
    label: null,
    items: [
      {
        href: "/settings",
        label: "Settings",
        icon: (
          <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        ),
      },
    ],
  },
];

const CMD_ACTIONS: Array<{
  icon: React.ReactNode;
  label: string;
  hint: string;
  href: string;
}> = [
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <circle cx="12" cy="8" r="4" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
      </svg>
    ),
    label: "Hire new AI employee",
    hint: "N E",
    href: "/employees/new",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    label: "Create task",
    hint: "N T",
    href: "/tasks/new",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <circle cx="18" cy="5" r="2" />
        <circle cx="6" cy="12" r="2" />
        <circle cx="18" cy="19" r="2" />
        <path strokeLinecap="round" d="M8 12h8M16 5H8l-2 7 2 7h8" />
      </svg>
    ),
    label: "Build workflow",
    hint: "N W",
    href: "/workflows",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
    label: "Runtime Engine",
    hint: "",
    href: "/runtime",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 005.656-5.656l-1.1 1.1" />
      </svg>
    ),
    label: "Connect app integration",
    hint: "N I",
    href: "/integrations",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
    label: "Review pending approvals",
    hint: "",
    href: "/approvals",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    label: "Open activity log",
    hint: "",
    href: "/activity",
  },
  {
    icon: (
      <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
    label: "Settings",
    hint: "G S",
    href: "/settings",
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeCompany, companies, switchCompany, logout, loading } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [createWsModalOpen, setCreateWsModalOpen] = useState(false);
  const [noraOrbOpen, setNoraOrbOpen] = useState(false);
  const [noraMessages, setNoraMessages] = useState<Array<{ role: "user" | "assistant"; content: string; timestamp?: string }>>([]);
  const [noraInput, setNoraInput] = useState("");
  const [noraLoading, setNoraLoading] = useState(false);
  const [noraQuickBrief, setNoraQuickBrief] = useState<any>(null);
  const wsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (loading || !user) return;
    if (!activeCompany) {
      if (pathname !== "/onboarding") router.push("/onboarding");
      return;
    }
    if (!activeCompany.onboardingCompleted && pathname === "/") {
      router.push("/onboarding");
    }
  }, [loading, user, activeCompany, pathname, router]);

  useEffect(() => {
    if (!activeCompany?.id || typeof window === "undefined") return;
    const saved = sessionStorage.getItem(`nora_chat_history_${activeCompany.id}`);
    if (saved) {
      try {
        setNoraMessages(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  }, [activeCompany?.id, noraOrbOpen]);

  useEffect(() => {
    if (!noraOrbOpen || !activeCompany?.id) return;
    api.getNoraOverview(activeCompany.id).then(setNoraQuickBrief).catch(() => null);
  }, [noraOrbOpen, activeCompany?.id]);

  const handleSendOrbMessage = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const msg = (preset ?? noraInput).trim();
    if (!msg || !activeCompany?.id || noraLoading) return;

    const next = [
      ...noraMessages,
      { role: "user" as const, content: msg, timestamp: new Date().toLocaleTimeString() },
    ];
    setNoraMessages(next);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(`nora_chat_history_${activeCompany.id}`, JSON.stringify(next.slice(-16)));
    }
    if (!preset) setNoraInput("");
    setNoraLoading(true);
    try {
      const res = await api.chatWithNora(
        activeCompany.id,
        msg,
        next.map((m) => ({ role: m.role, content: m.content })),
        pathname || "/"
      );
      const updated = [
        ...next,
        { role: "assistant" as const, content: res.response, timestamp: new Date().toLocaleTimeString() },
      ];
      setNoraMessages(updated);
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`nora_chat_history_${activeCompany.id}`, JSON.stringify(updated.slice(-16)));
      }
    } catch (err: any) {
      const updated = [
        ...next,
        {
          role: "assistant" as const,
          content: `Could not reach Nora intelligence service: ${err?.message || "unknown error"}.`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ];
      setNoraMessages(updated);
    } finally {
      setNoraLoading(false);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setCmdOpen(true); }
      if (e.key === "Escape") { setCmdOpen(false); setSidebarOpen(false); setWsDropdownOpen(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wsDropdownRef.current && !wsDropdownRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-white font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#F2F7A0]/30 border-t-[#2373F4] rounded-full animate-spin" />
          <p className="text-xs font-mono text-slate-400">Authenticating Lloura AI OS session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (pathname === "/onboarding" || pathname?.startsWith("/onboarding/")) {
    return (
      <div className="min-h-screen w-full bg-[#F6F6F4] text-zinc-900 font-sans antialiased">
        {children}
      </div>
    );
  }

  const filteredActions = CMD_ACTIONS.filter(
    (a) => !cmdQuery || a.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  const getInitials = (name?: string) => {
    if (!name) return "ME";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="flex h-screen bg-[#f9fafb] text-slate-900 overflow-hidden font-sans">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ─── LEFT SIDEBAR ──────────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-white border-r border-slate-200/70 transition-transform duration-200 lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        style={{ width: 240 }}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <Link href="/overview" className="flex items-center gap-2.5">
            <LlouraLogoMark className="w-8 h-8 shrink-0" />
            <span className="text-[16px] font-semibold tracking-tight text-slate-900">Lloura</span>
          </Link>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F2F7A0] text-slate-900">
            AI OS
          </span>
        </div>

        {/* Global Search */}
        <div className="px-3.5 py-3 border-b border-slate-100 shrink-0">
          <button
            onClick={() => setCmdOpen(true)}
            className="flex items-center gap-2.5 w-full h-8.5 px-3 rounded-lg border border-slate-200/90 bg-slate-50 hover:bg-slate-100/70 text-slate-500 text-[12px] hover:border-slate-300 transition-all cursor-pointer shadow-xs"
          >
            <svg className="w-3.5 h-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35" />
            </svg>
            <span className="flex-1 text-left">Search commands…</span>
            <kbd className="text-[10px] bg-white border border-slate-200 text-slate-500 px-1.5 py-0.5 rounded-md font-mono">⌘K</kbd>
          </button>
        </div>

        {/* Workspace Selector Dropdown & Badge */}
        <div className="px-3.5 py-3 border-b border-slate-100 shrink-0 relative" ref={wsDropdownRef}>
          <button
            onClick={() => setWsDropdownOpen(!wsDropdownOpen)}
            className="flex items-center justify-between gap-2.5 w-full p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100/80 border border-slate-200/90 transition-all text-left cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-6.5 h-6.5 rounded-md bg-slate-900 text-white flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                {(activeCompany?.name || "W")[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-slate-900 truncate leading-snug">
                  {activeCompany?.name || "Workspace"}
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">
                  {activeCompany?.companyType || "Active Workspace"}
                </div>
              </div>
            </div>
            <svg className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${wsDropdownOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {/* Dropdown Menu */}
          {wsDropdownOpen && (
            <div className="absolute left-3.5 right-3.5 top-full mt-1.5 z-40 bg-white border border-slate-200 shadow-xl rounded-xl divide-y divide-slate-100 font-sans overflow-hidden">
              <div className="p-2 space-y-0.5 max-h-48 overflow-y-auto">
                <p className="px-2.5 py-1 text-[10px] font-semibold font-mono text-slate-400 uppercase tracking-wider">
                  Workspaces
                </p>
                {companies.map((c) => {
                  const isActive = c.id === activeCompany?.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        switchCompany(c.id);
                        setWsDropdownOpen(false);
                      }}
                      className={`flex items-center justify-between w-full px-2.5 py-2 rounded-lg text-[12px] transition-colors cursor-pointer ${isActive ? "bg-slate-100 text-slate-900 font-bold" : "text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-4 h-4 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center text-[9px] font-mono font-semibold">
                          {c.name[0].toUpperCase()}
                        </span>
                        <span className="truncate">{c.name}</span>
                      </div>
                      {isActive && (
                        <svg className="w-3.5 h-3.5 text-slate-900 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="p-2">
                <button
                  onClick={() => {
                    setWsDropdownOpen(false);
                    setCreateWsModalOpen(true);
                  }}
                  className="flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-[12px] font-semibold text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                  Create New Workspace
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3.5 px-3 space-y-5">
          {NAV_GROUPS.map((group, gIdx) => (
            <div key={gIdx}>
              {group.label && (
                <p className="px-3 mb-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-[0.1em]">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-100 ${active
                          ? "bg-[#2373F4]/10 text-[#2373F4] font-semibold"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                    >
                      <span className={`shrink-0 ${active ? "text-[#2373F4]" : "text-slate-400"}`}>
                        {item.icon}
                      </span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="shrink-0 min-w-[18px] h-[18px] bg-[#F2F7A0] text-slate-900 text-[10px] font-bold flex items-center justify-center px-1 font-mono rounded-full">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Help & User Footer */}
        <div className="px-3 pb-4 pt-3 border-t border-slate-100 shrink-0 space-y-1">
          <Link
            href="/audit-logs"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
          >
            <svg className="w-[17px] h-[17px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 9a2.5 2.5 0 1 1 4.4 1.6c-1.1 1.1-1.9 1.5-1.9 3M12 17h.01" />
            </svg>
            Help & Audit Logs
          </Link>

          {/* User profile */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors group">
            <div className="w-7 h-7 rounded-md bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 font-mono">
              {getInitials(user?.fullName)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-semibold text-slate-800 truncate">{user?.fullName || "You"}</div>
              <div className="text-[10px] text-slate-400 truncate font-mono">{user?.email || "You"}</div>
            </div>
            <button
              onClick={async () => {
                await logout();
                window.location.href = "/login";
              }}
              title="Sign out"
              className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* ─── MAIN AREA ──────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top header */}
        <header className="h-14 sm:h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between shrink-0 font-sans shadow-xs">

          {/* Left section */}
          <div className="flex items-center gap-3 min-w-0">

            {/* Mobile hamburger */}
            <button
              className="lg:hidden w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors rounded-lg shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <svg
                className="w-[19px] h-[19px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            {/* Mobile brand */}
            <Link
              href="/overview"
              className="lg:hidden flex items-center gap-2 min-w-0"
            >
              <div className="w-7 h-7 bg-[#2373F4] text-white font-bold text-xs flex items-center justify-center rounded-lg shrink-0 ring-2 ring-[#F2F7A0]">
                L
              </div>

              <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                Lloura
              </span>
            </Link>

            {/* Desktop Breadcrumb */}
            <div className="hidden lg:flex items-center gap-2.5 text-xs min-w-0">
              <span className="font-semibold text-slate-900 tracking-tight">
                {pathname === "/overview"
                  ? "Loura Command Center"
                  : pathname
                    .replace("/", "")
                    .replace(/-/g, " ")
                    .toUpperCase()}
              </span>

              <span className="text-slate-300">/</span>

              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium truncate max-w-[200px]">
                {activeCompany?.name || "Your Workspace"}
              </span>
            </div>
          </div>

          {/* Right section */}
          <div className="flex items-center gap-2 shrink-0">

            {/* Workspace button — desktop/tablet */}
            <button
              onClick={() => setCreateWsModalOpen(true)}
              className="hidden md:flex items-center gap-1.5 h-8.5 px-3 border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-[12px] font-semibold transition-all cursor-pointer rounded-lg shadow-xs"
            >
              <svg
                className="w-3.5 h-3.5 text-slate-500"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 5v14M5 12h14"
                />
              </svg>
              Workspace
            </button>

            {/* Hire AI Employee */}
            <Link
              href="/employees/new"
              title="Hire AI Employee"
              className="flex items-center justify-center gap-1.5 h-8.5 px-3.5 bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-[12px] font-semibold transition-all shadow-xs cursor-pointer rounded-lg"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 5v14M5 12h14"
                />
              </svg>
              <span className="hidden sm:inline">
                Hire Teammate
              </span>
            </Link>

            {/* Notifications */}
            <button
              aria-label="Notifications"
              className="relative w-8.5 h-8.5 border border-slate-200/90 bg-white text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-slate-50 flex items-center justify-center transition-all cursor-pointer rounded-lg shadow-xs"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#2373F4] rounded-full" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>

      {/* ─── CREATE WORKSPACE MODAL ─────────────────────────────────────── */}
      <CreateWorkspaceModal
        isOpen={createWsModalOpen}
        onClose={() => setCreateWsModalOpen(false)}
      />

      {/* ─── PERSISTENT FLOATING LOURA ORB & GLOBAL ASSISTANT PANEL ─────── */}
      {activeCompany && pathname !== "/overview" && (
        <>
          <div className="fixed bottom-6 right-6 z-40 select-none">
            <LouraSiriOrb
              size={62}
              active={noraOrbOpen || noraLoading}
              pulsing={noraLoading}
              onClick={() => setNoraOrbOpen((prev) => !prev)}
              title="Loura Intelligence"
            />
          </div>

          {noraOrbOpen && (
            <aside
              aria-label="Loura Global Intelligence Panel"
              className="fixed bottom-24 right-6 z-40 w-[380px] max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-2xl text-slate-900 rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[75vh] animate-in fade-in slide-in-from-bottom-4 duration-200"
            >
              {/* Panel Header */}
              <div className="p-4 bg-white/90 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <LouraSiriOrb size={32} active={noraLoading} pulsing={noraLoading} />
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>Loura Intelligence</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 font-semibold">
                        {activeCompany.name}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Context: {pathname} · Lloura Shared Memory
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/overview"
                    onClick={() => setNoraOrbOpen(false)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-mono bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors"
                  >
                    Full Overview
                  </Link>
                  <button
                    type="button"
                    onClick={() => setNoraOrbOpen(false)}
                    aria-label="Close Loura panel"
                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Quick Workspace Status Bar */}
              {noraQuickBrief && (
                <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-600">
                  <span>Specialists: {noraQuickBrief.team?.length || 0}</span>
                  <span>Open: {(noraQuickBrief.tasks?.pending || 0) + (noraQuickBrief.tasks?.inProgress || 0)}</span>
                  <span className="text-amber-600 font-semibold">Approvals: {noraQuickBrief.pendingApprovals?.length || 0}</span>
                </div>
              )}

              {/* Messages */}
              <div className="p-4 flex-1 overflow-y-auto space-y-2.5 min-h-[220px] max-h-[360px] bg-slate-50/40">
                {noraMessages.length === 0 ? (
                  <div className="space-y-2.5 text-xs text-slate-600">
                    <p>
                      Loura is connected to your company knowledge base, specialist AI employees, and Runtime Engine without leaving <strong>{pathname}</strong>.
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        "What are our top priorities right now?",
                        "Summarize open blockers and pending approvals",
                        "Recommend next tasks for our AI team",
                      ].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => handleSendOrbMessage(undefined, p)}
                          className="text-left px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50/60 border border-slate-200/90 hover:border-blue-300 text-[11px] text-slate-700 shadow-2xs cursor-pointer transition-colors"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  noraMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-2xl text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-[#2373F4] text-white ml-6 shadow-xs"
                          : "bg-white border border-slate-200/80 text-slate-800 mr-4 shadow-2xs"
                      }`}
                    >
                      <FormattedText content={m.content} isUser={m.role === "user"} />
                    </div>
                  ))
                )}
                {noraLoading && (
                  <div className="text-[11px] font-mono text-blue-700 p-2 bg-blue-50 border border-blue-100 rounded-xl animate-pulse">
                    Loura is synthesizing workspace evidence…
                  </div>
                )}
              </div>

              {/* Input */}
              <form onSubmit={(e) => handleSendOrbMessage(e)} className="p-3 bg-white border-t border-slate-100 flex items-center gap-2">
                <label htmlFor="nora-orb-input" className="sr-only">
                  Message Loura
                </label>
                <input
                  id="nora-orb-input"
                  type="text"
                  value={noraInput}
                  onChange={(e) => setNoraInput(e.target.value)}
                  placeholder="Ask Loura or coordinate specialists…"
                  className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={noraLoading || !noraInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  Send
                </button>
              </form>
            </aside>
          )}
        </>
      )}

      {/* ─── COMMAND PALETTE ────────────────────────────────────────────── */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[16vh] px-4">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => { setCmdOpen(false); setCmdQuery(""); }} />
          <div className="relative w-full max-w-[540px] bg-white shadow-2xl rounded-2xl border border-slate-200 overflow-hidden font-sans">

            {/* Search input */}
            <div className="flex items-center gap-3 px-4.5 h-13 border-b border-slate-100">
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35" />
              </svg>
              <input
                autoFocus
                type="text"
                placeholder="Search tools, teammates, or run command…"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                className="flex-1 bg-transparent text-slate-900 text-sm placeholder:text-slate-400 outline-none"
              />
              <kbd className="text-[10px] text-slate-400 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md font-mono">ESC</kbd>
            </div>

            {/* Results */}
            <div className="p-2 max-h-80 overflow-y-auto space-y-0.5">
              {filteredActions.length > 0 ? (
                filteredActions.map((cmd) => (
                  <Link
                    key={cmd.label}
                    href={cmd.href}
                    onClick={() => { setCmdOpen(false); setCmdQuery(""); }}
                    className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl text-[13px] text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <span className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                      {cmd.icon}
                    </span>
                    <span className="flex-1 font-medium">{cmd.label}</span>
                    {cmd.hint && (
                      <span className="text-[10px] text-slate-400 font-mono bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md">
                        {cmd.hint}
                      </span>
                    )}
                  </Link>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-sm text-slate-400">
                  No matching commands found for "{cmdQuery}"
                </div>
              )}
            </div>

            {/* Footer hint */}
            <div className="flex items-center gap-4 px-4.5 py-2.5 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-400">
              <span className="flex items-center gap-1"><kbd className="font-mono bg-white border border-slate-200 px-1 rounded text-[10px]">↑↓</kbd> navigate</span>
              <span className="flex items-center gap-1"><kbd className="font-mono bg-white border border-slate-200 px-1 rounded text-[10px]">↵</kbd> open</span>
              <span className="flex items-center gap-1"><kbd className="font-mono bg-white border border-slate-200 px-1 rounded text-[10px]">ESC</kbd> close</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
