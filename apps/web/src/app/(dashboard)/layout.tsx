"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { CreateWorkspaceModal } from "@/components/CreateWorkspaceModal";
import { LlouraLogoMark } from "@/components/LlouraLogo";

interface NavItem {
  href: string;
  label: string;
  matchPaths?: string[];
  icon: React.ReactNode;
}

const PRIMARY_NAV: NavItem[] = [
  {
    href: "/overview",
    label: "Home",
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: "/marketing-studio",
    label: "Marketing",
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
      </svg>
    ),
  },
  {
    href: "/sales",
    label: "Sales",
    matchPaths: ["/sales", "/acquisition"],
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m10-6a4 4 0 11-8 0 4 4 0 018 0zM7 10a4 4 0 110-8 4 4 0 010 8z" />
      </svg>
    ),
  },
  {
    href: "/approvals",
    label: "Approvals",
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

const ASK_SUGGESTIONS = [
  "Find 50 potential customers for my business.",
  "Create a social media campaign.",
  "Generate a UGC video for my product.",
  "Prepare a cold email campaign.",
  "Follow up with customers who haven't responded.",
];

interface AskMessage {
  role: "user" | "assistant";
  content: string;
  actionTaken?: string | null;
  approvalCreated?: { id: string; actionName: string } | null;
  suggestedLink?: { label: string; href: string } | null;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, companies, activeCompany, loading, switchCompany, logout } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [createWsModalOpen, setCreateWsModalOpen] = useState(false);
  const [pendingApprovalCount, setPendingApprovalCount] = useState<number>(0);

  // Persistent "Ask Lloura" slide-over assistant
  const [askOpen, setAskOpen] = useState(false);
  const [askInput, setAskInput] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askMessages, setAskMessages] = useState<AskMessage[]>([]);

  const wsDropdownRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (loading || !user) return;
    const isOnboarding = pathname === "/onboarding" || pathname?.startsWith("/onboarding/");
    if (!isOnboarding && (!activeCompany || !activeCompany.onboardingCompleted)) {
      router.replace("/onboarding");
    }
  }, [loading, user, activeCompany, pathname, router]);

  useEffect(() => {
    if (!activeCompany?.id || pathname === "/onboarding") return;
    api
      .getApprovals(activeCompany.id)
      .then((res) => {
        const count = (res.approvals || []).filter((a: any) => a.status === "PENDING").length;
        setPendingApprovalCount(count);
      })
      .catch(() => null);
  }, [activeCompany?.id, pathname]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAskOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setAskOpen(false);
        setSidebarOpen(false);
        setWsDropdownOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wsDropdownRef.current && !wsDropdownRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleAskLloura = async (e?: React.FormEvent, preset?: string) => {
    if (e) e.preventDefault();
    const prompt = (preset ?? askInput).trim();
    if (!prompt || !activeCompany?.id || askLoading) return;

    const next: AskMessage[] = [...askMessages, { role: "user", content: prompt }];
    setAskMessages(next);
    if (!preset) setAskInput("");
    setAskLoading(true);
    try {
      const res = await api.askLloura(activeCompany.id, prompt, pathname || "/overview");
      setAskMessages([
        ...next,
        {
          role: "assistant",
          content: res.reply,
          actionTaken: res.actionTaken,
          approvalCreated: res.approvalCreated,
          suggestedLink: res.suggestedLink,
        },
      ]);
      if (res.approvalCreated) {
        setPendingApprovalCount((c) => c + 1);
      }
    } catch (err: any) {
      setAskMessages([
        ...next,
        { role: "assistant", content: err?.message || "Something went wrong. Please try again." },
      ]);
    } finally {
      setAskLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#FAF9F7] text-neutral-600 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-neutral-200 border-t-neutral-900 rounded-full animate-spin" />
          <p className="text-xs text-neutral-500">Opening Lloura…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  if (pathname === "/onboarding" || pathname?.startsWith("/onboarding/")) {
    return <div className="min-h-screen w-full bg-[#FAF9F7] text-neutral-900 font-sans antialiased">{children}</div>;
  }

  const getInitials = (name?: string) =>
    (name || "U")
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const pageTitle =
    pathname === "/overview"
      ? "Home"
      : pathname?.startsWith("/marketing")
      ? "Marketing"
      : pathname?.startsWith("/sales") || pathname?.startsWith("/acquisition")
      ? "Sales"
      : pathname?.startsWith("/approvals")
      ? "Approvals"
      : pathname?.startsWith("/integrations")
      ? "Integrations"
      : pathname?.startsWith("/automations")
      ? "Approval Rules"
      : pathname?.startsWith("/analytics")
      ? "Reports"
      : pathname?.startsWith("/settings")
      ? "Settings"
      : "Lloura";

  return (
    <div className="flex h-screen bg-[#FAF9F7] text-neutral-900 overflow-hidden font-sans">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-neutral-900/20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Minimal Left Sidebar (4 Primary Navigation Sections) */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-white border-r border-neutral-200/80 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ width: 232 }}
      >
        {/* Brand + Business Switcher */}
        <div className="px-4 py-4 border-b border-neutral-100 shrink-0 relative" ref={wsDropdownRef}>
          <div className="flex items-center justify-between mb-3 px-1">
            <Link href="/overview" className="flex items-center gap-2">
              <LlouraLogoMark className="w-7 h-7 shrink-0" />
              <span className="text-[15px] font-semibold tracking-tight text-neutral-900">Lloura</span>
            </Link>
          </div>

          <button
            onClick={() => setWsDropdownOpen((v) => !v)}
            className="flex items-center justify-between gap-2 w-full px-2.5 py-2 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200/80 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-neutral-900 text-white flex items-center justify-center text-[11px] font-semibold shrink-0">
                {(activeCompany?.name || "B")[0].toUpperCase()}
              </div>
              <span className="text-xs font-medium text-neutral-900 truncate">
                {activeCompany?.name || "Your Business"}
              </span>
            </div>
            <svg className="w-3.5 h-3.5 text-neutral-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {wsDropdownOpen && (
            <div className="absolute left-4 right-4 top-full mt-1 z-40 bg-white border border-neutral-200 shadow-lg rounded-xl overflow-hidden divide-y divide-neutral-100">
              <div className="p-1.5 max-h-44 overflow-y-auto space-y-0.5">
                {companies.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      switchCompany(c.id);
                      setWsDropdownOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      c.id === activeCompany?.id ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="truncate">{c.name}</span>
                    {c.id === activeCompany?.id && <span className="text-neutral-900">✓</span>}
                  </button>
                ))}
              </div>
              <div className="p-1.5">
                <button
                  onClick={() => {
                    setWsDropdownOpen(false);
                    setCreateWsModalOpen(true);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  + Add another business
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Four Primary Navigation Sections */}
        <nav className="flex-1 px-3 py-5 space-y-1">
          {PRIMARY_NAV.map((item) => {
            const matches = item.matchPaths || [item.href];
            const active = matches.some((p) => pathname === p || pathname?.startsWith(p + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14px] transition-colors ${
                  active
                    ? "bg-neutral-900 text-white font-medium"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                <span className={active ? "text-white" : "text-neutral-400"}>{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.href === "/approvals" && pendingApprovalCount > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center ${
                      active ? "bg-white text-neutral-900" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {pendingApprovalCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Profile & Settings Popover (Integrations, Rules, Reports, Team, Billing) */}
        <div className="p-3 border-t border-neutral-100 shrink-0 relative" ref={profileMenuRef}>
          {profileMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 bg-white border border-neutral-200 rounded-xl shadow-lg p-1.5 space-y-0.5 text-xs z-40">
              <Link
                href="/integrations"
                onClick={() => setProfileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
              >
                Connected Channels
              </Link>
              <Link
                href="/automations"
                onClick={() => setProfileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
              >
                Approval Rules
              </Link>
              <Link
                href="/analytics"
                onClick={() => setProfileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
              >
                Business Reports
              </Link>
              <Link
                href="/settings"
                onClick={() => setProfileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
              >
                Settings, Team & Billing
              </Link>
              <Link
                href="/onboarding"
                onClick={() => setProfileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
              >
                Business Setup Guide
              </Link>
              <div className="my-1 border-t border-neutral-100" />
              <button
                onClick={async () => {
                  await logout();
                  window.location.href = "/login";
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          )}

          <button
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer text-left"
          >
            <div className="w-8 h-8 rounded-full bg-neutral-200 text-neutral-800 text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user?.fullName)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-neutral-900 truncate">{user?.fullName || "Account"}</div>
              <div className="text-[11px] text-neutral-400 truncate">Settings & channels</div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Clean Minimal Top Header with Persistent "Ask Lloura" */}
        <header className="h-15 bg-white border-b border-neutral-200/80 px-5 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden w-9 h-9 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 rounded-lg"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-neutral-900 tracking-tight">{pageTitle}</span>
          </div>

          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 text-xs font-medium transition-colors cursor-pointer"
          >
            <span>Ask Lloura to prepare work…</span>
            <kbd className="hidden sm:inline-block text-[10px] text-neutral-400 bg-white border border-neutral-200 px-1.5 py-0.5 rounded">
              ⌘K
            </kbd>
          </button>
        </header>

        <main className="flex-1 overflow-auto">{children}</main>
      </div>

      {/* Persistent "Ask Lloura" Slide-Over Panel */}
      {askOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-neutral-900/20" onClick={() => setAskOpen(false)} />
          <aside className="relative w-full max-w-[440px] bg-white h-full shadow-xl border-l border-neutral-200 flex flex-col">
            <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Ask Lloura</h2>
                <p className="text-xs text-neutral-500">
                  Request marketing or sales tasks. Important actions always wait for your approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="w-8 h-8 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {askMessages.length === 0 ? (
                <div className="space-y-4">
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    Tell Lloura what you need for <span className="font-medium text-neutral-900">{activeCompany?.name}</span>. Try one of these:
                  </p>
                  <div className="space-y-2">
                    {ASK_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleAskLloura(undefined, s)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-xs text-neutral-800 transition-colors cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                askMessages.map((m, idx) => (
                  <div key={idx} className={m.role === "user" ? "flex justify-end" : "space-y-2"}>
                    <div
                      className={`px-4 py-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === "user"
                          ? "bg-neutral-900 text-white max-w-[85%]"
                          : "bg-neutral-50 border border-neutral-200/80 text-neutral-800"
                      }`}
                    >
                      {m.actionTaken && (
                        <div className="text-[11px] font-semibold text-emerald-700 mb-1.5">✓ {m.actionTaken}</div>
                      )}
                      {m.content}
                      {m.approvalCreated && (
                        <div className="mt-2.5 pt-2.5 border-t border-neutral-200/70 text-[11px] text-amber-800">
                          Waiting for approval: <span className="font-medium">{m.approvalCreated.actionName}</span>
                        </div>
                      )}
                      {m.suggestedLink && (
                        <div className="mt-2.5">
                          <Link
                            href={m.suggestedLink.href}
                            onClick={() => setAskOpen(false)}
                            className="inline-block text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600"
                          >
                            {m.suggestedLink.label} →
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {askLoading && (
                <div className="px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-500">
                  Preparing your request…
                </div>
              )}
            </div>

            <form onSubmit={(e) => handleAskLloura(e)} className="p-4 border-t border-neutral-100 bg-white flex items-center gap-2">
              <input
                type="text"
                value={askInput}
                onChange={(e) => setAskInput(e.target.value)}
                placeholder="What would you like Lloura to prepare?"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:border-neutral-900 focus:outline-none text-xs"
              />
              <button
                type="submit"
                disabled={askLoading || !askInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-white text-xs font-medium cursor-pointer"
              >
                Send
              </button>
            </form>
          </aside>
        </div>
      )}

      <CreateWorkspaceModal isOpen={createWsModalOpen} onClose={() => setCreateWsModalOpen(false)} />
    </div>
  );
}
