"use client";

import { useState } from "react";
import LottiePlayer from "./LottiePlayer";

/* Official brand marks */
const LOGO = (file: string) => `https://cdn.jsdelivr.net/gh/gilbarbara/logos/logos/${file}.svg`;

interface Scenario {
  id: string;
  tabLabel: string;
  badge: string;
  operator: string;
  role: string;
  avatarSeed: string;
  lottie: string;
  mandate: string;
  latency: string;
  tools: { name: string; file?: string; invert?: boolean }[];
  steps: {
    num: string;
    tool: string;
    action: string;
    status: string;
    isGate?: boolean;
    output?: string;
  }[];
  gatePrompt: {
    title: string;
    details: string;
    actionLabel: string;
  };
}

const SCENARIOS: Scenario[] = [
  {
    id: "release",
    tabLabel: "Production Deploy",
    badge: "CTO & DevOps",
    operator: "Sarah Chen",
    role: "Chief Technology Officer",
    avatarSeed: "Sarah",
    lottie: "/lottie/cto.json",
    mandate: "Review PR #142, run test proofs in E2B sandbox, and deploy v2.4 to production.",
    latency: "284ms",
    tools: [
      { name: "GitHub", file: "github-icon", invert: true },
      { name: "E2B Sandbox" },
      { name: "Linear", file: "linear-icon" },
      { name: "Vercel", file: "vercel-icon", invert: true },
    ],
    steps: [
      { num: "01", tool: "GitHub", action: "Fetched PR #142 (feat: billing-webhooks). Audited 14 changed files for regressions.", status: "VERIFIED", output: "0 CVEs · 0 dependency conflicts" },
      { num: "02", tool: "E2B Sandbox", action: "Provisioned isolated micro-VM. Executed 52 unit and integration tests.", status: "PASSED", output: "52/52 passed in 1.4s" },
      { num: "03", tool: "Linear", action: "Linked release proofs to ticket ENG-402 and moved state to Ready for Deploy.", status: "SYNCED" },
      { num: "04", tool: "Founder Gate", action: "Production deployment requires explicit human authorization.", status: "AWAITING FOUNDER", isGate: true },
    ],
    gatePrompt: {
      title: "Deploy v2.4 to Production",
      details: "Release bundle signed by cto.sarah · 52 passing proofs · Zero downtime deploy",
      actionLabel: "Authorize Production Deploy",
    },
  },
  {
    id: "finance",
    tabLabel: "Runway & Treasury",
    badge: "CFO & Operations",
    operator: "Alex Rivera",
    role: "Chief Financial Officer",
    avatarSeed: "Alex",
    lottie: "/lottie/cfo.json",
    mandate: "Reconcile Stripe MRR, audit subscription churn, and model runway forecast.",
    latency: "312ms",
    tools: [
      { name: "Stripe", file: "stripe" },
      { name: "Google Sheets", file: "google-sheets" },
      { name: "Slack", file: "slack-icon" },
    ],
    steps: [
      { num: "01", tool: "Stripe", action: "Retrieved customer subscriptions: $34,800 MRR (+8.4% MoM).", status: "VERIFIED", output: "Gross volume: $41,200 · 0 failed charges" },
      { num: "02", tool: "Google Sheets", action: "Updated financial runway model with 18.4 months buffer remaining.", status: "SYNCED", output: "Spreadsheet ID: 1BxiMVs... updated" },
      { num: "03", tool: "Founder Gate", action: "Transfer $12,400 operating surplus to high-yield treasury account.", status: "AWAITING FOUNDER", isGate: true },
    ],
    gatePrompt: {
      title: "Authorize Treasury Transfer ($12,400)",
      details: "Destination: Mercury HYSA · Recommended by cfo.alex based on surplus threshold",
      actionLabel: "Authorize Treasury Move",
    },
  },
  {
    id: "marketing",
    tabLabel: "Multi-Channel Launch",
    badge: "CMO & Creative",
    operator: "Maya Patel",
    role: "Chief Marketing Officer",
    avatarSeed: "Maya",
    lottie: "/lottie/cmo.json",
    mandate: "Generate product visual assets, upload YouTube overview, and draft launch thread.",
    latency: "246ms",
    tools: [
      { name: "Canva", file: "canva" },
      { name: "YouTube", file: "youtube-icon" },
      { name: "X", file: "twitter", invert: true },
    ],
    steps: [
      { num: "01", tool: "Canva", action: "Rendered 4 launch banner variants formatted for X, LinkedIn, and blog.", status: "RENDERED", output: "4 export artifacts generated (PNG 2400x1260)" },
      { num: "02", tool: "YouTube", action: "Uploaded product walkthrough video as unlisted with chapters & tags.", status: "STAGED", output: "ID: youtu.be/x8Q1... staged" },
      { num: "03", tool: "Founder Gate", action: "Publish announcement across official social channels.", status: "AWAITING FOUNDER", isGate: true },
    ],
    gatePrompt: {
      title: "Publish Launch Announcement",
      details: "Broadcasts to @lloura on X & LinkedIn · 4 visual cards attached",
      actionLabel: "Approve Public Broadcast",
    },
  },
];

