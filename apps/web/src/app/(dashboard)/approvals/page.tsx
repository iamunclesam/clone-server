"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ApprovalRequest } from "@/lib/api";

type CategoryTab = "PENDING" | "CONTENT" | "OUTREACH" | "RESPONSES" | "FOLLOWUPS" | "HISTORY";

function parseParams(raw?: string): Record<string, any> {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function getCategory(toolName: string): { key: CategoryTab; label: string } {
  if (toolName === "lloura.publish_marketing_asset" || toolName === "lloura.publish_content_item") {
    return { key: "CONTENT", label: "Content publishing" };
  }
  if (toolName === "lloura.send_outreach_campaign" || toolName === "lloura.place_voice_call") {
    return { key: "OUTREACH", label: "Outreach & calls" };
  }
  if (toolName === "lloura.send_customer_reply") {
    return { key: "RESPONSES", label: "Customer response" };
  }
  if (toolName === "lloura.send_reactivation" || toolName === "lloura.issue_quotation") {
    return { key: "FOLLOWUPS", label: "Follow-ups & quotes" };
  }
  return { key: "PENDING", label: "Action" };
}

function getEditableField(toolName: string, params: Record<string, any>): { field: string; label: string; value: string } | null {
  if (toolName === "lloura.publish_marketing_asset" || toolName === "lloura.publish_content_item") {
    return { field: "content", label: "Post / content copy", value: String(params.content || params.preview || "") };
  }
  if (toolName === "lloura.send_customer_reply") {
    return { field: "replyText", label: "Reply message", value: String(params.replyText || "") };
  }
  if (toolName === "lloura.place_voice_call") {
    return { field: "scriptPreview", label: "Call script", value: String(params.scriptPreview || "") };
  }
  if (toolName === "lloura.send_reactivation") {
    return { field: "body", label: "Follow-up message", value: String(params.body || "") };
  }
  return null;
}

export default function ApprovalsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<CategoryTab>("PENDING");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editField, setEditField] = useState<string>("");
  const [editValue, setEditValue] = useState<string>("");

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
      setNotice({ type: "err", text: err?.message || "Could not load approvals." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const startEditing = (app: ApprovalRequest) => {
    const params = parseParams(app.proposedParams);
    const editable = getEditableField(app.toolName, params);
    if (!editable) return;
    setEditingId(app.id);
    setEditField(editable.field);
    setEditValue(editable.value);
  };

  const handleSaveEdit = async (app: ApprovalRequest) => {
    if (!companyId || !editField) return;
    setBusyId(app.id);
    setNotice(null);
    try {
      await api.updateLlouraApprovalDraft(companyId, app.id, { [editField]: editValue });
      setEditingId(null);
      setNotice({ type: "ok", text: "Draft updated." });
      await loadApprovals();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not save edits." });
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (app: ApprovalRequest, withCurrentEdit = false) => {
    if (!companyId) return;
    setBusyId(app.id);
    setNotice(null);
    try {
      const editedParams = withCurrentEdit && editField ? { [editField]: editValue } : undefined;
      if (String(app.toolName || "").startsWith("lloura.")) {
        await api.resolveLlouraApproval(companyId, app.id, "APPROVED", undefined, editedParams);
      } else {
        await api.approveAction(companyId, app.id);
      }
      setEditingId(null);
      setNotice({ type: "ok", text: `Approved: ${app.actionName}` });
      await loadApprovals();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not complete action." });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (app: ApprovalRequest) => {
    if (!companyId) return;
    setBusyId(app.id);
    setNotice(null);
    try {
      if (String(app.toolName || "").startsWith("lloura.")) {
        await api.resolveLlouraApproval(companyId, app.id, "REJECTED", "Declined by owner");
      } else {
        await api.rejectAction(companyId, app.id, "Declined by owner");
      }
      setEditingId(null);
      setNotice({ type: "ok", text: `Declined: ${app.actionName}` });
      await loadApprovals();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not decline action." });
    } finally {
      setBusyId(null);
    }
  };

  const pendingApprovals = useMemo(() => approvals.filter((a) => a.status === "PENDING"), [approvals]);

  const filtered = useMemo(() => {
    if (tab === "HISTORY") return approvals.filter((a) => a.status !== "PENDING");
    if (tab === "PENDING") return pendingApprovals;
    return pendingApprovals.filter((a) => getCategory(a.toolName).key === tab);
  }, [approvals, pendingApprovals, tab]);

  const counts = useMemo(
    () => ({
      PENDING: pendingApprovals.length,
      CONTENT: pendingApprovals.filter((a) => getCategory(a.toolName).key === "CONTENT").length,
      OUTREACH: pendingApprovals.filter((a) => getCategory(a.toolName).key === "OUTREACH").length,
      RESPONSES: pendingApprovals.filter((a) => getCategory(a.toolName).key === "RESPONSES").length,
      FOLLOWUPS: pendingApprovals.filter((a) => getCategory(a.toolName).key === "FOLLOWUPS").length,
      HISTORY: approvals.filter((a) => a.status !== "PENDING").length,
    }),
    [approvals, pendingApprovals]
  );

  return (
    <div className="p-6 sm:p-10 max-w-[1040px] mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Approvals</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Review, edit, or approve content, outreach, customer replies, and follow-ups before they go out.
          </p>
        </div>
        <button
          onClick={loadApprovals}
          className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer self-start"
        >
          Refresh
        </button>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Clean Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: "PENDING", label: "All pending" },
            { id: "CONTENT", label: "Content publishing" },
            { id: "OUTREACH", label: "Outreach" },
            { id: "RESPONSES", label: "Customer responses" },
            { id: "FOLLOWUPS", label: "Follow-ups & quotes" },
            { id: "HISTORY", label: "Completed" },
          ] as Array<{ id: CategoryTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-neutral-900 text-white"
                : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            }`}
          >
            {t.label}
            {counts[t.id] > 0 && (
              <span className={`ml-1.5 text-[11px] ${tab === t.id ? "text-neutral-300" : "text-neutral-400"}`}>
                {counts[t.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Approvals Feed */}
      {loading ? (
        <div className="p-12 text-center text-xs text-neutral-400 bg-white border border-neutral-200/80 rounded-2xl">
          Loading approvals…
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center bg-white border border-neutral-200/80 rounded-2xl space-y-1.5">
          <div className="text-sm font-medium text-neutral-900">All caught up</div>
          <p className="text-xs text-neutral-500">
            There are no items waiting in this category right now.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => {
            const params = parseParams(app.proposedParams);
            const cat = getCategory(app.toolName);
            const editable = getEditableField(app.toolName, params);
            const isEditing = editingId === app.id;
            const isPending = app.status === "PENDING";
            const busy = busyId === app.id;

            return (
              <div key={app.id} className="bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {cat.label}
                      </span>
                      {!isPending && (
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                            app.status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {app.status === "APPROVED" ? "Approved" : "Declined"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-neutral-900">{app.actionName}</h3>
                    {app.riskReason && <p className="text-xs text-neutral-500">{app.riskReason}</p>}
                  </div>

                  {isPending && !isEditing && (
                    <div className="flex items-center gap-2 shrink-0">
                      {editable && (
                        <button
                          onClick={() => startEditing(app)}
                          className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => handleApprove(app)}
                        className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                      >
                        {busy ? "Working…" : "Approve"}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleReject(app)}
                        className="px-3.5 py-2 rounded-xl text-neutral-500 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-medium cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                {/* Plain-English Preview or Inline Editor */}
                {isEditing && editable ? (
                  <div className="space-y-3 pt-1">
                    <label className="block text-xs font-medium text-neutral-700">{editable.label}</label>
                    <textarea
                      rows={5}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 bg-white focus:border-neutral-900 focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-2 rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveEdit(app)}
                        className="px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                      >
                        Save draft
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApprove(app, true)}
                        className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                      >
                        {busy ? "Working…" : "Save & approve"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-neutral-50 border border-neutral-200/70 p-4 space-y-2 text-xs text-neutral-700">
                    {params.customerMessage && (
                      <div className="pb-2 border-b border-neutral-200/70">
                        <span className="font-medium text-neutral-500 block mb-0.5">Customer wrote:</span>
                        <p className="text-neutral-700">{params.customerMessage}</p>
                      </div>
                    )}
                    {params.subject && (
                      <div>
                        <span className="font-medium text-neutral-500">Subject: </span>
                        <span className="font-medium text-neutral-900">{params.subject}</span>
                      </div>
                    )}
                    {(params.content || params.replyText || params.scriptPreview || params.body || params.preview) && (
                      <p className="whitespace-pre-wrap leading-relaxed text-neutral-800">
                        {params.content || params.replyText || params.scriptPreview || params.body || params.preview}
                      </p>
                    )}
                    {params.quoteNumber && (
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span>
                          Quotation <span className="font-semibold">{params.quoteNumber}</span> for{" "}
                          <span className="font-semibold">{params.clientName}</span>
                          {params.discountPercent > 0 ? ` (${params.discountPercent}% discount)` : ""}
                        </span>
                        <span className="font-semibold text-neutral-900">
                          {params.currency || "USD"} {Number(params.totalAmount || 0).toLocaleString()}
                        </span>
                      </div>
                    )}
                    {params.recipientCount && (
                      <div>
                        Prepared outreach for <span className="font-semibold">{params.recipientCount}</span> recipient(s).
                      </div>
                    )}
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
