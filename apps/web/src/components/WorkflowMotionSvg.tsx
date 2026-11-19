"use client";

import { useEffect, useRef, useState } from "react";

const STEPS = [
  {
    step: "1",
    label: "Connect",
    title: "Connect your tools",
    desc: "Link the apps you already use, like GitHub, Stripe, and Slack. It takes two clicks.",
    tools: ["GitHub", "Stripe", "Slack", "Google Drive"],
  },
  {
    step: "2",
    label: "Ask",
    title: "Ask for what you need",
    desc: "Tell Lloura what to do in plain words, like 'check our cash' or 'review this code'.",
    tools: ["Linear", "Figma", "Canva", "HubSpot"],
  },
  {
    step: "3",
    label: "Approve",
    title: "Give the green light",
    desc: "Lloura does the work. Big decisions like paying money or releasing code wait for your ok.",
    tools: ["Vercel", "Gmail", "X", "Notion"],
  },
];

export default function WorkflowMotionSvg() {
  const [activeStep, setActiveStep] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const dotsRef = useRef<SVGGElement | null>(null);
  const animFrameRef = useRef<number>(0);
  const mouseRef = useRef({ x: -9999, y: -9999, active: false });

  // Number of parallel ribbon wave curves
  const NUM_LINES = 14;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let isVisible = true;
    const startTime = performance.now();

    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        // Map to 0..900, 0..380 SVG coordinates
        mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 900;
        mouseRef.current.y = ((e.clientY - rect.top) / rect.height) * 380;
        mouseRef.current.active = true;
      } else {
        mouseRef.current.active = false;
      }
    };

    const handleMouseLeave = () => {
      mouseRef.current.active = false;
      mouseRef.current.x = -9999;
      mouseRef.current.y = -9999;
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    container.addEventListener("mouseleave", handleMouseLeave);

    // Dynamic wave points update loop
    const render = (now: number) => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const elapsed = (now - startTime) * 0.001;
      const t = prefersReducedMotion ? 0 : elapsed;

      const width = 900;
      const height = 380;
      const midY = height * 0.52;

      // Active step influences the focal energy
      const focalX = activeStep === 0 ? 180 : activeStep === 1 ? 450 : 720;

      for (let i = 0; i < NUM_LINES; i++) {
        const pathEl = pathRefs.current[i];
        if (!pathEl) continue;

        // Wave parameter offsets
        const lineOffset = (i - NUM_LINES / 2) * 9;
        const phaseShift = i * 0.18;
        const speed = 1.35 + i * 0.03;

        // Build smooth SVG cubic bezier or polyline path
        const pointsCount = 28;
        const dx = width / (pointsCount - 1);
        let d = "";

        for (let p = 0; p < pointsCount; p++) {
          const x = p * dx;

          // Harmonic multi-frequency waves
          const wave1 = Math.sin(x * 0.0065 + t * speed + phaseShift) * 44;
          const wave2 = Math.cos(x * 0.012 - t * 0.85 + phaseShift * 0.7) * 22;
          const wave3 = Math.sin((x - focalX) * 0.004 + t * 1.5) * 16;

          // Step focal energy boost
          const distToFocal = Math.abs(x - focalX);
          const focalBoost = Math.max(0, 1 - distToFocal / 260) * 18 * Math.sin(t * 3 + i * 0.2);

          // Interactive mouse repulsion / ripple
          let mouseDisplacement = 0;
          if (mouseRef.current.active) {
            const mDist = Math.hypot(x - mouseRef.current.x, midY - mouseRef.current.y);
            if (mDist < 160) {
              const force = (1 - mDist / 160) * 32;
              mouseDisplacement = Math.sin(mDist * 0.05 - t * 4) * force;
            }
          }

          const y = midY + lineOffset + wave1 + wave2 + wave3 + focalBoost + mouseDisplacement;

          if (p === 0) {
            d += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
          } else {
            // Cubic bezier smoothing
            const prevX = (p - 1) * dx;
            const cx1 = prevX + dx * 0.5;
            const cx2 = prevX + dx * 0.5;
            d += ` C ${cx1.toFixed(1)} ${y.toFixed(1)}, ${cx2.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
          }
        }

        pathEl.setAttribute("d", d);
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      observer.disconnect();
      window.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [activeStep]);

  return (
    <div className="w-full">
      {/* 3 Simple Interactive Step Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {STEPS.map((s, idx) => {
          const isActive = activeStep === idx;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => setActiveStep(idx)}
              className={`text-left p-6 transition-all duration-200 border-t-2 relative ${
                isActive
                  ? "bg-[#090909] border-t-[#2373F4] border-x border-b border-white/15"
                  : "bg-[#000000] border-t-white/20 border-x border-b border-white/5 hover:border-t-white/40 hover:bg-[#050505]"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span
                  className={`text-xs font-mono font-semibold tracking-wider ${
                    isActive ? "text-[#2373F4]" : "text-slate-500"
                  }`}
                >
                  STEP {s.step} · {s.label.toUpperCase()}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    isActive ? "bg-[#2373F4] animate-pulse" : "bg-white/20"
                  }`}
                />
              </div>

              <h3 className="text-lg font-medium text-white mb-2 leading-snug">
                {s.title}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                {s.desc}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/10">
                {s.tools.map((t) => (
                  <span
                    key={t}
                    className="inline-block px-2 py-0.5 text-[10px] font-mono text-slate-400 bg-white/[0.03] border border-white/10"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Animated Motion SVG Stage */}
      <div
        ref={containerRef}
        className="relative w-full border border-white/10 bg-[#000000] overflow-hidden select-none"
        style={{ minHeight: "360px" }}
      >
        {/* Terminal Header Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#060606]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="w-2.5 h-2.5 bg-white/20" />
            <span className="ml-2 font-mono text-[11px] text-slate-400">
              How it works
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="text-[#2373F4] animate-pulse">●</span>
            <span className="text-slate-300">
              {activeStep === 0 ? "Step 1: Your apps connected" : activeStep === 1 ? "Step 2: Doing the work" : "Step 3: Ready for your ok"}
            </span>
          </div>
        </div>

        {/* SVG Wave Ribbon Stage */}
        <div className="relative w-full h-[280px] sm:h-[320px] md:h-[380px] bg-[#000000]">
          <svg
            className="w-full h-full block"
            viewBox="0 0 900 380"
            preserveAspectRatio="xMidYMid meet"
            aria-label="Workflow animated motion SVG stream"
          >
            <defs>
              {/* Gradient for ribbon lines */}
              <linearGradient id="waveGradLight" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.04" />
                <stop offset="20%" stopColor="#2373F4" stopOpacity="0.35" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.7" />
                <stop offset="80%" stopColor="#2373F4" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
              </linearGradient>

              <linearGradient id="waveGradBlue" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2373F4" stopOpacity="0.05" />
                <stop offset="50%" stopColor="#2373F4" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#2373F4" stopOpacity="0.05" />
              </linearGradient>

              {/* Radial glow filter */}
              <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Background Grid Pattern (Monochrome Swiss Matrix) */}
            <g opacity="0.12">
              {Array.from({ length: 19 }).map((_, i) => (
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
                  x2="900"
                  y2={i * 45}
                  stroke="#ffffff"
                  strokeWidth="0.5"
                  strokeDasharray="2 4"
                />
              ))}
            </g>

            {/* 14 Harmonic Ribbon Wave Lines */}
            <g>
              {Array.from({ length: NUM_LINES }).map((_, i) => {
                const isCenter = Math.abs(i - NUM_LINES / 2) <= 1;
                const strokeColor = isCenter ? "url(#waveGradBlue)" : "url(#waveGradLight)";
                const strokeOpacity = 0.2 + (1 - Math.abs(i - NUM_LINES / 2) / (NUM_LINES / 2)) * 0.7;
                const strokeWidth = isCenter ? 1.75 : 1;

                return (
                  <path
                    key={`wave-${i}`}
                    ref={(el) => {
                      pathRefs.current[i] = el;
                    }}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeOpacity={strokeOpacity}
                  />
                );
              })}
            </g>

            {/* Traveling Flow Pulse Particles (SVG Animated) */}
            <g ref={dotsRef}>
              {[120, 240, 360, 480, 600, 720, 840].map((cx, idx) => (
                <circle
                  key={`p-${idx}`}
                  cx={cx}
                  cy="190"
                  r={idx % 2 === 0 ? "2.5" : "1.8"}
                  fill="#ffffff"
                  filter="url(#glowFilter)"
                  className="animate-pulse"
                  style={{
                    animationDuration: `${2 + (idx % 3) * 0.7}s`,
                    animationDelay: `${idx * 0.3}s`,
                  }}
                />
              ))}
            </g>

            {/* Three Milestone Beacon Nodes */}
            {/* Stage 1 Beacon: Connect */}
            <g
              transform="translate(180, 190)"
              className="cursor-pointer"
              onClick={() => setActiveStep(0)}
            >
              <circle
                r="26"
                fill="#2373F4"
                fillOpacity={activeStep === 0 ? "0.15" : "0.04"}
                stroke="#2373F4"
                strokeWidth="1"
                strokeDasharray="3 3"
                className={activeStep === 0 ? "animate-spin" : ""}
                style={{ animationDuration: "12s" }}
              />
              <circle
                r="7"
                fill="#000000"
                stroke={activeStep === 0 ? "#2373F4" : "#ffffff"}
                strokeWidth="2"
              />
              <circle
                r="3"
                fill={activeStep === 0 ? "#2373F4" : "#ffffff"}
              />
              <rect
                x="-46"
                y="-48"
                width="92"
                height="32"
                rx="4"
                fill="#000000"
                fillOpacity="0.85"
                stroke="#ffffff"
                strokeOpacity="0.1"
                strokeWidth="0.5"
              />
              <text
                y="-33"
                textAnchor="middle"
                fill={activeStep === 0 ? "#2373F4" : "#888888"}
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                1. CONNECT
              </text>
              <text
                y="-20"
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="sans-serif"
              >
                Your tools
              </text>
            </g>

            {/* Connector Line 1 to 2 */}
            <line
              x1="210"
              y1="190"
              x2="420"
              y2="190"
              stroke="#2373F4"
              strokeWidth="1"
              strokeDasharray="4 4"
              strokeOpacity="0.4"
            />

            {/* Stage 2 Beacon: Coordinate */}
            <g
              transform="translate(450, 190)"
              className="cursor-pointer"
              onClick={() => setActiveStep(1)}
            >
              <circle
                r="28"
                fill="#2373F4"
                fillOpacity={activeStep === 1 ? "0.2" : "0.04"}
                stroke="#2373F4"
                strokeWidth="1"
                strokeDasharray="3 3"
                className={activeStep === 1 ? "animate-spin" : ""}
                style={{ animationDuration: "10s" }}
              />
              <circle
                r="8"
                fill="#000000"
                stroke={activeStep === 1 ? "#2373F4" : "#ffffff"}
                strokeWidth="2"
              />
              <circle
                r="3.5"
                fill={activeStep === 1 ? "#2373F4" : "#ffffff"}
              />
              <rect
                x="-46"
                y="-48"
                width="92"
                height="32"
                rx="4"
                fill="#000000"
                fillOpacity="0.85"
                stroke="#ffffff"
                strokeOpacity="0.1"
                strokeWidth="0.5"
              />
              <text
                y="-33"
                textAnchor="middle"
                fill={activeStep === 1 ? "#2373F4" : "#888888"}
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                2. ASK
              </text>
              <text
                y="-20"
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="sans-serif"
              >
                What you need
              </text>
            </g>

            {/* Connector Line 2 to 3 */}
            <line
              x1="480"
              y1="190"
              x2="690"
              y2="190"
              stroke="#2373F4"
              strokeWidth="1"
              strokeDasharray="4 4"
              strokeOpacity="0.4"
            />

            {/* Stage 3 Beacon: Approve */}
            <g
              transform="translate(720, 190)"
              className="cursor-pointer"
              onClick={() => setActiveStep(2)}
            >
              <circle
                r="26"
                fill="#2373F4"
                fillOpacity={activeStep === 2 ? "0.2" : "0.04"}
                stroke="#2373F4"
                strokeWidth="1"
                strokeDasharray="3 3"
                className={activeStep === 2 ? "animate-spin" : ""}
                style={{ animationDuration: "12s" }}
              />
              <circle
                r="7"
                fill="#000000"
                stroke={activeStep === 2 ? "#2373F4" : "#ffffff"}
                strokeWidth="2"
              />
              <circle
                r="3"
                fill={activeStep === 2 ? "#2373F4" : "#ffffff"}
              />
              <rect
                x="-46"
                y="-48"
                width="92"
                height="32"
                rx="4"
                fill="#000000"
                fillOpacity="0.85"
                stroke="#ffffff"
                strokeOpacity="0.1"
                strokeWidth="0.5"
              />
              <text
                y="-33"
                textAnchor="middle"
                fill={activeStep === 2 ? "#2373F4" : "#888888"}
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                3. APPROVE
              </text>
              <text
                y="-20"
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="sans-serif"
              >
                You decide
              </text>
            </g>
          </svg>

          {/* Bottom Live Status Caption */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-slate-400 border-t border-white/5 pt-2">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#2373F4] rounded-full" />
              <span>Click any step to see it in action</span>
            </span>
            <span className="text-slate-500 hidden sm:inline">
              Nothing happens without your say-so
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

