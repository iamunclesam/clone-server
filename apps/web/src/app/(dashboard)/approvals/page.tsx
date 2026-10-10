"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApprovalRequest } from "@/lib/api";

const RISK_STYLES: Record<string, string> = {
  LOW: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MEDIUM: "bg-blue-50 text-blue-700 border-blue-200",
  HIGH: "bg-amber-50 text-amber-800 border-amber-200",
  CRITICAL: "bg-rose-50 text-rose-800 border-rose-200",
};

export default function ApprovalsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Governance & Approval Center</h1>
          <p className="text-xs font-mono text-slate-500 mt-1">
            {approvals.length} action request{approvals.length !== 1 ? "s" : ""} pending review in {activeCompany?.name || "Your Workspace"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-12 text-center text-xs font-mono text-slate-400 shadow-xs">
          Loading approval requests...
        </div>
      ) : approvals.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-12 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="text-base font-bold text-slate-900">All Cleared</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            No pending action approvals require your sign-off at this time.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.map((approval) => (
            <div key={approval.id} className="bg-white border border-slate-200/90 rounded-xl overflow-hidden space-y-4 p-5 shadow-xs hover:border-slate-300 transition-all">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{approval.actionName}</h3>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${RISK_STYLES[approval.riskLevel] || "bg-amber-50 text-amber-800 border-amber-200"}`}>
                      {approval.riskLevel} RISK
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    Tool: <strong className="text-slate-800">{approval.toolName}</strong> • Employee: <strong className="text-slate-800">{approval.employee?.name || "AI Agent"}</strong>
                  </div>
                </div>

                <span className={`text-[10px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${approval.status === "PENDING" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                  ● {approval.status}
                </span>
              </div>

              {/* Risk reason */}
              {approval.riskReason && (
                <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 leading-relaxed flex items-start gap-2.5">
                  <svg className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <strong className="font-semibold text-amber-950">Risk Reason:</strong> {approval.riskReason}
                  </div>
                </div>
              )}

              {/* Proposed parameters */}
              {approval.proposedParams && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                    Proposed Parameters
                  </span>
                  <pre className="text-xs font-mono bg-slate-50 p-3.5 rounded-lg border border-slate-200/80 text-slate-800 overflow-x-auto leading-relaxed">
                    {approval.proposedParams}
                  </pre>
                </div>
              )}

              {/* Action Buttons */}
              {approval.status === "PENDING" && (
                <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleApprove(approval.id)}
                    disabled={actionLoadingId === approval.id}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-50 transition-colors shadow-xs"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{actionLoadingId === approval.id ? "Approving..." : "Approve Action"}</span>
                  </button>
                  <button
                    onClick={() => handleReject(approval.id)}
                    disabled={actionLoadingId === approval.id}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-50 transition-colors shadow-xs"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Reject Action</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
