"use client";

import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, AIEmployee, Team } from "@/lib/api";
import { CustomCloneModal } from "@/components/CustomCloneModal";

// Helper for generating deterministic consistent capacity % for demo realism
function getEmployeeCapacity(emp: AIEmployee): { percent: number; filledBars: number } {
  if (emp.status === "WORKING") return { percent: 100, filledBars: 4 };
  if (emp.status === "PAUSED") return { percent: 0, filledBars: 0 };
  
  let hash = 0;
  for (let i = 0; i < emp.name.length; i++) {
    hash = (hash << 5) - hash + emp.name.charCodeAt(i);
    hash |= 0;
  }
  const capacities = [82, 66, 100, 75, 88, 92, 60];
  const percent = capacities[Math.abs(hash) % capacities.length];
  const filledBars = Math.round((percent / 100) * 4);
  return { percent, filledBars };
}

function getAvatarGradient(name: string): string {
  const gradients = [
    "from-slate-100 to-slate-200 text-slate-700",
    "from-blue-50 to-indigo-100 text-blue-700",
    "from-emerald-50 to-teal-100 text-emerald-800",
    "from-amber-50 to-orange-100 text-amber-800",
    "from-purple-50 to-violet-100 text-purple-800",
  ];
  let code = 0;
  for (let i = 0; i < name.length; i++) code += name.charCodeAt(i);
  return gradients[code % gradients.length];
}

