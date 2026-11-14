"use client";

import { useEffect, useRef } from "react";

export default function HeroMatrixWaveRibbon() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Mouse tracking for hover interaction
    const mouse = {
      x: -9999,
      y: -9999,
      targetX: -9999,
      targetY: -9999,
      active: false,
    };

    // Accessibility check
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // High-DPI canvas resize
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

    // Pause when hero is out of view
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    // Grid Dimensions for 3D Ribbon Mesh
    const numLength = 95; // Number of slices along the ribbon curve
    const numWidth = 42;  // Number of particle columns across the ribbon width

    // Perspective Projection setup
    const fov = 650;
    const cameraZ = 500;

    const startTime = performance.now();

    const render = (now: number) => {
      if (!isVisible) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const elapsed = (now - startTime) * 0.001;
      const t = prefersReducedMotion ? 0 : elapsed;

      // Smooth mouse interpolation
      if (mouse.active) {
        mouse.x += (mouse.targetX - mouse.x) * 0.12;
        mouse.y += (mouse.targetY - mouse.y) * 0.12;
      } else {
        mouse.x += (-9999 - mouse.x) * 0.12;
        mouse.y += (-9999 - mouse.y) * 0.12;
      }

      // Clear canvas with pitch black
      ctx.clearRect(0, 0, width, height);

      // Ribbon spatial bounding: anchored to the right half on desktop
      const isMobile = width < 768;
      const originX = isMobile ? width * 0.15 : width * 0.38;
      const spanX = isMobile ? width * 0.85 : width * 0.65;
      const centerY = height * 0.48;

      // Sweeping wave motion: oscillates back and forth (left to right, right to left)
      const sweepT = t * 0.9;
      const sweepX = Math.sin(sweepT) * 0.45 + 0.5; // normalized [0.05, 0.95]

      // Particles list to sort by depth (Painter's algorithm: back-to-front)
      type Particle = {
        px: number;
        py: number;
        size: number;
        alpha: number;
        depth: number;
      };
      const particles: Particle[] = [];

      // Calculate 3D Ribbon Grid
      for (let i = 0; i < numLength; i++) {
        // u along ribbon curve [0, 1]
        const u = i / (numLength - 1);

        // Centerline curve in 3D
        const curveX = originX + u * spanX + Math.sin(u * Math.PI) * (width * 0.04);
        const curveY =
          centerY +
          Math.sin(u * 3.8 + t * 0.75) * (height * 0.18) +
          Math.cos(u * 2.2 - t * 0.5) * (height * 0.08);
        const curveZ =
          Math.cos(u * 3.2 + t * 0.65) * 160 +
          Math.sin(u * 1.5 - t * 0.4) * 80;

        // Ribbon width envelope: wide in the middle, gracefully tapered at both ends
        const widthEnvelope = Math.pow(Math.sin(u * Math.PI), 0.65);
        const ribbonHalfWidth = (isMobile ? 120 : 210) * widthEnvelope;

        // Dynamic 3D twist angle of the ribbon along its trajectory
        const twistAngle =
          u * 3.14 +
          Math.sin(u * 2.6 + t * 0.8) * 0.9 +
          t * 0.35;
        const cosTwist = Math.cos(twistAngle);
        const sinTwist = Math.sin(twistAngle);

        // Sweeping wave pulse factor at this slice
        const distToSweep = Math.abs(u - sweepX);
        const sweepPulse = Math.exp(-(distToSweep * distToSweep) / 0.035);

        for (let j = 0; j < numWidth; j++) {
          // v across ribbon width [-1, 1]
          const v = (j / (numWidth - 1)) * 2 - 1;

          // High-frequency undulation ripples traveling across the surface
          const ripple1 = Math.sin(u * 12 - t * 2.2 + v * 3) * 14;
          const ripple2 = Math.cos(u * 7 + v * 5 + t * 1.4) * 10;
          const ripple3 = sweepPulse * Math.sin(v * Math.PI * 2 + t * 3.5) * 22;
          const totalRipple = ripple1 + ripple2 + ripple3;

          // 3D coordinate on ribbon surface:
          // Centerline + cross-ribbon vector (rotated by twist) + normal undulation
          const crossDist = v * ribbonHalfWidth;
          const x3d = curveX;
          const y3d = curveY + crossDist * cosTwist + totalRipple * sinTwist;
          const z3d = curveZ + crossDist * sinTwist - totalRipple * cosTwist;

          // 3D Perspective Projection
          const zTotal = cameraZ + z3d;
          if (zTotal <= 50) continue; // behind camera
          const scale = fov / zTotal;

          let px = (x3d - width * 0.5) * scale + width * 0.5;
          let py = (y3d - height * 0.5) * scale + height * 0.5;

          // Interactive Mouse Hover Ripple
          const dx = px - mouse.x;
          const dy = py - mouse.y;
          const distToMouse = Math.hypot(dx, dy);
          const hoverRadius = 140;

          let hoverBoost = 0;
          if (distToMouse < hoverRadius && mouse.active) {
            const hoverFactor = Math.pow(1 - distToMouse / hoverRadius, 1.8);
            hoverBoost = hoverFactor;
            // Displace particle away from cursor slightly for 3D tactile push
            px += (dx / Math.max(distToMouse, 1)) * hoverFactor * 16;
            py += (dy / Math.max(distToMouse, 1)) * hoverFactor * 16;
          }

          // Shading: calculate brightness based on depth, surface curvature, and sweep pulse
          // Normalized depth [0, 1]
          const normDepth = Math.max(0, Math.min(1, (z3d + 200) / 400));
          
          // Crest brightness: particles facing forward in 3D are brightest
          const facingBrightness = Math.abs(cosTwist);
          const baseAlpha = 0.12 + normDepth * 0.35 + facingBrightness * 0.38 + sweepPulse * 0.3;
          const finalAlpha = Math.min(0.95, baseAlpha + hoverBoost * 0.65);

          // Particle size: closer particles are larger (1.1px to 2.8px)
          const baseSize = (1.1 + normDepth * 1.3) * scale * 1.1;
          const finalSize = Math.max(0.8, Math.min(3.5, baseSize + hoverBoost * 1.5));

          particles.push({
            px,
            py,
            size: finalSize,
            alpha: finalAlpha,
            depth: z3d,
          });
        }
      }

      // Sort back-to-front by depth for authentic 3D layering
      particles.sort((a, b) => a.depth - b.depth);

      // Render all matrix particles (Black & White Matrix dots)
      for (let p = 0; p < particles.length; p++) {
        const pt = particles[p];
        const s = pt.size;

        // Draw crisp monochrome matrix square dot
        if (pt.alpha > 0.6) {
          ctx.fillStyle = `rgba(255, 255, 255, ${pt.alpha})`;
        } else {
          ctx.fillStyle = `rgba(215, 220, 230, ${pt.alpha})`;
        }

        ctx.fillRect(pt.px - s * 0.5, pt.py - s * 0.5, s, s);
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
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* 3D Parametric Wave Ribbon Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ background: "transparent" }}
      />

      {/* Layering & Gradient Masks:
          - Left: Pure pitch black feather mask so text has 100% contrast
          - Top & Bottom: Seamless fade into #000000
          - Right: Soft edge vignette
      */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to right, #000000 0%, #000000 32%, rgba(0, 0, 0, 0.7) 48%, transparent 68%), linear-gradient(to bottom, #000000 0%, transparent 12%, transparent 88%, #000000 100%)",
        }}
      />
    </div>
  );
}

