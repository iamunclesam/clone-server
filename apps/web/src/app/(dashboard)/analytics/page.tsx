"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
}

export default function AnalyticsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getLlouraAnalytics(companyId);
      setData(res);
    } catch (e: any) {
      setErr(e?.message || "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return (
      <div className="p-6 lg:p-8 max-w-[1320px] mx-auto space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-slate-200/70 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-100 rounded-xl border border-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  const rev = data?.revenue || {};
  const funnel = data?.funnel || {};
  const mkt = data?.marketing || {};
  const acq = data?.acquisition || {};
  const sales = data?.sales || {};

  const funnelSteps = [
    { label: "Prospects Discovered", value: funnel.prospectsDiscovered || 0, color: "bg-slate-700" },
    { label: "Verified Contacts (MX)", value: funnel.verifiedContacts || 0, color: "bg-sky-600" },
    { label: "Outreach Sent", value: funnel.outreachSent || 0, color: "bg-indigo-600" },
    { label: "Hot Replies / Booked", value: funnel.hotReplies || 0, color: "bg-violet-600" },
    { label: "Sales Deals Created", value: funnel.dealsCreated || 0, color: "bg-amber-500" },
    { label: "Deals Won", value: funnel.dealsWon || 0, color: "bg-emerald-600" },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1320px] mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Revenue & Growth Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">
            End-to-end performance across Marketing Studio, Customer Acquisition, and Sales Conversion.
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer self-start"
        >
          ↻ Refresh Report
        </button>
      </div>

      {err && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{err}</div>
      )}

      {/* Revenue & Collection Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Revenue Won</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5">{fmtMoney(rev.wonRevenue)}</div>
          <div className="text-[11px] text-emerald-700 mt-1">
            Avg deal size: {fmtMoney(rev.averageDealSize)} · Win rate: {funnel.winRatePercent || 0}%
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Open Pipeline Value</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1.5">{fmtMoney(rev.totalPipelineValue)}</div>
          <div className="text-[11px] text-slate-500 mt-1">{funnel.dealsCreated || 0} total deals tracked</div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Payments Collected</div>
          <div className="text-2xl font-semibold text-emerald-700 mt-1.5">{fmtMoney(rev.totalCollected)}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {sales.quotesPaid || 0} paid of {sales.quotesIssued || 0} issued quotes
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Outstanding Quotes</div>
          <div className="text-2xl font-semibold text-amber-700 mt-1.5">{fmtMoney(rev.outstandingPayments)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Total quoted: {fmtMoney(rev.totalQuoted)}</div>
        </div>
      </div>

      {/* Funnel + Acquisition & Inbox KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Customer Acquisition & Conversion Funnel</h2>
            <p className="text-xs text-slate-500 mt-0.5">Live progression from prospect discovery to closed-won revenue.</p>
          </div>
          <div className="space-y-3">
            {funnelSteps.map((step) => {
              const pct = Math.round((step.value / maxFunnel) * 100);
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{step.label}</span>
                    <span className="font-semibold text-slate-900">{step.value}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${step.color}`}
                      style={{ width: `${step.value > 0 ? Math.max(5, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Outreach & Voice */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900">Outreach & AI Voice Performance</h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                <div className="text-lg font-semibold text-slate-900">{acq.replyRatePercent || 0}%</div>
                <div className="text-[11px] text-slate-500">Reply Rate</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                <div className="text-lg font-semibold text-slate-900">{acq.voiceCallsTotal || 0}</div>
                <div className="text-[11px] text-slate-500">AI Calls</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60">
                <div className="text-lg font-semibold text-emerald-700">{acq.voiceCallsCompleted || 0}</div>
                <div className="text-[11px] text-slate-500">Completed</div>
              </div>
            </div>
          </div>

          {/* Unified Inbox Breakdown */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Unified Inbox Volume</h2>
              <span className="text-xs font-semibold text-slate-700">{sales.conversationsTotal || 0} threads</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(sales.inboxByChannel || []).map((row: any) => (
                <div key={row.channel} className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-center">
                  <div className="text-lg font-semibold text-slate-900">{row.count}</div>
                  <div className="text-[11px] text-slate-500">{row.channel}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Marketing Studio Channel Performance */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Marketing Studio Performance by Channel</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mkt.assetsCreated || 0} studio creatives & scripts · {mkt.contentCalendarItems || 0} calendar posts
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-50/70">
                <th className="py-2.5 px-5 font-medium">Channel</th>
                <th className="py-2.5 px-5 font-medium text-right">Total Posts</th>
                <th className="py-2.5 px-5 font-medium text-right">Scheduled</th>
                <th className="py-2.5 px-5 font-medium text-right">Published</th>
                <th className="py-2.5 px-5 font-medium text-right">Impressions</th>
                <th className="py-2.5 px-5 font-medium text-right">Engagements</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(mkt.byChannel || []).map((ch: any) => (
                <tr key={ch.platform} className="hover:bg-slate-50/60">
                  <td className="py-3 px-5 font-semibold text-slate-900 uppercase">{ch.platform}</td>
                  <td className="py-3 px-5 text-right text-slate-700">{ch.total}</td>
                  <td className="py-3 px-5 text-right text-indigo-700">{ch.scheduled}</td>
                  <td className="py-3 px-5 text-right text-emerald-700 font-medium">{ch.published}</td>
                  <td className="py-3 px-5 text-right text-slate-900 font-medium">{ch.impressions.toLocaleString()}</td>
                  <td className="py-3 px-5 text-right text-slate-700">{ch.engagements.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
