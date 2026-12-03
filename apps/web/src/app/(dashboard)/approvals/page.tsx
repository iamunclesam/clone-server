"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApprovalRequest } from "@/lib/api";

const RISK_BADGES: Record<string, string> = {
  LOW: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
  MEDIUM: "bg-sky-50 text-sky-800 border-sky-200/80",
  HIGH: "bg-amber-50 text-amber-900 border-amber-200/80",
  CRITICAL: "bg-rose-50 text-rose-900 border-rose-200/80",
};

const TOOL_DIVISION: Record<string, { label: string; style: string }> = {
  "lloura.publish_marketing_asset": { label: "Marketing Studio", style: "bg-indigo-50 text-indigo-700" },
  "lloura.publish_content_item": { label: "Marketing Studio", style: "bg-indigo-50 text-indigo-700" },
  "lloura.send_outreach_campaign": { label: "Acquisition", style: "bg-sky-50 text-sky-700" },
  "lloura.place_voice_call": { label: "AI Voice Agent", style: "bg-sky-50 text-sky-700" },
  "lloura.issue_quotation": { label: "Sales & Quotes", style: "bg-emerald-50 text-emerald-700" },
  "lloura.send_reactivation": { label: "Sales Reactivation", style: "bg-emerald-50 text-emerald-700" },
};

function parseParams(raw?: string): Record<string, any> {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export default function ApprovalsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [filter, setFilter] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadApprovals = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getApprovals(companyId);
      setApprovals(res.approvals || []);
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load approvals" });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const handleApprove = async (app: ApprovalRequest) => {
    if (!companyId) return;
    setActionLoadingId(app.id);
    setBanner(null);
    try {
      if (String(app.toolName || "").startsWith("lloura.")) {
        await api.resolveLlouraApproval(companyId, app.id, "APPROVED");
      } else {
        await api.approveAction(companyId, app.id);
      }
      setBanner({ type: "ok", text: `Approved & executed "${app.actionName}".` });
      await loadApprovals();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Approval execution failed" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (app: ApprovalRequest) => {
    if (!companyId) return;
    const reason = window.prompt("Optional note for rejecting this action:") || "Rejected by business owner";
    setActionLoadingId(app.id);
    setBanner(null);
    try {
      if (String(app.toolName || "").startsWith("lloura.")) {
        await api.resolveLlouraApproval(companyId, app.id, "REJECTED", reason);
      } else {
        await api.rejectAction(companyId, app.id, reason);
      }
      setBanner({ type: "ok", text: `Rejected "${app.actionName}". No external action was taken.` });
      await loadApprovals();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Rejection failed" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredApprovals = useMemo(() => {
    return approvals.filter((app) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        app.actionName.toLowerCase().includes(q) ||
        app.toolName.toLowerCase().includes(q) ||
        (app.riskReason && app.riskReason.toLowerCase().includes(q));
      if (!matchesSearch) return false;
      if (filter === "ALL") return true;
      if (filter === "PENDING") return app.status === "PENDING";
      if (filter === "RESOLVED") return app.status !== "PENDING";
      return app.status === filter;
    });
  }, [approvals, filter, search]);

  const pendingCount = approvals.filter((a) => a.status === "PENDING").length;
  const highRiskCount = approvals.filter(
    (a) => a.status === "PENDING" && (a.riskLevel === "HIGH" || a.riskLevel === "CRITICAL")
  ).length;

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1200px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Human-in-the-Loop Approvals</h1>
            {pendingCount > 0 && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                {pendingCount} Pending
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Lloura researches, drafts, and prepares — you approve before publishing campaigns, sending outreach, placing calls, or issuing quotations and discounts.
          </p>
        </div>

        <button
          onClick={loadApprovals}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer transition-colors shadow-2xs self-start"
        >
          ↻ Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Awaiting Approval</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1">{pendingCount}</div>
        </div>
        <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">High Impact / Financial</div>
          <div className="text-2xl font-semibold text-amber-700 mt-1">{highRiskCount}</div>
        </div>
        <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-2xs col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Audited</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1">{approvals.length}</div>
        </div>
      </div>

      {/* Filters & Search */}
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
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                filter === tab.id ? "bg-white text-slate-900 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Search approvals..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-72 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
      </div>

      {/* Approvals List */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400 bg-white border border-slate-200/80 rounded-xl">
          Loading approval queue...
        </div>
      ) : filteredApprovals.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200/80 rounded-xl space-y-2 shadow-2xs">
          <div className="text-sm font-semibold text-slate-800">No approval requests in this view</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Sensitive AI actions from Marketing Studio, Customer Acquisition, and Sales Conversion automatically queue here for your review.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredApprovals.map((app) => {
            const params = parseParams(app.proposedParams);
            const divMeta = TOOL_DIVISION[app.toolName] || { label: "Platform Action", style: "bg-slate-100 text-slate-700" };
            const isPending = app.status === "PENDING";
            const busy = actionLoadingId === app.id;

            return (
              <div
                key={app.id}
                className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${divMeta.style}`}>
                        {divMeta.label}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                          RISK_BADGES[app.riskLevel] || RISK_BADGES.MEDIUM
                        }`}
                      >
                        {app.riskLevel} Risk
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                          app.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : app.status === "REJECTED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{app.actionName}</h3>
                    {app.riskReason && <p className="text-xs text-slate-600">{app.riskReason}</p>}
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        disabled={busy}
                        onClick={() => handleApprove(app)}
                        className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition-colors"
                      >
                        {busy ? "Executing..." : "Approve & Execute"}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleReject(app)}
                        className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50 text-slate-700 text-xs font-medium cursor-pointer transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                {/* Human-readable Payload Preview */}
                {Object.keys(params).length > 0 && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-700 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {Object.entries(params)
                      .filter(([k]) => !["assetId", "campaignId", "quoteId", "voiceCallId", "contentItemId"].includes(k))
                      .slice(0, 6)
                      .map(([k, v]) => (
                        <div key={k} className="truncate">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block">{k}</span>
                          <span className="font-medium text-slate-800">
                            {typeof v === "object" ? JSON.stringify(v).slice(0, 80) : String(v).slice(0, 100)}
                          </span>
                        </div>
                      ))}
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
