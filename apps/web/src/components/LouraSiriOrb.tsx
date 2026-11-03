"use client";

import React, { useState } from "react";

interface LouraSiriOrbProps {
  size?: number;
  active?: boolean;
  pulsing?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}

export function LouraSiriOrb({
  size = 64,
  active = false,
  pulsing = false,
  className = "",
  onClick,
  title = "Loura Intelligence",
}: LouraSiriOrbProps) {
  const [hovered, setHovered] = useState(false);
  const isExcited = active || pulsing || hovered;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={title}
      style={{ width: size, height: size }}
      className={`relative rounded-full flex items-center justify-center cursor-pointer select-none transition-transform duration-300 hover:scale-108 active:scale-95 group ${className}`}
    >
      <style jsx>{`
        @keyframes siri-fluid-rotate {
          0% {
            transform: rotate(0deg) scale(1);
          }
          50% {
            transform: rotate(180deg) scale(1.06);
          }
          100% {
            transform: rotate(360deg) scale(1);
          }
        }
        @keyframes siri-fluid-reverse {
          0% {
            transform: rotate(360deg) scale(1.04);
          }
          50% {
            transform: rotate(180deg) scale(0.96);
          }
          100% {
            transform: rotate(0deg) scale(1.04);
          }
        }
        @keyframes siri-core-breathe {
          0%, 100% {
            transform: scale(0.92);
            opacity: 0.9;
          }
          50% {
            transform: scale(1.12);
            opacity: 1;
          }
        }
        @keyframes siri-aura-ripple {
          0% {
            transform: scale(0.85);
            opacity: 0.7;
          }
          100% {
            transform: scale(1.5);
            opacity: 0;
          }
        }
        @keyframes siri-shimmer-color {
          0% {
            filter: hue-rotate(0deg);
          }
          50% {
            filter: hue-rotate(25deg);
          }
          100% {
            filter: hue-rotate(0deg);
          }
        }
        .anim-siri-rotate {
          animation: siri-fluid-rotate ${isExcited ? "4s" : "9s"} cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .anim-siri-reverse {
          animation: siri-fluid-reverse ${isExcited ? "3.2s" : "7.5s"} cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .anim-siri-breathe {
          animation: siri-core-breathe ${isExcited ? "1.8s" : "3s"} ease-in-out infinite;
        }
        .anim-siri-ripple {
          animation: siri-aura-ripple 2.4s cubic-bezier(0, 0.2, 0.8, 1) infinite;
        }
        .anim-siri-shimmer {
          animation: siri-shimmer-color ${isExcited ? "4s" : "8s"} ease-in-out infinite;
        }
      `}</style>

      {/* 1. Diffuse Ambient Glow Aura */}
      <div
        className="absolute inset-0 rounded-full blur-xl transition-all duration-500 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(56,189,248,0.7) 0%, rgba(168,85,247,0.55) 45%, rgba(244,63,94,0.4) 75%, transparent 100%)",
          transform: isExcited ? "scale(1.45)" : "scale(1.1)",
          opacity: isExcited ? 0.95 : 0.65,
        }}
      />

      {/* 2. Concentric Energy Ripple Ring on Interaction / Active */}
      {isExcited && (
        <div
          className="absolute inset-0 rounded-full anim-siri-ripple pointer-events-none"
          style={{
            border: "1.5px solid rgba(56,189,248,0.7)",
            boxShadow: "0 0 24px rgba(168,85,247,0.5)",
          }}
        />
      )}

      {/* 3. Outer Apple Glass Rim */}
      <div
        className="absolute inset-0 rounded-full p-[1px] transition-all duration-300 pointer-events-none"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.9), rgba(56,189,248,0.6), rgba(236,72,153,0.5), rgba(99,102,241,0.7))",
          boxShadow: isExcited
            ? "0 0 25px rgba(56,189,248,0.6), 0 8px 32px rgba(15,23,42,0.18)"
            : "0 4px 20px rgba(15,23,42,0.12)",
        }}
      >
        <div className="w-full h-full rounded-full bg-slate-900/10 backdrop-blur-xs" />
      </div>

      {/* 4. Realistic Siri Fluid Sphere SVG */}
      <div className="relative w-full h-full rounded-full overflow-hidden shadow-xl">
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full anim-siri-shimmer"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Smooth Fluid Blur */}
            <filter id="siri-fluid-blur" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.8" result="blur" />
              <feColorMatrix
                type="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -5"
                result="blend"
              />
            </filter>

            {/* Base Radial Gradient - Soft Apple Dark-To-Deep Indigo */}
            <radialGradient id="siri-base-bg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="70%" stopColor="#090d16" />
              <stop offset="100%" stopColor="#030712" />
            </radialGradient>

            {/* Electric Cyan/Blue Wave */}
            <radialGradient id="siri-cyan" cx="30%" cy="32%" r="60%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="1" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#2563eb" stopOpacity="0.6" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            {/* Radiant Fuchsia/Magenta Wave */}
            <radialGradient id="siri-magenta" cx="72%" cy="65%" r="58%">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="1" />
              <stop offset="35%" stopColor="#d946ef" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#8b5cf6" stopOpacity="0.5" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            {/* Violet/Purple Ambient Wave */}
            <radialGradient id="siri-violet" cx="68%" cy="28%" r="55%">
              <stop offset="0%" stopColor="#c084fc" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#7c3aed" stopOpacity="0.8" />
              <stop offset="80%" stopColor="#1e1b4b" stopOpacity="0.3" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            {/* Iridescent Warm Amber/Gold Wave */}
            <radialGradient id="siri-amber" cx="28%" cy="70%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
              <stop offset="40%" stopColor="#fb923c" stopOpacity="0.75" />
              <stop offset="80%" stopColor="#be123c" stopOpacity="0.2" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            {/* Brilliant White-Blue Luminous Core */}
            <radialGradient id="siri-core-glow" cx="50%" cy="50%" r="35%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="25%" stopColor="#e0f2fe" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.75" />
              <stop offset="85%" stopColor="#38bdf8" stopOpacity="0.25" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>

            {/* Glass Surface Glare Highlight */}
            <linearGradient id="siri-specular" x1="10%" y1="5%" x2="90%" y2="95%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="20%" stopColor="#ffffff" stopOpacity="0.2" />
              <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#c084fc" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          {/* Spherical Base */}
          <circle cx="50" cy="50" r="48" fill="url(#siri-base-bg)" />

          {/* Primary Swirling Plasma Layer */}
          <g className="anim-siri-rotate origin-center" filter="url(#siri-fluid-blur)">
            <ellipse cx="40" cy="38" rx="34" ry="26" fill="url(#siri-cyan)" />
            <ellipse cx="62" cy="62" rx="32" ry="28" fill="url(#siri-magenta)" />
            <ellipse cx="64" cy="32" rx="28" ry="24" fill="url(#siri-violet)" />
            <ellipse cx="34" cy="64" rx="26" ry="22" fill="url(#siri-amber)" />
          </g>

          {/* Secondary Counter-Swirling Wave Layer (Fluid Organics) */}
          <g className="anim-siri-reverse origin-center mix-blend-screen opacity-90">
            <path
              d="M32,44 C42,24 64,28 70,42 C76,56 62,76 44,72 C26,68 22,54 32,44 Z"
              fill="url(#siri-cyan)"
            />
            <path
              d="M48,30 C64,42 66,62 52,68 C38,74 30,56 36,40 C42,28 44,24 48,30 Z"
              fill="url(#siri-magenta)"
            />
            <path
              d="M28,52 C36,68 56,66 64,54 C72,42 58,26 44,30 C30,34 22,42 28,52 Z"
              fill="url(#siri-amber)"
            />
          </g>

          {/* Fine Siri Sonic Energy Waves */}
          <g className="origin-center mix-blend-screen opacity-65">
            <ellipse
              cx="50"
              cy="50"
              rx="33"
              ry="27"
              stroke="#67e8f9"
              strokeWidth="1.2"
              strokeDasharray="6 8"
              className="anim-siri-rotate"
            />
            <ellipse
              cx="50"
              cy="50"
              rx="27"
              ry="32"
              stroke="#f472b6"
              strokeWidth="0.9"
              strokeDasharray="4 6"
              className="anim-siri-reverse"
            />
          </g>

          {/* Center Glowing White-Blue Luminous Core (Siri Core) */}
          <circle
            cx="50"
            cy="50"
            r="17"
            fill="url(#siri-core-glow)"
            className="anim-siri-breathe origin-center mix-blend-screen"
          />

          {/* 3D Glass Lens Specular Rim & Crescent Reflection */}
          <circle
            cx="50"
            cy="50"
            r="47.5"
            stroke="url(#siri-specular)"
            strokeWidth="1.8"
            fill="none"
          />

          {/* Top-Left Crisp Crescent Glass Highlight */}
          <path
            d="M20,24 A38,38 0 0,1 68,15"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M26,29 A36,36 0 0,1 56,19"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.45"
          />
        </svg>
      </div>

      {/* Online Pulse Dot */}
      <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-400 ring-2 ring-white shadow-xs" />
      </span>
    </div>
  );
}

export default LouraSiriOrb;
