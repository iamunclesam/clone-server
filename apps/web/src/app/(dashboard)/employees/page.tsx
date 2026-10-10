"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, AIEmployee } from "@/lib/api";
import { CustomCloneModal } from "@/components/CustomCloneModal";

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  WORKING: "bg-blue-50 text-blue-700 border-blue-200",
  IDLE: "bg-purple-50 text-purple-700 border-purple-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  WAITING_FOR_APPROVAL: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function EmployeesPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [employees, setEmployees] = useState<AIEmployee[]>([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [showCustomModal, setShowCustomModal] = useState(false);

  async function load() {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getEmployees(companyId);
      setEmployees(res.employees || []);
    } catch (err) {
      console.warn("Employees API error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [companyId]);

  const filteredEmployees = employees.filter((emp) => {
    if (filter === "All") return true;
    if (filter === "Active") return emp.status === "ACTIVE" || emp.status === "WORKING";
    if (filter === "Paused") return emp.status === "PAUSED";
    return emp.status === filter.toUpperCase();
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">AI Employees & Clones</h1>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            {employees.length} digital team members operating with PIA&T framework, work email identities & Solana wallets in {activeCompany?.name || "Your Workspace"}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowCustomModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span>Create via Prompt</span>
          </button>
          <Link
            href="/employees/new"
            id="create-employee-btn"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            <span>+ Deploy Employee</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {["All", "Active", "Working", "Paused"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer border shadow-xs ${
              filter === f
                ? "bg-slate-900 text-white border-slate-900 font-semibold"
                : "bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:border-slate-300"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Employee Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full p-12 text-center text-xs font-mono text-slate-400 bg-white border border-slate-200/90 rounded-xl shadow-xs">
            Loading AI Employees...
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="col-span-full p-12 text-center text-xs font-mono text-slate-400 bg-white border border-slate-200/90 rounded-xl shadow-xs space-y-3">
            <p>No AI employees found for status "{filter}".</p>
            <Link
              href="/employees/new"
              className="inline-block px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-xs"
            >
              Hire AI Employee
            </Link>
          </div>
        ) : (
          filteredEmployees.map((emp) => (
            <Link
              key={emp.id}
              href={`/employees/${emp.id}`}
              className="block bg-white border border-slate-200/90 rounded-xl p-5 hover:border-slate-300 transition-all shadow-xs hover:shadow-sm space-y-4"
            >
              {/* Card header */}
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center font-mono font-bold text-sm shrink-0 shadow-xs">
                  {emp.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{emp.name}</div>
                  <div className="text-xs font-mono text-slate-500 truncate">{emp.role}</div>
                  {emp.workEmail && (
                    <div className="text-[11px] font-mono text-blue-600 font-medium truncate mt-0.5 flex items-center gap-1.5">
                      <svg className="w-3 h-3 text-blue-500 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <span>{emp.workEmail}</span>
                    </div>
                  )}
                </div>
                <span className={`shrink-0 text-[10px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${STATUS_STYLES[emp.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                  ● {emp.status}
                </span>
              </div>

              {/* PIA&T Badge */}
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-slate-900 text-white font-mono text-[9px] font-bold rounded-md">
                  PIA&T ENFORCED
                </span>
                {emp.department && (
                  <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 font-mono text-[9px] text-slate-700 rounded-md">
                    {emp.department} Dept
                  </span>
                )}
              </div>

              {/* Description / Instructions */}
              <div>
                <div className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                  CORE SCOPE & RESPONSIBILITIES
                </div>
                <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-mono">
                  {emp.responsibilities?.length
                    ? emp.responsibilities.slice(0, 2).join(" • ")
                    : emp.shortDescription || emp.systemInstructions || "Autonomous task agent"}
                </div>
              </div>

              {/* Solana Wallet Info */}
              {emp.solanaWallet && (
                <div className="p-2.5 rounded-lg bg-violet-50/70 border border-violet-200/70 font-mono text-[10px] flex items-center justify-between">
                  <span className="text-violet-800 font-semibold">Solana Wallet:</span>
                  <span className="text-violet-950 font-bold">
                    {emp.solanaWallet.solBalance !== undefined ? emp.solanaWallet.solBalance : 10.0} SOL
                  </span>
                </div>
              )}

              {/* Connected tools */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {((emp.connectedTools && emp.connectedTools.length > 0) ? emp.connectedTools : []).map((tool) => (
                  <span
                    key={tool}
                    className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-600"
                  >
                    {tool}
                  </span>
                ))}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-mono text-slate-400">
                <span>Spend: ${emp.currentSpend || 0} / ${emp.maxMonthlySpend || 500}</span>
                <span className="text-blue-600 font-semibold">View PIA&T Profile →</span>
              </div>
            </Link>
          ))
        )}

        {/* Hire new card */}
        <div
          onClick={() => setShowCustomModal(true)}
          className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl bg-white p-8 hover:border-slate-400 hover:bg-slate-50/50 transition-all text-center space-y-2.5 cursor-pointer min-h-[220px] shadow-xs"
        >
          <div className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <div className="text-xs font-semibold text-slate-800">Create Custom Teammate via Prompt</div>
          <div className="text-[11px] text-slate-400 font-sans">
            "Tell me what you want this teammate to do."
          </div>
        </div>
      </div>

      <CustomCloneModal
        isOpen={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        emailDomain={activeCompany?.emailDomain || "company.com"}
        companyId={companyId}
        onCreated={load}
      />
    </div>
  );
}
