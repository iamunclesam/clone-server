"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

const STAGE_LABELS: Record<string, { label: string; color: string }> = {
  NEW_LEAD: { label: "New Lead", color: "bg-slate-400" },
  QUALIFIED: { label: "Qualified", color: "bg-blue-500" },
  PROPOSAL_SENT: { label: "Proposal Sent", color: "bg-indigo-500" },
  NEGOTIATION: { label: "Negotiation", color: "bg-amber-500" },
  WON: { label: "Deals Won", color: "bg-emerald-500" },
  LOST: { label: "Lost", color: "bg-rose-400" },
};

const DIVISION_STYLE: Record<string, string> = {
  APPROVALS: "bg-amber-50 text-amber-800 border-amber-200",
  MARKETING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ACQUISITION: "bg-sky-50 text-sky-700 border-sky-200",
  SALES: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
}

export default function UnifiedDashboardPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // Business Brain drawer
  const [showBrainModal, setShowBrainModal] = useState(false);
  const [savingBrain, setSavingBrain] = useState(false);
  const [brainForm, setBrainForm] = useState({
    websiteUrl: "",
    productDescription: "",
    brandVoice: "",
    targetMarket: "",
    pricingNotes: "",
    bookingUrl: "",
    salesProcess: "",
  });

  const loadDashboard = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getLlouraDashboard(companyId);
      setData(res);
      if (res?.business) {
        setBrainForm({
          websiteUrl: res.business.websiteUrl || "",
          productDescription: res.business.productDescription || "",
          brandVoice: res.business.brandVoice || "",
          targetMarket: res.business.targetMarket || "",
          pricingNotes: res.business.pricingNotes || "",
          bookingUrl: res.business.bookingUrl || "",
          salesProcess: res.business.salesProcess || "",
        });
      }
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load Lloura dashboard" });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleResolveApproval = async (approvalId: string, decision: "APPROVED" | "REJECTED") => {
    if (!companyId) return;
    setResolvingId(approvalId);
    setBanner(null);
    try {
      await api.resolveLlouraApproval(companyId, approvalId, decision);
      setBanner({
        type: "ok",
        text: decision === "APPROVED" ? "Approved and executed successfully." : "Action rejected and logged.",
      });
      await loadDashboard();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not process approval" });
    } finally {
      setResolvingId(null);
    }
  };

  const handleSaveBrain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;
    setSavingBrain(true);
    setBanner(null);
    try {
      await api.updateLlouraBrain(companyId, brainForm);
      setShowBrainModal(false);
      setBanner({ type: "ok", text: "Business Brain updated. Marketing, Acquisition, and Sales AI will use this context immediately." });
      await loadDashboard();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to save Business Brain" });
    } finally {
      setSavingBrain(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 lg:p-8 max-w-[1360px] mx-auto space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-slate-200/70 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-100 rounded-xl border border-slate-200/70" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 bg-slate-100 rounded-xl border border-slate-200/70" />
          <div className="h-72 bg-slate-100 rounded-xl border border-slate-200/70" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const business = data?.business || {};
  const pipelineSummary: Array<{ stage: string; count: number; value: number }> = data?.pipelineSummary || [];
  const maxStageValue = Math.max(1, ...pipelineSummary.map((s) => s.value || 0));
  const pendingApprovals: any[] = data?.pendingApprovals || [];
  const recommendedActions: any[] = data?.recommendedActions || [];
  const recentConversations: any[] = data?.recentConversations || [];
  const connectedProviders: string[] = data?.connectedProviders || [];

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1360px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {business.name || activeCompany?.name || "Lloura"} Command Center
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Human-in-the-Loop Active
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Unified AI Marketing Studio, Customer Acquisition, and Sales Conversion for your business.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowBrainModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
          >
            <span>Business Brain</span>
          </button>
          <Link
            href="/marketing-studio"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors shadow-2xs"
          >
            + Create Content
          </Link>
          <Link
            href="/acquisition"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors shadow-2xs"
          >
            + Find Leads
          </Link>
        </div>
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
          <button onClick={() => setBanner(null)} className="text-current opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Revenue Generated</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {kpis.dealsWon || 0} won
            </span>
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
            {fmtMoney(kpis.revenueGenerated || 0)}
          </div>
          <Link href="/analytics" className="text-xs text-slate-500 hover:text-slate-900 mt-2 inline-block">
            View revenue report →
          </Link>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Sales Pipeline</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              {kpis.openDeals || 0} open
            </span>
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
            {fmtMoney(kpis.pipelineValue || 0)}
          </div>
          <Link href="/sales" className="text-xs text-slate-500 hover:text-slate-900 mt-2 inline-block">
            Manage deals & quotes →
          </Link>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Leads & Outreach</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
              {kpis.outreachSent || 0} sent
            </span>
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
            {kpis.leadsGenerated || 0}
          </div>
          <div className="text-xs text-slate-500 mt-2">
            {kpis.hotReplies || 0} hot replies · {kpis.voiceCallsCount || 0} AI voice calls
          </div>
        </div>

        <div
          className={`rounded-xl p-5 shadow-2xs border ${
            (kpis.pendingApprovals || 0) > 0
              ? "bg-amber-50/70 border-amber-200"
              : "bg-white border-slate-200/80"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Pending Approvals</span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                (kpis.pendingApprovals || 0) > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {(kpis.pendingApprovals || 0) > 0 ? "Action needed" : "All clear"}
            </span>
          </div>
          <div className="text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
            {kpis.pendingApprovals || 0}
          </div>
          <Link href="/approvals" className="text-xs text-slate-700 hover:text-slate-950 font-medium mt-2 inline-block">
            Review approval queue →
          </Link>
        </div>
      </div>

      {/* Secondary Operations Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="/marketing-studio" className="bg-white border border-slate-200/80 rounded-xl px-4 py-3.5 hover:border-slate-300 transition-colors">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Marketing Assets</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{kpis.marketingAssetsCount || 0}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {kpis.publishedPosts || 0} published · {kpis.scheduledPosts || 0} scheduled
          </div>
        </Link>
        <Link href="/sales" className="bg-white border border-slate-200/80 rounded-xl px-4 py-3.5 hover:border-slate-300 transition-colors">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Customer Inbox</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{kpis.openConversations || 0}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">WhatsApp, Email & Web threads</div>
        </Link>
        <Link href="/automations" className="bg-white border border-slate-200/80 rounded-xl px-4 py-3.5 hover:border-slate-300 transition-colors">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Active Automations</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{data?.automationsCount || 0}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Authorised workflow rules</div>
        </Link>
        <Link href="/integrations" className="bg-white border border-slate-200/80 rounded-xl px-4 py-3.5 hover:border-slate-300 transition-colors">
          <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Connected Channels</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">{connectedProviders.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            {connectedProviders.length > 0 ? connectedProviders.join(", ") : "Connect Gmail, X, LinkedIn"}
          </div>
        </Link>
      </div>

      {/* Main Two-Column Grid: Recommended Next Actions + Pending Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recommended Next Actions */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recommended Next Actions</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lloura Intelligence coordinates Marketing, Acquisition, and Sales based on live business state.
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-400">{recommendedActions.length} prioritized</span>
          </div>

          {recommendedActions.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500">
              All core divisions are humming smoothly. Explore Analytics or launch a new campaign to grow faster.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recommendedActions.map((rec: any) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                          DIVISION_STYLE[rec.division] || "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        {rec.division}
                      </span>
                      <h3 className="text-sm font-medium text-slate-900">{rec.title}</h3>
                    </div>
                    <p className="text-xs text-slate-500">{rec.reason}</p>
                  </div>
                  <Link
                    href={rec.href}
                    className="shrink-0 inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors"
                  >
                    {rec.ctaLabel}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Inline Pending Approvals */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pending Owner Approvals</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                AI prepares; you approve before external sends, calls, or quotes go out.
              </p>
            </div>
            <Link href="/approvals" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              View all
            </Link>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-50/50 border border-emerald-200/70 text-center space-y-1.5">
              <div className="text-xs font-semibold text-emerald-800">No pending approvals</div>
              <p className="text-[11px] text-emerald-700/80">
                When Lloura drafts an outbound campaign, cold call, or customer quote, it appears here for one-click approval.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {pendingApprovals.slice(0, 5).map((app: any) => (
                <div key={app.id} className="p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/30 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{app.actionName}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{app.riskReason}</div>
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      {app.riskLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={resolvingId === app.id}
                      onClick={() => handleResolveApproval(app.id, "APPROVED")}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition-colors"
                    >
                      {resolvingId === app.id ? "Executing..." : "Approve & Execute"}
                    </button>
                    <button
                      disabled={resolvingId === app.id}
                      onClick={() => handleResolveApproval(app.id, "REJECTED")}
                      className="py-1.5 px-3 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-50 text-slate-600 text-xs font-medium cursor-pointer transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Sales Pipeline Breakdown + Recent Customer Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sales Pipeline Snapshot */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Sales Pipeline</h2>
              <p className="text-xs text-slate-500 mt-0.5">Live deal progression and revenue value by stage.</p>
            </div>
            <Link href="/sales" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              Open Pipeline →
            </Link>
          </div>
          <div className="space-y-3">
            {pipelineSummary.map((row) => {
              const meta = STAGE_LABELS[row.stage] || { label: row.stage, color: "bg-slate-400" };
              const pct = Math.min(100, Math.round(((row.value || 0) / maxStageValue) * 100));
              return (
                <div key={row.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {meta.label} <span className="text-slate-400 font-normal">({row.count})</span>
                    </span>
                    <span className="font-semibold text-slate-900">{fmtMoney(row.value)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${meta.color}`} style={{ width: `${row.value > 0 ? Math.max(6, pct) : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Customer Conversations */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Unified Customer Conversations</h2>
              <p className="text-xs text-slate-500 mt-0.5">Latest WhatsApp, Email, and Website buyer threads.</p>
            </div>
            <Link href="/sales" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              Open Inbox →
            </Link>
          </div>

          {recentConversations.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200/70 text-center space-y-2">
              <div className="text-xs font-medium text-slate-700">No conversations yet</div>
              <p className="text-[11px] text-slate-500">
                Sync your Gmail inbox or log your first WhatsApp / Website inquiry inside the Sales Hub.
              </p>
              <Link
                href="/sales"
                className="inline-block mt-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                Go to Unified Inbox
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentConversations.map((c: any) => (
                <Link
                  key={c.id}
                  href="/sales"
                  className="py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">{c.contactName}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {c.channel}
                      </span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        {c.segment}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-1">
                      {c.lastMessagePreview || c.aiIntentSummary || "Conversation open"}
                    </p>
                  </div>
                  {c.status === "AI_DRAFT_READY" && (
                    <span className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      AI Reply Ready
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Business Brain Modal */}
      {showBrainModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveBrain}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Lloura Business Brain</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Central intelligence shared across Marketing Studio, Acquisition, and Sales Conversion.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBrainModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Website URL</label>
                <input
                  value={brainForm.websiteUrl}
                  onChange={(e) => setBrainForm({ ...brainForm, websiteUrl: e.target.value })}
                  placeholder="https://yourbusiness.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Meeting Booking Link</label>
                <input
                  value={brainForm.bookingUrl}
                  onChange={(e) => setBrainForm({ ...brainForm, bookingUrl: e.target.value })}
                  placeholder="https://cal.com/your-team/demo"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Products & Services Overview</label>
              <textarea
                rows={3}
                value={brainForm.productDescription}
                onChange={(e) => setBrainForm({ ...brainForm, productDescription: e.target.value })}
                placeholder="Describe what you sell, key outcomes, and why customers choose you..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Brand Voice & Tone</label>
                <input
                  value={brainForm.brandVoice}
                  onChange={(e) => setBrainForm({ ...brainForm, brandVoice: e.target.value })}
                  placeholder="Direct, helpful, authoritative, friendly..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ideal Target Market / ICP</label>
                <input
                  value={brainForm.targetMarket}
                  onChange={(e) => setBrainForm({ ...brainForm, targetMarket: e.target.value })}
                  placeholder="e.g. Dental clinics, B2B SaaS founders, HVAC owners..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pricing & Packaging Notes (for AI Proposals & Inbox)</label>
              <textarea
                rows={2}
                value={brainForm.pricingNotes}
                onChange={(e) => setBrainForm({ ...brainForm, pricingNotes: e.target.value })}
                placeholder="e.g. Starter $499/mo, Growth $1,250/mo, Custom setup $2,000..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sales Process & Qualification Rules</label>
              <textarea
                rows={2}
                value={brainForm.salesProcess}
                onChange={(e) => setBrainForm({ ...brainForm, salesProcess: e.target.value })}
                placeholder="e.g. Qualify budget & timeline -> Book 15-min call -> Send itemized quote -> Close"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBrainModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBrain}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {savingBrain ? "Saving..." : "Save Business Brain"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
