"use client";

import { useState } from "react";
import { api } from "@/lib/api";

interface CustomCloneModalProps {
  isOpen: boolean;
  onClose: () => void;
  emailDomain?: string;
  onCreated?: (clone: any) => void;
  companyId?: string;
}

export function CustomCloneModal({
  isOpen,
  onClose,
  emailDomain = "company.com",
  onCreated,
  companyId,
}: CustomCloneModalProps) {
  const [prompt, setPrompt] = useState("");
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setParsing(true);
    setError(null);

    try {
      const res = await api.parseCustomClone(prompt.trim(), emailDomain);
      setProfile(res.profile);
    } catch (err: any) {
      setError(err?.message || "Failed to analyze teammate profile.");
    } finally {
      setParsing(false);
    }
  };

  const handleCreate = async () => {
    if (!profile) return;
    setSubmitting(true);
    setError(null);

    try {
      if (companyId) {
        const res = await api.createEmployee(companyId, {
          name: profile.name,
          role: profile.role,
          shortDescription: `${profile.role} in ${profile.department}`,
          personality: profile.personality,
          systemInstructions: `You are ${profile.name}, ${profile.role}. Responsibilities: ${profile.responsibilities.join("; ")}.`,
          maxMonthlySpend: profile.authority?.maxMonthlySpend || 500,
        });
        if (onCreated) onCreated(res.employee);
      } else {
        if (onCreated) onCreated(profile);
      }
      onClose();
      setPrompt("");
      setProfile(null);
    } catch (err: any) {
      setError(err?.message || "Failed to create teammate.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs font-sans">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200/90 shadow-2xl rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 tracking-tight">Create Custom Teammate</h2>
              <p className="text-xs text-slate-500">
                Specify responsibilities and requirements in natural language
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto bg-slate-50/50">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-medium flex items-center gap-2.5">
              <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {!profile ? (
            <form onSubmit={handleParse} className="space-y-4 bg-white border border-slate-200 p-5 rounded-xl shadow-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Describe teammate responsibilities:
                </label>
                <textarea
                  required
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Handle incoming customer support inquiries, triage bug reports to engineering, and escalate urgent billing anomalies."
                  className="w-full p-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all leading-relaxed"
                />
              </div>

              {/* Sample Prompts */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Example role prompts:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPrompt("Monitor customer complaints, respond to support emails, and escalate urgent issues to the COO.")}
                    className="p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg text-xs text-slate-700 text-left transition-all cursor-pointer group"
                  >
                    <div className="font-semibold text-slate-900 mb-0.5">
                      Customer Triage
                    </div>
                    <span className="text-[11px] text-slate-500 line-clamp-2">Support email sweep & escalation</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrompt("Review GitHub pull requests, run automated build checks, and flag breaking changes to the CTO.")}
                    className="p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg text-xs text-slate-700 text-left transition-all cursor-pointer group"
                  >
                    <div className="font-semibold text-slate-900 mb-0.5">
                      Code Reviewer
                    </div>
                    <span className="text-[11px] text-slate-500 line-clamp-2">GitHub PR reviews & build gates</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrompt("Audit Stripe subscriptions, flag payment anomalies, and send weekly revenue summaries.")}
                    className="p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg text-xs text-slate-700 text-left transition-all cursor-pointer group"
                  >
                    <div className="font-semibold text-slate-900 mb-0.5">
                      Revenue Auditor
                    </div>
                    <span className="text-[11px] text-slate-500 line-clamp-2">Stripe audits & MRR summaries</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={parsing || !prompt.trim()}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer transition-all flex items-center gap-2 shadow-xs"
                >
                  {parsing ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Analyzing Role Profile...</span>
                    </>
                  ) : (
                    <span>Generate Teammate Profile →</span>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Generated Teammate Profile Confirmation Card */
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-xl">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-900">
                    Teammate Profile Configured
                  </span>
                </div>
                <button
                  onClick={() => setProfile(null)}
                  className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  Edit Prompt
                </button>
              </div>

              {/* Profile Card */}
              <div className="border border-slate-200 rounded-xl bg-white p-5 space-y-4 text-xs shadow-xs">
                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{profile.department} Department</span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{profile.name}</h3>
                    <p className="text-xs font-medium text-slate-700 mt-0.5">{profile.role}</p>
                  </div>
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-800 text-[11px] font-mono font-medium rounded-lg border border-slate-200">
                    {profile.workEmail}
                  </span>
                </div>

                {/* Core Responsibilities */}
                <div>
                  <span className="block text-xs font-semibold text-slate-800 uppercase tracking-wider mb-1.5">
                    Assigned Responsibilities
                  </span>
                  <ul className="space-y-1 text-slate-600">
                    {profile.responsibilities?.map((r: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-slate-400">•</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Guardrails Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="font-semibold text-slate-900">Demeanor & Communication</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed">{profile.personality}</p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="font-semibold text-slate-900">Reporting Structure</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed">{profile.reportingLine}</p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="font-semibold text-slate-900">Spending Cap</span>
                    <p className="text-slate-600 text-[11px]">
                      Max monthly spend: ${profile.authority?.maxMonthlySpend}/mo • Auto-approve: {profile.authority?.autoApproveLimitSol} SOL
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <span className="font-semibold text-slate-900">Conduct Policy</span>
                    <p className="text-slate-600 text-[11px]">
                      {profile.delegationRelationships || "Escalate blockers and maintain commitment ledger"}
                    </p>
                  </div>
                </div>

                {/* Solana Wallet Preview */}
                {profile.solanaWallet && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 text-xs">Treasury Account (Solana)</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-600 block truncate max-w-xs">
                        Address: {profile.solanaWallet.address}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-900 text-xs">{profile.solanaWallet.solBalance} SOL</span>
                      <span className="block text-[10px] text-slate-500">Auto-approve: &le; {profile.solanaWallet.autoApproveLimitSol} SOL</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setProfile(null)}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer transition-colors"
                >
                  Adjust Prompt
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={submitting}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer transition-all shadow-xs flex items-center gap-2"
                >
                  {submitting ? "Creating Teammate..." : "Confirm & Add Teammate →"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
