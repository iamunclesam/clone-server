"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomeDashboardPage() {
  const { user, activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // Business Profile modal
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    websiteUrl: "",
    productDescription: "",
    brandVoice: "",
    targetMarket: "",
    pricingNotes: "",
    bookingUrl: "",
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
        setProfileForm({
          websiteUrl: res.business.websiteUrl || "",
          productDescription: res.business.productDescription || "",
          brandVoice: res.business.brandVoice || "",
          targetMarket: res.business.targetMarket || "",
          pricingNotes: res.business.pricingNotes || "",
          bookingUrl: res.business.bookingUrl || "",
        });
      }
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not load your business overview." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickResolve = async (approvalId: string, decision: "APPROVED" | "REJECTED") => {
    if (!companyId) return;
    setResolvingId(approvalId);
    setNotice(null);
    try {
      await api.resolveLlouraApproval(companyId, approvalId, decision);
      setNotice({
        type: "ok",
        text: decision === "APPROVED" ? "Approved and completed." : "Declined — nothing was sent or published.",
      });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not process decision." });
    } finally {
      setResolvingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;
    setSavingProfile(true);
    try {
      await api.updateLlouraBrain(companyId, profileForm);
      setShowProfileModal(false);
      setNotice({ type: "ok", text: "Business profile updated." });
      await loadDashboard();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not save changes." });
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 sm:p-10 max-w-[1120px] mx-auto space-y-8 animate-pulse">
        <div className="space-y-2">
          <div className="h-7 w-64 bg-neutral-200/80 rounded-lg" />
          <div className="h-4 w-96 bg-neutral-200/60 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white rounded-2xl border border-neutral-200/80" />
          ))}
        </div>
      </div>
    );
  }

  const firstName = (user?.fullName || "").split(" ")[0] || "there";
  const kpis = data?.kpis || {};
  const business = data?.business || {};
  const pendingApprovals: any[] = data?.pendingApprovals || [];
  const recommendedActions: any[] = data?.recommendedActions || [];
  const recentActivity: any[] = data?.recentActivity || [];
  const recentConversations: any[] = data?.recentConversations || [];

  return (
    <div className="p-6 sm:p-10 max-w-[1120px] mx-auto space-y-8 font-sans">
      {/* Calm Morning Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-neutral-900">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Here is what Lloura has organised for {business.name || activeCompany?.name || "your business"} today.
          </p>
        </div>
        <button
          onClick={() => setShowProfileModal(true)}
          className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer self-start sm:self-auto transition-colors"
        >
          Edit business profile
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

      {/* Clean 4-Outcome Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/sales"
          className="bg-white border border-neutral-200/90 rounded-2xl p-5 hover:border-neutral-300 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500">New leads</div>
          <div className="text-2xl font-semibold text-neutral-900 mt-2">{kpis.leadsGenerated || 0}</div>
          <div className="text-xs text-neutral-400 mt-1">{kpis.outreachSent || 0} contacted</div>
        </Link>

        <Link
          href="/sales"
          className="bg-white border border-neutral-200/90 rounded-2xl p-5 hover:border-neutral-300 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500">Customer conversations</div>
          <div className="text-2xl font-semibold text-neutral-900 mt-2">{kpis.openConversations || 0}</div>
          <div className="text-xs text-neutral-400 mt-1">Email, WhatsApp & website</div>
        </Link>

        <Link
          href="/approvals"
          className={`rounded-2xl p-5 border transition-colors ${
            (kpis.pendingApprovals || 0) > 0
              ? "bg-amber-50/60 border-amber-200 hover:border-amber-300"
              : "bg-white border-neutral-200/90 hover:border-neutral-300"
          }`}
        >
          <div className="text-xs font-medium text-neutral-600">Pending approvals</div>
          <div className="text-2xl font-semibold text-neutral-900 mt-2">{kpis.pendingApprovals || 0}</div>
          <div className="text-xs text-neutral-500 mt-1">
            {(kpis.pendingApprovals || 0) > 0 ? "Waiting for your review" : "Everything up to date"}
          </div>
        </Link>

        <Link
          href="/sales"
          className="bg-white border border-neutral-200/90 rounded-2xl p-5 hover:border-neutral-300 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500">Deals won</div>
          <div className="text-2xl font-semibold text-neutral-900 mt-2">{kpis.dealsWon || 0}</div>
          <div className="text-xs text-emerald-700 mt-1">{fmtMoney(kpis.revenueGenerated || 0)} revenue</div>
        </Link>
      </div>

      {/* Important Decisions Waiting for You */}
      <section className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Waiting for your approval</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Lloura prepared these items and paused until you approve or edit them.
            </p>
          </div>
          <Link href="/approvals" className="text-xs font-medium text-neutral-700 hover:text-neutral-900">
            View all →
          </Link>
        </div>

        {pendingApprovals.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-neutral-500">
            Nothing is waiting for your approval right now. Use <span className="font-medium text-neutral-800">Ask Lloura</span> in the top bar whenever you want to prepare new content, outreach, or follow-ups.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {pendingApprovals.slice(0, 4).map((app: any) => (
              <div key={app.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-neutral-900">{app.actionName}</div>
                  <p className="text-xs text-neutral-500 mt-0.5 line-clamp-1">{app.riskReason}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/approvals"
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Review & edit
                  </Link>
                  <button
                    disabled={resolvingId === app.id}
                    onClick={() => handleQuickResolve(app.id, "APPROVED")}
                    className="px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                  >
                    {resolvingId === app.id ? "Working…" : "Approve"}
                  </button>
                  <button
                    disabled={resolvingId === app.id}
                    onClick={() => handleQuickResolve(app.id, "REJECTED")}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two Calm Bottom Columns: Recommendations + Activity & Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recommendations */}
        <section className="lg:col-span-7 bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-900">Recommended next steps</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Simple ways to bring in more customers this week.</p>
          </div>
          <div className="divide-y divide-neutral-100">
            {(recommendedActions.length > 0
              ? recommendedActions
              : [
                  {
                    id: "default-1",
                    title: "Generate this week’s social posts",
                    reason: "Keep your business visible with ready-to-approve updates.",
                    ctaLabel: "Open Marketing",
                    href: "/marketing-studio",
                  },
                  {
                    id: "default-2",
                    title: "Discover new potential customers",
                    reason: "Find businesses matching your ideal customer profile.",
                    ctaLabel: "Open Sales",
                    href: "/sales",
                  },
                ]
            )
              .slice(0, 4)
              .map((rec: any) => (
                <div key={rec.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">{rec.title}</div>
                    <p className="text-xs text-neutral-500 mt-0.5">{rec.reason}</p>
                  </div>
                  <Link
                    href={rec.href === "/acquisition" ? "/sales" : rec.href}
                    className="shrink-0 px-3.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800"
                  >
                    {rec.ctaLabel.replace(" →", "")} →
                  </Link>
                </div>
              ))}
          </div>
        </section>

        {/* Notifications & Business Activity */}
        <section className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-900">Recent activity & notifications</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Latest updates across conversations and campaigns.</p>
          </div>

          <div className="divide-y divide-neutral-100">
            {recentConversations.slice(0, 2).map((c: any) => (
              <Link key={c.id} href="/sales" className="block px-6 py-3.5 hover:bg-neutral-50 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-neutral-900">{c.contactName}</span>
                  <span className="text-[11px] text-neutral-400">{c.channel}</span>
                </div>
                <p className="text-xs text-neutral-500 truncate mt-0.5">
                  {c.lastMessagePreview || c.aiIntentSummary || "New customer enquiry"}
                </p>
              </Link>
            ))}

            {recentActivity.slice(0, 4).map((act: any) => (
              <div key={act.id} className="px-6 py-3.5">
                <div className="text-xs font-medium text-neutral-800">{act.resource || act.action}</div>
                {act.details && <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{act.details}</p>}
              </div>
            ))}

            {recentConversations.length === 0 && recentActivity.length === 0 && (
              <div className="px-6 py-8 text-center text-xs text-neutral-400">
                Activity from your leads, messages, and campaigns will appear here.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Edit Business Profile Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <h2 className="text-base font-semibold text-neutral-900">Business profile</h2>
              <button type="button" onClick={() => setShowProfileModal(false)} className="text-neutral-400 hover:text-neutral-800 cursor-pointer">
                ✕
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Website</label>
              <input
                value={profileForm.websiteUrl}
                onChange={(e) => setProfileForm({ ...profileForm, websiteUrl: e.target.value })}
                placeholder="https://yourbusiness.com"
                className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Products and services</label>
              <textarea
                rows={3}
                value={profileForm.productDescription}
                onChange={(e) => setProfileForm({ ...profileForm, productDescription: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Ideal customers</label>
              <input
                value={profileForm.targetMarket}
                onChange={(e) => setProfileForm({ ...profileForm, targetMarket: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Tone of voice</label>
              <input
                value={profileForm.brandVoice}
                onChange={(e) => setProfileForm({ ...profileForm, brandVoice: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Booking link</label>
                <input
                  value={profileForm.bookingUrl}
                  onChange={(e) => setProfileForm({ ...profileForm, bookingUrl: e.target.value })}
                  placeholder="https://cal.com/..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Pricing summary</label>
                <input
                  value={profileForm.pricingNotes}
                  onChange={(e) => setProfileForm({ ...profileForm, pricingNotes: e.target.value })}
                  placeholder="e.g. Packages from $499/mo"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer"
              >
                {savingProfile ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
