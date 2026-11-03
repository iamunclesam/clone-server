"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, Team } from "@/lib/api";
import { CreateTeamModal } from "@/components/CreateTeamModal";
import { AssignTeamMembersModal } from "@/components/AssignTeamMembersModal";

function getTeamCapacity(team: Team): { percent: number; filledBars: number } {
  const memberCount = team.memberCount || team.members?.length || 0;
  if (memberCount === 0) return { percent: 0, filledBars: 0 };
  const percent = Math.min(100, Math.max(50, memberCount * 25));
  const filledBars = Math.round((percent / 100) * 4);
  return { percent, filledBars };
}

export default function TeamsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<"all" | "active">("all");

  // Filters & Controls
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"ALL" | "CAPACITY" | "NAME" | "MEMBERS">("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Dropdown states
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [manageTeam, setManageTeam] = useState<Team | null>(null);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside() {
      setSortDropdownOpen(false);
      setActiveMenuId(null);
    }
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  const loadTeams = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTeams(companyId);
      setTeams(res.teams || []);
    } catch (err: any) {
      console.warn("Teams load error:", err);
      setError("Unable to sync squads from live API.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const filteredTeams = useMemo(() => {
    return teams
      .filter((team) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          team.name.toLowerCase().includes(q) ||
          (team.description && team.description.toLowerCase().includes(q)) ||
          (team.leadEmployee?.name && team.leadEmployee.name.toLowerCase().includes(q)) ||
          (team.lead && team.lead.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === "NAME") return a.name.localeCompare(b.name);
        if (sortBy === "CAPACITY") {
          return getTeamCapacity(b).percent - getTeamCapacity(a).percent;
        }
        if (sortBy === "MEMBERS") {
          const countA = a.memberCount || a.members?.length || 0;
          const countB = b.memberCount || b.members?.length || 0;
          return countB - countA;
        }
        return 0;
      });
  }, [teams, search, sortBy]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 font-sans antialiased text-slate-800">
      
      {/* ── Top Header (Exact People layout, adapted for Teams) ─────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Teams
          </h1>
          
          {/* Navigation Tabs */}
          <div className="flex items-center gap-6 mt-3">
            <button
              onClick={() => setActiveTab("all")}
              className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer relative ${
                activeTab === "all"
                  ? "text-blue-600 font-bold"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <span>All Teams ({teams.length})</span>
              {activeTab === "all" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab("active")}
              className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer relative ${
                activeTab === "active"
                  ? "text-blue-600 font-bold"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <span>Active Squads</span>
              {activeTab === "active" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
              )}
            </button>
          </div>
        </div>

        {/* Search Bar & Create Team Button */}
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-80">
            <input
              type="text"
              placeholder="Search by team, lead, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-4 pr-10 bg-slate-50/80 hover:bg-slate-50 focus:bg-white border border-slate-200/90 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all shadow-2xs"
            />
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-9 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <button
            onClick={() => setCreateModalOpen(true)}
            className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span className="text-base leading-none">+</span>
            <span>Create Team</span>
          </button>
        </div>
      </div>

      {/* ── Filter Bar (Same visual feel) ────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setSortBy("ALL");
              setSearch("");
            }}
            title="Reset filters"
            className="h-9 px-3 rounded-xl border border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            <span>All Squads</span>
            <svg className="w-3.5 h-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        {/* Right side: Sort by & View Toggle */}
        <div className="flex items-center gap-3">
          
          {/* Sort By Dropdown */}
          <div className="relative flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs text-slate-400 font-medium">Sort by:</span>
            <button
              onClick={() => {
                setSortDropdownOpen(!sortDropdownOpen);
              }}
              className="text-xs font-semibold text-slate-800 hover:text-blue-600 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>{sortBy === "ALL" ? "All" : sortBy === "CAPACITY" ? "Capacity" : sortBy === "NAME" ? "Name" : "Members"}</span>
              <svg className="w-3 h-3 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {sortDropdownOpen && (
              <div className="absolute right-0 top-7 z-30 w-44 bg-white border border-slate-200/90 rounded-xl shadow-lg p-1.5 space-y-0.5 text-xs font-medium">
                {(["ALL", "CAPACITY", "NAME", "MEMBERS"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSortBy(s);
                      setSortDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      sortBy === s
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {s === "ALL" ? "All" : s === "CAPACITY" ? "Capacity" : s === "NAME" ? "Name" : "Member Count"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* View Mode Toggle Button (Grid vs List) */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60 shadow-2xs">
            <button
              onClick={() => setViewMode("grid")}
              title="Grid View"
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode("list")}
              title="List View"
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadTeams} className="font-bold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ── Teams Cards Grid (Same UI, WITHOUT Profile Picture) ──────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-64 bg-white border border-slate-200/80 rounded-3xl animate-pulse shadow-xs"
            />
          ))}
        </div>
      ) : filteredTeams.length === 0 ? (
        /* Empty State if no team was created */
        <div className="p-16 text-center bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto text-base font-bold font-mono">
            T
          </div>
          <div className="text-sm font-bold text-slate-800">No teams created yet</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Organize specialized employees into focused departments like Core Engineering, Growth, or Customer Ops.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold shadow-xs hover:bg-slate-800 cursor-pointer transition-colors"
          >
            + Create First Team
          </button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {filteredTeams.map((team) => {
            const { percent, filledBars } = getTeamCapacity(team);
            const count = team.memberCount || team.members?.length || 0;
            const leadName = team.leadEmployee?.name || team.lead || "Unassigned";

            return (
              <div
                key={team.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-6 pt-5 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between relative group"
              >
                {/* Three-dot Menu */}
                <div className="absolute top-5 right-5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => setActiveMenuId(activeMenuId === team.id ? null : team.id)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Options"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="12" cy="19" r="1.8" />
                    </svg>
                  </button>

                  {activeMenuId === team.id && (
                    <div className="absolute right-0 top-9 z-20 w-44 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1 text-xs font-medium space-y-0.5">
                      <Link
                        href={`/teams/${team.id}`}
                        className="block px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        View Team
                      </Link>
                      <button
                        onClick={() => {
                          setManageTeam(team);
                          setActiveMenuId(null);
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        Assign Members
                      </button>
                      <Link
                        href={`/channels`}
                        className="block px-3 py-1.5 rounded-lg text-blue-600 hover:bg-blue-50 font-semibold transition-colors"
                      >
                        Team Channel
                      </Link>
                    </div>
                  )}
                </div>

                {/* Team Info (WITHOUT Profile Picture) */}
                <div className="flex flex-col items-center text-center mt-3">
                  
                  {/* Team Title */}
                  <Link
                    href={`/teams/${team.id}`}
                    className="text-slate-900 font-bold text-lg sm:text-xl tracking-tight hover:text-blue-600 transition-colors block"
                  >
                    {team.name}
                  </Link>

                  {/* Subtitle / Lead & Member Count */}
                  <p className="text-slate-400 text-xs font-mono mt-1.5 max-w-[260px] truncate">
                    Lead: {leadName} • {count} member{count !== 1 ? "s" : ""}
                  </p>

                  {/* Team Description */}
                  <p className="text-slate-600 text-xs line-clamp-2 mt-3 max-w-[280px] leading-relaxed">
                    {team.description || "Operational squad collaborating on workspace objectives."}
                  </p>

                  {/* Segmented Workload / Capacity Bar (Clock Icon + 4 Pill Bars + Percentage) */}
                  <div className="flex items-center justify-center gap-1.5 mt-5 mb-2">
                    <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" />
                    </svg>

                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3].map((barIndex) => (
                        <div
                          key={barIndex}
                          className={`h-1.5 w-7 rounded-full transition-colors ${
                            barIndex < filledBars ? "bg-blue-600" : "bg-slate-100"
                          }`}
                        />
                      ))}
                    </div>

                    <span className="text-[11px] font-mono font-bold text-slate-500 min-w-7 text-right">
                      {percent}%
                    </span>
                  </div>
                </div>

                {/* Card Footer: Role / Category Banner */}
                <div className="border-t border-slate-100 pt-3.5 mt-4 flex items-center justify-between text-xs">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono truncate">
                    {count} OPERATOR{count !== 1 ? "S" : ""} ASSIGNED
                  </span>
                  <button
                    onClick={() => setManageTeam(team)}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
                  >
                    Manage →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
          {filteredTeams.map((team) => {
            const { percent, filledBars } = getTeamCapacity(team);
            const count = team.memberCount || team.members?.length || 0;
            const leadName = team.leadEmployee?.name || team.lead || "Unassigned";

            return (
              <div
                key={team.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0">
                  <Link
                    href={`/teams/${team.id}`}
                    className="text-sm font-bold text-slate-900 hover:text-blue-600 transition-colors block"
                  >
                    {team.name}
                  </Link>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">
                    Lead: {leadName} • {count} member{count !== 1 ? "s" : ""}
                  </div>
                </div>

                <div className="flex items-center gap-6 self-end sm:self-auto">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" />
                    </svg>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3].map((b) => (
                        <div
                          key={b}
                          className={`h-1.5 w-5 rounded-full ${
                            b < filledBars ? "bg-blue-600" : "bg-slate-100"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-mono font-bold text-slate-500">{percent}%</span>
                  </div>

                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-600 rounded-md uppercase tracking-wider shrink-0">
                    {count} Members
                  </span>

                  <button
                    onClick={() => setManageTeam(team)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Manage →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <CreateTeamModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={loadTeams}
      />

      {manageTeam && (
        <AssignTeamMembersModal
          isOpen={Boolean(manageTeam)}
          onClose={() => setManageTeam(null)}
          team={manageTeam}
          onUpdated={loadTeams}
        />
      )}
    </div>
  );
}
