"use client";

import { useEffect, useRef, useState } from "react";

export default function SafetyMotionSvg() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPulseCount((p) => (p + 1) % 4);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative w-full border border-white/10 bg-[#000000] overflow-hidden select-none"
    >
      {/* Top Console Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#060606]">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-white/20" />
          <span className="w-2.5 h-2.5 bg-white/20" />
          <span className="w-2.5 h-2.5 bg-white/20" />
          <span className="ml-2 font-mono text-[11px] text-slate-400">
            security.shield // founder-vault.svg
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-emerald-400">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
            PROTECTED
          </span>
          <span className="text-slate-500 hidden sm:inline">ZERO LEAK POLICY</span>
        </div>
      </div>

      {/* Main Animated SVG Canvas */}
      <div className="relative w-full h-[320px] md:h-[380px] flex items-center justify-center bg-[#000000]">
        <svg
          className="w-full h-full block"
          viewBox="0 0 800 380"
          preserveAspectRatio="xMidYMid meet"
          aria-label="Safety and encryption animated vector shield"
        >
          <defs>
            {/* Glow Filter */}
            <filter id="shieldGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Linear Gradient for Shields */}
            <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2373F4" stopOpacity="0.8" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#2373F4" stopOpacity="0.1" />
            </linearGradient>

            {/* Radar Sweep Gradient */}
            <radialGradient id="radarSweep" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2373F4" stopOpacity="0.25" />
              <stop offset="60%" stopColor="#2373F4" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#2373F4" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Background Matrix Grid */}
          <g opacity="0.08">
            {Array.from({ length: 17 }).map((_, i) => (
              <line
                key={`v-${i}`}
                x1={i * 50}
                y1="0"
                x2={i * 50}
                y2="380"
                stroke="#ffffff"
                strokeWidth="0.5"
                strokeDasharray="2 4"
              />
            ))}
            {Array.from({ length: 9 }).map((_, i) => (
              <line
                key={`h-${i}`}
                x1="0"
                y1={i * 45}
                x2="800"
                y2={i * 45}
                stroke="#ffffff"
                strokeWidth="0.5"
                strokeDasharray="2 4"
              />
            ))}
          </g>

          {/* Central Security Radar Rings (Center: x=400, y=190) */}
          <g transform="translate(400, 190)">
            {/* Outermost Boundary Ring */}
            <circle
              r="140"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.08"
              strokeWidth="1"
            />
            <circle
              r="140"
              fill="none"
              stroke="#2373F4"
              strokeOpacity={isHovered ? "0.35" : "0.15"}
              strokeWidth="1.5"
              strokeDasharray="6 14"
              className="animate-spin"
              style={{ animationDuration: "40s" }}
            />

            {/* Middle Rotating Orbit */}
            <circle
              r="105"
              fill="url(#radarSweep)"
              stroke="#ffffff"
              strokeOpacity="0.12"
              strokeWidth="1"
            />
            <circle
              r="105"
              fill="none"
              stroke="#2373F4"
              strokeOpacity="0.4"
              strokeWidth="1.5"
              strokeDasharray="8 8"
              className="animate-spin"
              style={{ animationDuration: "25s", animationDirection: "reverse" }}
            />

            {/* Inner Ring with Target Crosshairs */}
            <circle
              r="70"
              fill="#060606"
              stroke="#ffffff"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
            <line x1="-80" y1="0" x2="-60" y2="0" stroke="#2373F4" strokeWidth="1.5" />
            <line x1="60" y1="0" x2="80" y2="0" stroke="#2373F4" strokeWidth="1.5" />
            <line x1="0" y1="-80" x2="0" y2="-60" stroke="#2373F4" strokeWidth="1.5" />
            <line x1="0" y1="60" x2="0" y2="80" stroke="#2373F4" strokeWidth="1.5" />

            {/* Pulsing Concentric Shockwave */}
            <circle
              r="50"
              fill="none"
              stroke="#2373F4"
              strokeWidth="1.5"
              className="animate-ping"
              style={{ animationDuration: "3s" }}
              opacity="0.25"
            />

            {/* Shield / Lock Geometry (Center) */}
            <g filter="url(#shieldGlow)">
              {/* Outer Shield Path */}
              <path
                d="M 0 -36 Q 30 -36 32 -10 Q 34 26 0 42 Q -34 26 -32 -10 Q -30 -36 0 -36 Z"
                fill="#000000"
                stroke="url(#shieldGrad)"
                strokeWidth="2.5"
              />
              {/* Inner Keyhole Icon */}
              <circle cx="0" cy="-6" r="6" fill="#2373F4" />
              <path d="M -2.5 -4 L 2.5 -4 L 4 14 L -4 14 Z" fill="#2373F4" />
              <circle cx="0" cy="-6" r="2" fill="#000000" />
            </g>

            {/* Orbiting Particle Beacons */}
            <g className="animate-spin" style={{ animationDuration: "14s" }}>
              <circle cx="105" cy="0" r="3" fill="#2373F4" filter="url(#shieldGlow)" />
              <circle cx="-105" cy="0" r="2.5" fill="#ffffff" opacity="0.8" />
            </g>
          </g>

          {/* Left Incoming Data Channel */}
          <g>
            <path
              d="M 60 190 L 260 190"
              stroke="#ffffff"
              strokeOpacity="0.15"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            {/* Traveling Data Pulse */}
            <circle
              cx={100 + pulseCount * 45}
              cy="190"
              r="2.5"
              fill="#2373F4"
              filter="url(#shieldGlow)"
            />
            {/* Left Node Badge */}
            <g transform="translate(100, 190)">
              <rect
                x="-40"
                y="-30"
                width="80"
                height="60"
                fill="#050505"
                stroke="#ffffff"
                strokeOpacity="0.15"
                strokeWidth="1"
              />
              <text
                y="-10"
                textAnchor="middle"
                fill="#2373F4"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="600"
              >
                ENCRYPTED
              </text>
              <text
                y="8"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontFamily="sans-serif"
                fontWeight="500"
              >
                Private Data
              </text>
              <text
                y="20"
                textAnchor="middle"
                fill="#666666"
                fontSize="9"
                fontFamily="monospace"
              >
                AES-256
              </text>
            </g>
          </g>

          {/* Right Outgoing Gate Channel */}
          <g>
            <path
              d="M 540 190 L 740 190"
              stroke="#ffffff"
              strokeOpacity="0.15"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            {/* Traveling Data Pulse */}
            <circle
              cx={560 + pulseCount * 45}
              cy="190"
              r="2.5"
              fill="#2373F4"
              filter="url(#shieldGlow)"
            />
            {/* Right Node Badge */}
            <g transform="translate(700, 190)">
              <rect
                x="-45"
                y="-30"
                width="90"
                height="60"
                fill="#050505"
                stroke="#2373F4"
                strokeOpacity="0.3"
                strokeWidth="1"
              />
              <text
                y="-10"
                textAnchor="middle"
                fill="#2373F4"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="600"
              >
                ONE-TAP
              </text>
              <text
                y="8"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontFamily="sans-serif"
                fontWeight="500"
              >
                Founder Gate
              </text>
              <text
                y="20"
                textAnchor="middle"
                fill="#666666"
                fontSize="9"
                fontFamily="monospace"
              >
                Human Sign-Off
              </text>
            </g>
          </g>
        </svg>

        {/* Floating Verified Status Pill */}
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-400 border-t border-white/5 pt-2">
          <span className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#2373F4] rounded-full" />
            <span>Interactive Shield: Your company data is isolated and never trained on</span>
          </span>
          <span className="text-slate-500 hidden sm:inline">
            100% Private · Zero Sharing
          </span>
        </div>
      </div>
    </div>
  );
}

