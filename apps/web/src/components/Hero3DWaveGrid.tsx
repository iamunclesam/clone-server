"use client";

import { useEffect, useRef } from "react";

export default function Hero3DWaveGrid() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Interactive mouse coordinates
    const mouse = {
      x: -9999,
      y: -9999,
      targetX: -9999,
      targetY: -9999,
      active: false,
    };

    // Check prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Handle high-DPI resize
    const handleResize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Mouse tracking for hover effect
    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.targetX = e.clientX - rect.left;
      mouse.targetY = e.clientY - rect.top;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.targetX = -9999;
      mouse.targetY = -9999;
      mouse.active = false;
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mouseleave", handleMouseLeave, { passive: true });

    // Pause when hero is scrolled out of view
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    // 3D Matrix Grid Parameters
    // Denser, layered on the right half
    const cols = 26;
    const rows = 18;
    const cellWidth = 44;
    const cellDepth = 36;
    const maxWaveLift = 40; // Elevation from wave

    // 3D Perspective Projection anchored towards the right
    const project = (x: number, y: number, z: number) => {
      // Anchor vanishing center to the right half on desktop
      const cx = width > 1024 ? width * 0.72 : width * 0.58;
      const cy = height * 0.54;

      const fov = 750;
      const pitch = 58 * (Math.PI / 180);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      // Pitch tilt
      const yRot = y * cosP - z * sinP;
      const zDist = y * sinP + z * cosP + 520;

      const scale = fov / Math.max(fov + zDist, 80);
      return {
        px: cx + x * scale,
        py: cy + yRot * scale,
        scale,
      };
    };

    let startTime = performance.now();

    const render = (now: number) => {
      if (!isVisible) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const elapsed = (now - startTime) * 0.001;
      const t = prefersReducedMotion ? 0 : elapsed;

      // Smoothly lerp mouse coordinates
      if (mouse.active) {
        mouse.x += (mouse.targetX - mouse.x) * 0.15;
        mouse.y += (mouse.targetY - mouse.y) * 0.15;
      } else {
        mouse.x += (-9999 - mouse.x) * 0.15;
        mouse.y += (-9999 - mouse.y) * 0.15;
      }

      // Clear canvas with pitch black
      ctx.clearRect(0, 0, width, height);

      // Sweeping wave: moves smoothly left-to-right, then right-to-left
      const waveSpeed = 0.85;
      const waveX = Math.sin(t * waveSpeed) * 0.44;

      // Secondary undulating pulse
      const pulseT = t * 2.4;

      const gridW = (cols - 1) * cellWidth;
      const gridD = (rows - 1) * cellDepth;
      const halfW = gridW * 0.5;
      const halfD = gridD * 0.5;

      // Render back-to-front for proper 3D occlusion
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const normX = c / (cols - 1) - 0.5;
          const normY = r / (rows - 1) - 0.5;

          // Wave distance
          const distToWave = normX - waveX;
          const sigma = 0.15;
          const gaussian = Math.exp(-(distToWave * distToWave) / (2 * sigma * sigma));
          const ripple = Math.sin(distToWave * 16 - pulseT);
          const waveIntensity = Math.max(0, gaussian * (0.65 + 0.35 * ripple));
          const rowHarmonic = Math.cos(normY * Math.PI * 0.75);
          const waveElevation = waveIntensity * rowHarmonic * maxWaveLift;

          // Corner points in 3D ground plane
          const x0 = c * cellWidth - halfW;
          const x1 = (c + 1) * cellWidth - halfW;
          const y0 = r * cellDepth - halfD;
          const y1 = (r + 1) * cellDepth - halfD;
          const midX = (x0 + x1) * 0.5;
          const midY = (y0 + y1) * 0.5;

          // Estimate projected center for mouse hover proximity
          const centerProj = project(midX, midY, waveElevation);
          const distToMouse = Math.hypot(centerProj.px - mouse.x, centerProj.py - mouse.y);

          // Interactive Hover Effect
          const hoverRadius = 140;
          let hoverLift = 0;
          let hoverFactor = 0;
          if (distToMouse < hoverRadius) {
            hoverFactor = Math.pow(1 - distToMouse / hoverRadius, 1.6);
            hoverLift = hoverFactor * 32; // Elevates up to 32px on hover
          }

          const totalElevation = waveElevation + hoverLift;
          const isElevated = totalElevation > 2.0;
          const alpha = Math.min(totalElevation / (maxWaveLift + 32), 1);

          // Projected corners with total elevation
          const p00 = project(x0, y0, totalElevation);
          const p10 = project(x1, y0, totalElevation);
          const p11 = project(x1, y1, totalElevation);
          const p01 = project(x0, y1, totalElevation);

          if (isElevated) {
            // Ground corners for 3D extrusion sides
            const b11 = project(x1, y1, 0);
            const b01 = project(x0, y1, 0);
            const b10 = project(x1, y0, 0);

            // 1. Draw Front 3D Face (Black & White Matrix Shading)
            ctx.beginPath();
            ctx.moveTo(p01.px, p01.py);
            ctx.lineTo(p11.px, p11.py);
            ctx.lineTo(b11.px, b11.py);
            ctx.lineTo(b01.px, b01.py);
            ctx.closePath();
            // Monochromatic dark extrusion fill
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.05 + hoverFactor * 0.08})`;
            ctx.fill();
            // Thin white wireframe rule
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.25 + hoverFactor * 0.4})`;
            ctx.lineWidth = 1;
            ctx.stroke();

            // 2. Draw Right 3D Face if visible
            if (p11.px > p10.px) {
              ctx.beginPath();
              ctx.moveTo(p10.px, p10.py);
              ctx.lineTo(p11.px, p11.py);
              ctx.lineTo(b11.px, b11.py);
              ctx.lineTo(b10.px, b10.py);
              ctx.closePath();
              ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.07 + hoverFactor * 0.1})`;
              ctx.fill();
              ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.3 + hoverFactor * 0.45})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }

            // 3. Draw Top Elevated Matrix Face (Black & White)
            ctx.beginPath();
            ctx.moveTo(p00.px, p00.py);
            ctx.lineTo(p10.px, p10.py);
            ctx.lineTo(p11.px, p11.py);
            ctx.lineTo(p01.px, p01.py);
            ctx.closePath();

            // Translucent monochrome top fill
            const topFillAlpha = alpha * 0.16 + hoverFactor * 0.25;
            ctx.fillStyle = `rgba(255, 255, 255, ${topFillAlpha})`;
            ctx.fill();

            // Sharp crisp white stroke on active pulsing / hovered tiles
            if (hoverFactor > 0.4 || alpha > 0.65) {
              ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
              ctx.lineWidth = 1.35;
            } else {
              ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.6 + 0.15})`;
              ctx.lineWidth = 1;
            }
            ctx.stroke();

            // Matrix Hover Micro-Glyph / Crosshair on directly hovered tiles
            if (hoverFactor > 0.35) {
              const midPx = (p00.px + p11.px) * 0.5;
              const midPy = (p00.py + p11.py) * 0.5;
              ctx.beginPath();
              // Small matrix '+' tick
              ctx.moveTo(midPx - 3, midPy);
              ctx.lineTo(midPx + 3, midPy);
              ctx.moveTo(midPx, midPy - 3);
              ctx.lineTo(midPx, midPy + 3);
              ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          } else {
            // Resting flat matrix grid (Clean, razor-sharp Swiss lines on pitch black)
            ctx.beginPath();
            ctx.moveTo(p00.px, p00.py);
            ctx.lineTo(p10.px, p10.py);
            ctx.lineTo(p11.px, p11.py);
            ctx.lineTo(p01.px, p01.py);
            ctx.closePath();

            ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }

      // Matrix intersection dots & crosshairs (Black and White)
      for (let r = 0; r < rows; r += 2) {
        for (let c = 0; c < cols; c += 2) {
          const normX = c / (cols - 1) - 0.5;
          const normY = r / (rows - 1) - 0.5;
          const distToWave = normX - waveX;
          const gaussian = Math.exp(-(distToWave * distToWave) / (2 * 0.15 * 0.15));
          const waveElevation = gaussian * Math.cos(normY * Math.PI * 0.75) * maxWaveLift;

          const x = c * cellWidth - halfW;
          const y = r * cellDepth - halfD;

          const testP = project(x, y, waveElevation);
          const distM = Math.hypot(testP.px - mouse.x, testP.py - mouse.y);
          const hoverL = distM < 140 ? Math.pow(1 - distM / 140, 1.6) * 32 : 0;
          const totalElev = waveElevation + hoverL;

          const p = project(x, y, totalElev);

          const dotAlpha = totalElev > 2 ? Math.min(totalElev / (maxWaveLift + 32), 1) : 0.08;

          ctx.beginPath();
          ctx.arc(p.px, p.py, totalElev > 6 ? 1.6 : 1, 0, Math.PI * 2);
          ctx.fillStyle = totalElev > 12 ? `rgba(255, 255, 255, ${dotAlpha * 0.95})` : `rgba(255, 255, 255, ${dotAlpha * 0.4})`;
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* 3D Wave Matrix Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ background: "transparent" }}
      />

      {/* Layered Mask: Pitch Black on the left for text readability, blending smoothly into the right Matrix */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to right, #000000 0%, #000000 35%, rgba(0, 0, 0, 0.75) 55%, transparent 80%), radial-gradient(circle at 75% 50%, transparent 35%, rgba(0, 0, 0, 0.5) 75%, #000000 98%), linear-gradient(to bottom, #000000 0%, transparent 15%, transparent 85%, #000000 100%)",
        }}
      />
    </div>
  );
}
