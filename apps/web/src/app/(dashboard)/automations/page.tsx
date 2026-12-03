"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

const DIVISIONS = [
  { id: "MARKETING", label: "Marketing Studio Rules", accent: "text-indigo-700 bg-indigo-50 border-indigo-200" },
  { id: "ACQUISITION", label: "Customer Acquisition Rules", accent: "text-sky-700 bg-sky-50 border-sky-200" },
  { id: "SALES", label: "Sales & Conversion Rules", accent: "text-emerald-700 bg-emerald-50 border-emerald-200" },
];

export default function AutomationsPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadRules = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getLlouraAutomations(companyId);
      setRules(res.rules || []);
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load automation rules" });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleToggleRule = async (rule: any, patch: { enabled?: boolean; executionMode?: "AUTO" | "APPROVAL" }) => {
    if (!companyId) return;
    setBusyId(rule.id);
    setBanner(null);
    try {
      await api.updateLlouraAutomation(companyId, rule.id, patch);
      setBanner({ type: "ok", text: `Updated policy for "${rule.name}".` });
      await loadRules();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to update rule" });
    } finally {
      setBusyId(null);
    }
  };

  const handleRunNow = async (rule: any) => {
    if (!companyId) return;
    setBusyId(`run-${rule.id}`);
    setBanner(null);
    try {
      const res = await api.runLlouraAutomation(companyId, rule.id);
      setBanner({
        type: "ok",
        text: res.result?.message || `Executed "${rule.name}" successfully.`,
      });
      await loadRules();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || `Failed to run "${rule.name}"` });
    } finally {
      setBusyId(null);
    }
  };

  const autoCount = rules.filter((r) => r.enabled && r.executionMode === "AUTO").length;
  const approvalCount = rules.filter((r) => r.enabled && r.executionMode === "APPROVAL").length;

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1240px] mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Automations & Control Policies</h1>
          <p className="text-sm text-slate-500 mt-1">
            Define which routine workflows Lloura runs automatically and which sensitive business actions require your explicit approval.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            {autoCount} Auto-Authorized
          </span>
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            {approvalCount} Approval-Gated
          </span>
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
          <button onClick={() => setBanner(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400 bg-white border border-slate-200/80 rounded-xl">
          Loading automation rules...
        </div>
      ) : (
        <div className="space-y-6">
          {DIVISIONS.map((div) => {
            const divRules = rules.filter((r) => r.division === div.id);
            return (
              <div key={div.id} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${div.accent}`}>
                    {div.label}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {divRules.map((rule) => (
                    <div
                      key={rule.id}
                      className={`bg-white border rounded-xl p-5 space-y-3.5 shadow-2xs transition-opacity ${
                        rule.enabled ? "border-slate-200/80" : "border-slate-200/50 opacity-65"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{rule.name}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
                        </div>
                        <button
                          disabled={busyId === rule.id}
                          onClick={() => handleToggleRule(rule, { enabled: !rule.enabled })}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${
                            rule.enabled
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-500 border-slate-200"
                          }`}
                        >
                          {rule.enabled ? "Active" : "Paused"}
                        </button>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/60 text-xs space-y-1">
                        <div>
                          <span className="font-semibold text-slate-700">Trigger: </span>
                          <span className="text-slate-600">{rule.trigger}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-700">Action: </span>
                          <span className="text-slate-600">{rule.action}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                          {(["AUTO", "APPROVAL"] as const).map((mode) => (
                            <button
                              key={mode}
                              disabled={busyId === rule.id}
                              onClick={() => handleToggleRule(rule, { executionMode: mode })}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-all ${
                                rule.executionMode === mode
                                  ? mode === "APPROVAL"
                                    ? "bg-amber-600 text-white shadow-2xs"
                                    : "bg-slate-900 text-white shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              {mode === "AUTO" ? "Run Auto" : "Require Approval"}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          {rule.runCount > 0 && (
                            <span className="text-[11px] text-slate-400">{rule.runCount} run(s)</span>
                          )}
                          <button
                            disabled={busyId === `run-${rule.id}` || !rule.enabled}
                            onClick={() => handleRunNow(rule)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-800 text-xs font-medium cursor-pointer"
                          >
                            {busyId === `run-${rule.id}` ? "Running..." : "Run Now"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
