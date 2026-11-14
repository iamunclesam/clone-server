"use client";

import { useState } from "react";
import LottiePlayer from "./LottiePlayer";

/* Official brand marks */
const LOGO = (file: string) => `https://cdn.jsdelivr.net/gh/gilbarbara/logos/logos/${file}.svg`;

const LIVE_EVENTS = [
  { time: "09:42:01", actor: "sarah.cto", action: "Approved PR #142 (14 files audited, 0 CVEs)", tool: "GitHub" },
  { time: "09:42:18", actor: "maya.cmo", action: "Rendered 4 launch visual assets in Canva", tool: "Canva" },
  { time: "09:42:34", actor: "alex.cfo", action: "Audited Stripe MRR: $34,800 (+8.4% MoM)", tool: "Stripe" },
  { time: "09:42:51", actor: "kai.devops", action: "Passed 52 test proofs in E2B sandbox", tool: "E2B" },
  { time: "09:43:05", actor: "founder.gate", action: "Paused for 1-tap founder authorization", tool: "Gate" },
];

export default function HeroMotionStage() {
  const [approved, setApproved] = useState(false);

  return (
    <div className="relative w-full max-w-5xl mx-auto mt-12 text-left">
      {/* Live Activity Marquee Ticker */}
      <div className="border-t border-b border-white/10 bg-[#060606] px-4 py-2.5 overflow-hidden mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-[#2373F4] uppercase tracking-wider font-semibold">
          <span className="w-1.5 h-1.5 bg-[#2373F4] animate-pulse" />
          <span>Live Operator Activity</span>
        </div>

        <div className="overflow-hidden relative flex-1 mask-fade">
          <div className="flex items-center gap-8 whitespace-nowrap animate-marquee-fast">
            {[...LIVE_EVENTS, ...LIVE_EVENTS].map((ev, i) => (
              <span key={i} className="inline-flex items-center gap-2 text-xs font-mono text-slate-300">
                <span className="text-slate-500">{ev.time}</span>
                <span className="text-[#2373F4] font-semibold">{ev.actor}</span>
                <span className="text-slate-400">→</span>
                <span>{ev.action}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Stage Frame with Central Screenshot and Animated Satellite Cards */}
      <div className="relative border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/10 bg-[#000000]">
        {/* Mac Window Header Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#080808]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="ml-3 font-mono text-xs text-slate-400">app.lloura.ai/overview</span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400">
            <span className="hidden sm:inline">Active Telemetry</span>
            <span className="text-[#2373F4] font-semibold">8 OPERATORS ONLINE</span>
          </div>
        </div>

        {/* Central High-Res Screenshot */}
        <div className="relative w-full bg-[#000000] overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://res.cloudinary.com/dsaqsxtup/image/upload/v1793705177/Screenshot_2026-11-03_at_3.20.45_AM_t1clzy.png"
            alt="Lloura AI Executive Platform Overview"
            className="w-full h-auto block opacity-95"
            loading="eager"
          />

          {/* Floating Motion Card: Sarah Chen (CTO) - Top Left */}
          <div className="absolute top-4 left-4 sm:top-6 sm:left-6 z-20 border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/15 bg-[#000000]/95 backdrop-blur-md p-3.5 max-w-[280px] hidden sm:block animate-float-slow">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 border border-white/15 bg-[#080808] flex items-center justify-center overflow-hidden shrink-0">
                  <LottiePlayer src="/lottie/cto.json" className="w-8 h-8" loop autoplay />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-white">Sarah Chen</h4>
                  <p className="text-[10.5px] font-mono text-[#2373F4]">CTO · Engineering</p>
                </div>
              </div>
              <span className="w-2 h-2 bg-emerald-400 animate-ping" />
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Auditing PR #142 in sandbox. 52 test proofs verified.
            </p>
          </div>

          {/* Floating Motion Card: Maya Patel (CMO) - Top Right */}
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 border-t-2 border-t-[#2373F4] border-l border-r border-b border-white/15 bg-[#000000]/95 backdrop-blur-md p-3.5 max-w-[280px] hidden sm:block animate-float-delayed">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 border border-white/15 bg-[#080808] flex items-center justify-center overflow-hidden shrink-0">
                  <LottiePlayer src="/lottie/cmo.json" className="w-8 h-8" loop autoplay />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-white">Maya Patel</h4>
                  <p className="text-[10.5px] font-mono text-[#2373F4]">CMO · Growth</p>
                </div>
              </div>
              <span className="w-2 h-2 bg-blue-400" />
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Generated 4 Canva banner assets and staged YouTube demo.
            </p>
          </div>

          {/* Floating Interactive Motion Card: Founder Gate - Bottom Center */}
          <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-20 border-t-2 border-t-amber-400 border-l border-r border-b border-white/20 bg-[#080808]/95 backdrop-blur-md p-4 sm:max-w-md animate-float-subtle">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase tracking-widest text-amber-300 font-semibold flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 ${approved ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                {approved ? "AUTHORIZED BY FOUNDER" : "HUMAN FOUNDER GATE ACTIVE"}
              </span>
              <span className="text-[10.5px] font-mono text-slate-500">v2.4-RELEASE</span>
            </div>

            <p className="text-xs text-white font-medium mb-3">
              Deploy v2.4 to Production — Requested by Sarah Chen (CTO)
            </p>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
              <span className="text-[11px] text-slate-400">
                {approved ? "Signed cryptographically. Deploying in background." : "Consequential write paused for 1-tap sign-off."}
              </span>

              {approved ? (
                <button
                  onClick={() => setApproved(false)}
                  className="px-3 py-1 text-xs font-mono uppercase tracking-wider text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Reset
                </button>
              ) : (
                <button
                  onClick={() => setApproved(true)}
                  className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider bg-[#2373F4] hover:bg-[#1b5ecc] text-white transition-colors duration-200 cursor-pointer"
                >
                  Authorize Deploy
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