function initials(name: string) {
  return (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function EmployeesPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [employees, setEmployees] = useState<AIEmployee[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs: "all" vs "organization"
  const [activeTab, setActiveTab] = useState<"all" | "organization">("all");

  // Filters
  const [search, setSearch] = useState("");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("ALL");
  const [selectedPositionFilter, setSelectedPositionFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"ALL" | "CAPACITY" | "NAME" | "STATUS">("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Dropdown states
  const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);
  const [positionDropdownOpen, setPositionDropdownOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Modals & Actions
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside() {
      setTeamDropdownOpen(false);
      setPositionDropdownOpen(false);
      setSortDropdownOpen(false);
      setActiveMenuId(null);
    }
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  const loadData = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [empsRes, teamsRes] = await Promise.all([
        api.getEmployees(companyId),
        api.getTeams(companyId),
      ]);
      setEmployees(empsRes.employees || []);
      setTeams(teamsRes.teams || []);
    } catch (err: any) {
      console.warn("Failed to load employees:", err);
      setError("Unable to sync employee workforce from server.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTogglePause = async (empId: string, currentStatus: string) => {
    if (!companyId || actionId) return;
    setActionId(empId);
    try {
      if (currentStatus === "PAUSED") {
        await api.resumeEmployee(companyId, empId);
      } else {
        await api.pauseEmployee(companyId, empId);
      }
      await loadData();
    } catch (err) {
      console.warn("Toggle pause failed:", err);
    } finally {
      setActionId(null);
      setActiveMenuId(null);
    }
  };

  // Unique roles for position dropdown
  const uniquePositions = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.role) set.add(e.role);
    });
    return Array.from(set);
  }, [employees]);

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees
      .filter((emp) => {
        if (search) {
          const q = search.toLowerCase();
          const matchName = emp.name.toLowerCase().includes(q);
          const matchRole = emp.role.toLowerCase().includes(q);
          const matchEmail = (emp.workEmail || "").toLowerCase().includes(q);
          const matchDept = (emp.department || "").toLowerCase().includes(q);
          if (!matchName && !matchRole && !matchEmail && !matchDept) return false;
        }

        if (selectedTeamFilter !== "ALL") {
          const empTeamId = emp.team?.id;
          const assignedTeam = teams.find((t) => t.id === selectedTeamFilter);
          const isMemberOfTeam = assignedTeam?.members?.some((m) => m.id === emp.id);
          const matchDept = emp.department === selectedTeamFilter;
          if (empTeamId !== selectedTeamFilter && !isMemberOfTeam && !matchDept) return false;
        }

        if (selectedPositionFilter !== "ALL") {
          if (emp.role !== selectedPositionFilter) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "NAME") return a.name.localeCompare(b.name);
        if (sortBy === "CAPACITY") {
          return getEmployeeCapacity(b).percent - getEmployeeCapacity(a).percent;
        }
        if (sortBy === "STATUS") return a.status.localeCompare(b.status);
        return 0;
      });
  }, [employees, teams, search, selectedTeamFilter, selectedPositionFilter, sortBy]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 font-sans antialiased text-slate-800">
      
      {/* ── Top Header (Exact People layout) ─────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            People
          </h1>
          
          {/* Navigation Tabs (All vs Organization) */}
          <div className="flex items-center gap-6 mt-3">
            <button
              onClick={() => setActiveTab("all")}
              className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer relative ${
                activeTab === "all"
                  ? "text-blue-600 font-bold"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <span>All</span>
              {activeTab === "all" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
              )}
            </button>

            <button
              onClick={() => setActiveTab("organization")}
              className={`pb-2.5 text-sm font-semibold transition-all cursor-pointer relative ${
                activeTab === "organization"
                  ? "text-blue-600 font-bold"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <span>Organization</span>
              {activeTab === "organization" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
              )}
            </button>
          </div>
        </div>

        {/* Search Bar & Actions */}
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-80">
            <input
              type="text"
              placeholder="Search by name, role, email..."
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
            onClick={() => setShowCustomModal(true)}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer hidden sm:flex items-center gap-1.5"
          >
            <span>Custom Prompt</span>
          </button>

          <Link
            href="/employees/new"
            id="create-employee-btn"
            className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            <span className="text-base leading-none">+</span>
            <span>Hire Employee</span>
          </Link>
        </div>
      </div>

      {/* ── Filter Bar (Matches Reference Image Feel) ───────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2.5">
          
          {/* Team / Department Filter Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => {
                setTeamDropdownOpen(!teamDropdownOpen);
                setPositionDropdownOpen(false);
                setSortDropdownOpen(false);
              }}
              className={`h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all shadow-2xs ${
                selectedTeamFilter !== "ALL"
                  ? "bg-blue-50/80 text-blue-700 border-blue-200"
                  : "bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50"
              }`}
            >
              <span>
                {selectedTeamFilter === "ALL"
                  ? "Design Team"
                  : teams.find((t) => t.id === selectedTeamFilter)?.name || selectedTeamFilter}
              </span>
              <svg className="w-3.5 h-3.5 text-blue-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
              </svg>
            </button>

            {teamDropdownOpen && (
              <div className="absolute left-0 top-11 z-30 w-52 bg-white border border-slate-200/90 rounded-xl shadow-lg p-1.5 space-y-0.5 text-xs font-medium">
                <button
                  onClick={() => {
                    setSelectedTeamFilter("ALL");
                    setTeamDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    selectedTeamFilter === "ALL"
                      ? "bg-blue-50 text-blue-700 font-semibold"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  All Teams & Depts
                </button>
                {teams.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setSelectedTeamFilter(t.id);
                      setTeamDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition-colors truncate ${
                      selectedTeamFilter === t.id
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Position / Role Filter Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => {
                setPositionDropdownOpen(!positionDropdownOpen);
                setTeamDropdownOpen(false);
                setSortDropdownOpen(false);
              }}
              className={`h-9 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all shadow-2xs ${
                selectedPositionFilter !== "ALL"
                  ? "bg-blue-50/80 text-blue-700 border-blue-200"
                  : "bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50"
              }`}
            >
              <span>
                {selectedPositionFilter === "ALL" ? "Position" : selectedPositionFilter}
              </span>
              <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
              </svg>
            </button>

            {positionDropdownOpen && (
              <div className="absolute left-0 top-11 z-30 w-60 max-h-60 overflow-y-auto bg-white border border-slate-200/90 rounded-xl shadow-lg p-1.5 space-y-0.5 text-xs font-medium">
                <button
                  onClick={() => {
                    setSelectedPositionFilter("ALL");
                    setPositionDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    selectedPositionFilter === "ALL"
                      ? "bg-blue-50 text-blue-700 font-semibold"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  All Positions
                </button>
                {uniquePositions.map((pos) => (
                  <button
                    key={pos}
                    onClick={() => {
                      setSelectedPositionFilter(pos);
                      setPositionDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition-colors truncate ${
                      selectedPositionFilter === pos
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* More / Reset Filter Button */}
          <button
            onClick={() => {
              setSelectedTeamFilter("ALL");
              setSelectedPositionFilter("ALL");
              setSortBy("ALL");
              setSearch("");
            }}
            title="Reset filters"
            className="h-9 px-3 rounded-xl border border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            <span>More</span>
            <svg className="w-3.5 h-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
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
                setTeamDropdownOpen(false);
                setPositionDropdownOpen(false);
              }}
              className="text-xs font-semibold text-slate-800 hover:text-blue-600 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>{sortBy === "ALL" ? "All" : sortBy === "CAPACITY" ? "Capacity" : sortBy === "NAME" ? "Name" : "Status"}</span>
              <svg className="w-3 h-3 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {sortDropdownOpen && (
              <div className="absolute right-0 top-7 z-30 w-44 bg-white border border-slate-200/90 rounded-xl shadow-lg p-1.5 space-y-0.5 text-xs font-medium">
                {(["ALL", "CAPACITY", "NAME", "STATUS"] as const).map((s) => (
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
                    {s === "ALL" ? "All" : s === "CAPACITY" ? "Capacity" : s === "NAME" ? "Name" : "Status"}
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
          <button onClick={loadData} className="font-bold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ── Employee Cards Grid (Exact Feel of Reference Image) ─────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-72 bg-white border border-slate-200/80 rounded-3xl animate-pulse shadow-xs"
            />
          ))}
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="p-16 text-center bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto text-base font-bold font-mono">
            ?
          </div>
          <div className="text-sm font-bold text-slate-800">No people found</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            No employees match your current search and filter settings. Try adjusting the department or position filters.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {filteredEmployees.map((emp) => {
            const { percent, filledBars } = getEmployeeCapacity(emp);
            const email = emp.workEmail || `${emp.name.toLowerCase().replace(/[^a-z0-9]/g, ".")}@gmail.com`;
            const isWorking = emp.status === "WORKING";
            const isActive = emp.status === "ACTIVE";
            const isPaused = emp.status === "PAUSED";

            return (
              <div
                key={emp.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-6 pt-5 transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between relative group"
              >
                {/* Top-Right Three-Dot Menu */}
                <div className="absolute top-5 right-5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => setActiveMenuId(activeMenuId === emp.id ? null : emp.id)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Options"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="5" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="12" cy="19" r="1.8" />
                    </svg>
                  </button>

                  {activeMenuId === emp.id && (
                    <div className="absolute right-0 top-9 z-20 w-44 bg-white border border-slate-200/90 rounded-xl shadow-xl p-1 text-xs font-medium space-y-0.5">
                      <Link
                        href={`/employees/${emp.id}`}
                        className="block px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        View Profile
                      </Link>
                      <button
                        onClick={() => handleTogglePause(emp.id, emp.status)}
                        disabled={actionId === emp.id}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        {isPaused ? "Resume Employee" : "Pause Employee"}
                      </button>
                      <Link
                        href={`/channels`}
                        className="block px-3 py-1.5 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        Direct Channel
                      </Link>
                      <Link
                        href={`/tasks/new?employeeId=${emp.id}`}
                        className="block px-3 py-1.5 rounded-lg text-blue-600 hover:bg-blue-50 font-semibold transition-colors"
                      >
                        Assign Task
                      </Link>
                    </div>
                  )}
                </div>

                {/* Center Content: Circular Portrait with Halo & Perimeter Status Dot */}
                <div className="flex flex-col items-center text-center mt-2">
                  
                  {/* Avatar Container */}
                  <div className="relative">
                    <div className="p-1.5 rounded-full border border-blue-500/25 transition-transform duration-300 group-hover:scale-105">
                      <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center">
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className={`w-full h-full bg-gradient-to-tr ${getAvatarGradient(emp.name)} flex items-center justify-center font-bold text-lg sm:text-xl font-mono tracking-tight`}>
                            {initials(emp.name)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status Dot at ~1:30 position */}
                    <span
                      className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs ${
                        isWorking
                          ? "bg-blue-500 ring-2 ring-blue-200 animate-pulse"
                          : isActive
                          ? "bg-emerald-500 ring-2 ring-emerald-100"
                          : "bg-slate-300"
                      }`}
                      title={`Status: ${emp.status}`}
                    />
                  </div>

                  {/* Name */}
                  <Link
                    href={`/employees/${emp.id}`}
                    className="text-slate-900 font-bold text-base sm:text-[17px] tracking-tight mt-4 hover:text-blue-600 transition-colors block"
                  >
                    {emp.name}
                  </Link>

                  {/* Email / Handle */}
                  <p className="text-slate-400 text-xs font-mono mt-1 max-w-[220px] truncate">
                    {email}
                  </p>

                  {/* Workload / Capacity: Clock Icon + 4 Segmented Pill Bars + Percentage */}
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
                            barIndex < filledBars
                              ? isWorking
                                ? "bg-blue-600"
                                : "bg-blue-700"
                              : "bg-slate-100"
                          }`}
                        />
                      ))}
                    </div>

                    <span className="text-[11px] font-mono font-bold text-slate-500 min-w-7 text-right">
                      {percent}%
                    </span>
                  </div>
                </div>

                {/* Card Footer: Role Banner */}
                <div className="border-t border-slate-100 pt-3.5 mt-3 text-center">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono block truncate">
                    {emp.role || "CREATIVE DIRECTOR"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden divide-y divide-slate-100">
          {filteredEmployees.map((emp) => {
            const { percent, filledBars } = getEmployeeCapacity(emp);
            const email = emp.workEmail || `${emp.name.toLowerCase().replace(/[^a-z0-9]/g, ".")}@gmail.com`;

            return (
              <div
                key={emp.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center border border-slate-200">
                      {emp.avatarUrl ? (
                        <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className={`w-full h-full bg-gradient-to-tr ${getAvatarGradient(emp.name)} flex items-center justify-center font-bold text-xs font-mono`}>
                          {initials(emp.name)}
                        </div>
                      )}
                    </div>
                    <span
                      className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                        emp.status === "WORKING"
                          ? "bg-blue-500"
                          : emp.status === "ACTIVE"
                          ? "bg-emerald-500"
                          : "bg-slate-300"
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <Link
                      href={`/employees/${emp.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-blue-600 transition-colors truncate block"
                    >
                      {emp.name}
                    </Link>
                    <div className="text-xs text-slate-400 font-mono truncate">{email}</div>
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
                    {emp.role}
                  </span>

                  <Link
                    href={`/employees/${emp.id}`}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800"
                  >
                    Profile →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Prompt Modal */}
      <CustomCloneModal
        isOpen={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        emailDomain={activeCompany?.emailDomain || "company.com"}
        companyId={companyId}
        onCreated={loadData}
      />
    </div>
  );
}
