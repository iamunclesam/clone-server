"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApprovalRequest } from "@/lib/api";

const RISK_BADGES: Record<string, string> = {
  LOW: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
  MEDIUM: "bg-blue-50 text-blue-800 border-blue-200/80",
  HIGH: "bg-amber-50 text-amber-900 border-amber-200/80",
  CRITICAL: "bg-rose-50 text-rose-900 border-rose-200/80",
};

export default function ApprovalsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [filter, setFilter] = useState("PENDING");
  const [search, setSearch] = useState("");

  const loadApprovals = async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getApprovals(companyId);
      setApprovals(res.approvals || []);
    } catch (err) {
      console.warn("Approvals API error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, [companyId]);

  const handleApprove = async (approvalId: string) => {
    if (!companyId) return;
    setActionLoadingId(approvalId);
    try {
      await api.approveAction(companyId, approvalId);
      await loadApprovals();
    } catch (err: any) {
      alert(`Approval failed: ${err?.message || "Error approving request"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (approvalId: string) => {
    if (!companyId) return;
    const reason = prompt("Enter rejection reason:");
    if (!reason) return;
    setActionLoadingId(approvalId);
    try {
      await api.rejectAction(companyId, approvalId, reason);
      await loadApprovals();
    } catch (err: any) {
      alert(`Rejection failed: ${err?.message || "Error rejecting request"}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredApprovals = useMemo(() => {
    return approvals.filter((app) => {
      const matchesSearch =
        !search ||
        app.actionName.toLowerCase().includes(search.toLowerCase()) ||
        app.toolName.toLowerCase().includes(search.toLowerCase()) ||
        (app.riskReason &&
          app.riskReason.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;
      if (filter === "ALL") return true;
      if (filter === "PENDING") return app.status === "PENDING";
      if (filter === "RESOLVED") return app.status !== "PENDING";
      return app.status === filter;
    });
  }, [approvals, filter, search]);

  const pendingCount = approvals.filter((a) => a.status === "PENDING").length;
  const highRiskCount = approvals.filter(
    (a) =>
      a.status === "PENDING" &&
      (a.riskLevel === "HIGH" || a.riskLevel === "CRITICAL")
  ).length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1200px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Approvals
            </h1>
            {pendingCount > 0 && (
              <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                {pendingCount} Pending
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Gated sensitive operations requiring explicit human founder authorization.
          </p>
        </div>

        <button
          onClick={loadApprovals}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer transition-colors shadow-2xs self-start sm:self-auto"
        >
          <span>↻ Refresh</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Pending Gates
          </div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {pendingCount}
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            High / Critical Risk
          </div>
          <div className="text-xl font-semibold text-amber-700 mt-1">
            {highRiskCount}
          </div>
        </div>
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-xl shadow-2xs col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Total Logged
          </div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {approvals.length}
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-lg border border-slate-200/60 w-fit">
          {[
            { id: "PENDING", label: "Pending Review" },
            { id: "RESOLVED", label: "History" },
            { id: "ALL", label: "All" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                filter === tab.id
                  ? "bg-white text-slate-900 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder="Search approvals..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none transition-colors shadow-2xs"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-xs font-mono text-slate-400 bg-white border border-slate-200/80 rounded-xl">
          Loading approval queue...
        </div>
      ) : filteredApprovals.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200/80 rounded-xl space-y-3 shadow-2xs">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-sm font-semibold">
            ✓
          </div>
          <div className="text-sm font-semibold text-slate-800">
            {filter === "PENDING"
              ? "All pending actions approved"
              : "No approvals found"}
          </div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            High-risk operations like deployments, financial payouts, or external emails will pause here for sign-off.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredApprovals.map((app) => {
            const isPending = app.status === "PENDING";
            const riskClass =
              RISK_BADGES[app.riskLevel || "HIGH"] || RISK_BADGES.HIGH;

            return (
              <div
                key={app.id}
                className="bg-white border border-slate-200/80 rounded-xl p-4.5 space-y-3.5 shadow-2xs transition-all hover:border-slate-300"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${riskClass}`}
                    >
                      {app.riskLevel || "HIGH"} RISK
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      Tool: {app.toolName}
                    </span>
                  </div>

                  <span className="text-[11px] font-mono text-slate-400">
                    {app.createdAt
                      ? new Date(app.createdAt).toLocaleString()
                      : "Recently"}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {app.actionName}
                  </div>
                  {app.riskReason && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {app.riskReason}
                    </p>
                  )}
                </div>

                {isPending && (
                  <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => handleApprove(app.id)}
                      disabled={actionLoadingId === app.id}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
                    >
                      {actionLoadingId === app.id
                        ? "Processing..."
                        : "Approve Action"}
                    </button>
                    <button
                      onClick={() => handleReject(app.id)}
                      disabled={actionLoadingId === app.id}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