export default function DeepgramStyleConsole() {
  const [activeTab, setActiveTab] = useState("release");
  const [approvedState, setApprovedState] = useState<Record<string, boolean>>({});

  const scenario = SCENARIOS.find((s) => s.id === activeTab) || SCENARIOS[0];
  const isApproved = Boolean(approvedState[scenario.id]);

  const handleApprove = () => {
    setApprovedState((prev) => ({ ...prev, [scenario.id]: true }));
  };

  const handleReset = () => {
    setApprovedState((prev) => ({ ...prev, [scenario.id]: false }));
  };

  return (
    <div className="w-full max-w-5xl mx-auto border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/10 bg-[#060606] text-left">
      {/* Top Header / Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-white/10 bg-[#000000]">
        {/* Scenario Tabs */}
        <div className="flex flex-wrap items-center gap-0" role="tablist">
          {SCENARIOS.map((s) => {
            const active = s.id === activeTab;
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(s.id)}
                className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold transition-colors duration-200 border-b-2 ${
                  active
                    ? "border-[#2373F4] text-white bg-white/[0.04]"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                {s.tabLabel}
              </button>
            );
          })}
        </div>

        {/* Live Telemetry Indicator */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#2373F4]" />
            <span className="text-slate-300 uppercase tracking-widest text-[11px]">LIVE SIMULATOR</span>
          </div>
          <span className="text-[#2373F4] hidden sm:inline">{scenario.latency}</span>
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
        {/* Left Column: Operator Profile & Tools (4 cols) */}
        <div className="lg:col-span-4 p-6 bg-[#000000] flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest font-semibold text-[#2373F4] border border-[#2373F4]/40 mb-2">
                  ACTIVE OPERATOR
                </span>
                <h3 className="text-lg font-normal text-white tracking-tight">{scenario.operator}</h3>
                <p className="text-xs font-mono text-[#2373F4] mt-0.5">{scenario.role}</p>
              </div>

              {/* Animated Lottie character badge */}
              <div className="w-12 h-12 border border-white/15 bg-[#080808] flex items-center justify-center overflow-hidden shrink-0">
                <LottiePlayer src={scenario.lottie} className="w-10 h-10" loop autoplay />
              </div>
            </div>

            {/* Mandate */}
            <div className="mt-5 p-3.5 bg-[#080808] border-l-2 border-l-[#2373F4] border-t border-r border-b border-white/10">
              <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-1">
                Current Mandate
              </span>
              <p className="text-xs text-slate-200 leading-relaxed">
                “{scenario.mandate}”
              </p>
            </div>

            {/* Authenticated Tools */}
            <div className="mt-5">
              <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-2">
                Connected Tools (OAuth 2.0)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {scenario.tools.map((tool) => (
                  <span
                    key={tool.name}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-[#0a0a0a] border border-white/10 text-slate-300"
                  >
                    {tool.file ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={LOGO(tool.file)}
                        alt={tool.name}
                        className={`w-3.5 h-3.5 object-contain ${tool.invert ? "brightness-200" : ""}`}
                      />
                    ) : (
                      <span className="w-1.5 h-1.5 bg-[#2373F4]" />
                    )}
                    <span>{tool.name}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 text-[11px] font-mono text-slate-500 flex items-center justify-between">
            <span>Sandboxed: E2B Cloud</span>
            <span className="text-[#2373F4]">0 Leakage</span>
          </div>
        </div>

        {/* Right Column: Execution Pipeline & Interactive Founder Gate (8 cols) */}
        <div className="lg:col-span-8 p-6 bg-[#040404] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <span className="text-xs font-mono uppercase tracking-widest text-slate-400">
                Execution Pipeline Telemetry
              </span>
              <span className="text-xs font-mono text-slate-500">
                Deterministic Signed Chain
              </span>
            </div>

            {/* Steps stream */}
            <div className="space-y-2">
              {scenario.steps.map((st, i) => {
                const isStepGate = st.isGate;
                return (
                  <div
                    key={i}
                    className={`p-3 border transition-colors duration-200 ${
                      isStepGate
                        ? isApproved
                          ? "bg-[#06140b] border-emerald-500/40"
                          : "bg-[#181005] border-amber-500/40"
                        : "bg-[#080808] border-white/5"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-[#2373F4]">{st.num}</span>
                        <span className="text-xs font-semibold text-white uppercase tracking-wider">{st.tool}</span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 border ${
                          isStepGate
                            ? isApproved
                              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                              : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : "bg-white/[0.04] text-slate-300 border-white/10"
                        }`}
                      >
                        {isStepGate && isApproved ? "AUTHORIZED BY FOUNDER" : st.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{st.action}</p>
                    {st.output && (
                      <div className="mt-1 text-[10.5px] font-mono text-slate-400 flex items-center gap-1.5">
                        <span className="text-[#2373F4]">↳</span>
                        <span>{st.output}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Founder Gate Action Banner */}
          <div className="mt-6 p-4 bg-[#0a0a0a] border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-1.5 h-1.5 ${isApproved ? "bg-emerald-400" : "bg-amber-400"}`} />
                  <span className="text-xs font-semibold uppercase tracking-wider text-white">
                    {scenario.gatePrompt.title}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-400">
                  {isApproved ? "Signed cryptographically. Execution continuing in background." : scenario.gatePrompt.details}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isApproved ? (
                  <>
                    <span className="px-3 py-1 text-xs font-mono font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                      ✓ AUTHORIZED
                    </span>
                    <button
                      onClick={handleReset}
                      className="text-[11px] font-mono uppercase tracking-wider text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      Reset
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleApprove}
                    className="px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-[#2373F4] hover:bg-[#1b5ecc] text-white transition-colors duration-200 cursor-pointer"
                  >
                    {scenario.gatePrompt.actionLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Terminal Footer Telemetry */}
      <div className="px-5 py-2.5 bg-[#000000] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
        <span>Protocol: Lloura OS v2.4</span>
        <span>Hardware Key: AES-256-GCM Vault</span>
        <span>Ledger Block: 0x9f3a…c71e</span>
      </div>
    </div>
  );
}
