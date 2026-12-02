// Deterministic 60fps Canvas2D Engine for Lloura Motion Film
// Renders: Swiss Architectural Grid, 3D Parametric Matrix Wave Ribbon,
// Gravity Spark & Shockwave, Harmonic Workflow Curves, Constellation Beams,
// and Volumetric Security Radar Shield.

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);

export const easeOutExpo = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutExpo = (t) =>
  t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
export const easeOutQuart = (t) => 1 - Math.pow(1 - clamp(t), 4);
export const easeInOutQuart = (t) => {
  t = clamp(t);
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
};
export const easeOutBack = (t, s = 1.45) => {
  t = clamp(t);
  return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};
export const smoothstep = (a, b, x) => {
  const t = invLerp(a, b, x);
  return t * t * (3 - 2 * t);
};

// Deterministic PRNG for particles
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rand = seededRandom(20261130);
const AMBIENT_MOTES = Array.from({ length: 85 }, () => ({
  x: rand() * 1920,
  y: rand() * 1080,
  vx: (rand() - 0.5) * 18,
  vy: -8 - rand() * 16,
  r: 0.8 + rand() * 1.9,
  phase: rand() * Math.PI * 2,
  blue: rand() > 0.62,
}));

const CHAOS_PARTICLES = Array.from({ length: 140 }, (_, i) => {
  const angle = (i / 140) * Math.PI * 2 + rand() * 0.4;
  const dist = 160 + rand() * 760;
  return {
    angle,
    dist,
    speed: (rand() - 0.5) * 1.8,
    size: 1.5 + rand() * 3.5,
    hue: rand() > 0.72 ? '#2373F4' : rand() > 0.85 ? '#F2F7A0' : '#ffffff',
  };
});

export function renderCanvas(ctx, t, W = 1920, H = 1080) {
  // Pure pitch black canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient Lloura Blue volumetric atmosphere depending on act
  drawAtmosphericGlow(ctx, t, W, H);

  // Swiss Architectural Blueprint Grid (continuous with gentle parallax)
  drawSwissGrid(ctx, t, W, H);

  // Floating subtle telemetry dust motes
  drawAmbientMotes(ctx, t, W, H);

  // ACT 1 (0.0 - 5.6s): Chaos Implosion -> Spark -> 3D Matrix Wave Ribbon (right side)
  if (t < 6.0) {
    drawAct1Canvas(ctx, t, W, H);
  }

  // ACT 3 (10.8 - 18.2s): 14-Line Harmonic Workflow Wave Ribbon + Racing Packets
  if (t >= 10.8 && t <= 18.4) {
    drawAct3HarmonicWaves(ctx, t, W, H);
  }

  // ACT 4 (21.4 - 24.5s): Confirmation Shockwave upon Founder Gate tap
  if (t >= 21.4 && t <= 24.5) {
    drawAct4ApprovalBurst(ctx, t, W, H);
  }

  // ACT 5 (24.2 - 30.4s): Orbital Integration Constellation Rings & Photon Pulses
  if (t >= 24.2 && t <= 30.4) {
    drawAct5Constellation(ctx, t, W, H);
  }

  // ACT 6 (29.4 - 35.4s): Volumetric Security Radar Shield + Data Streams
  if (t >= 29.4 && t <= 35.4) {
    drawAct6SecurityRadar(ctx, t, W, H);
  }

  // ACT 7 (34.4 - 40.0s): Full-Bleed Iconic 3D Parametric Matrix Wave Ribbon Finale
  if (t >= 34.4) {
    const enter = smoothstep(34.4, 35.6, t);
    const exit = 1 - smoothstep(39.0, 40.0, t);
    draw3DMatrixRibbon(ctx, t, W, H, {
      originX: W * 0.04,
      spanX: W * 0.92,
      centerY: H * 0.54,
      halfWidth: 255,
      alphaScale: enter * exit * 0.88,
      blueTint: 0.55,
      goldSpark: 0.35,
      maskLeft: false,
    });
  }

  // Crisp subtle edge vignette for theatrical focus
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.32, W * 0.5, H * 0.5, W * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function drawAtmosphericGlow(ctx, t, W, H) {
  let gx = W * 0.5;
  let gy = H * 0.5;
  let radius = 640;
  let alpha = 0.14;
  let color = '35, 115, 244';

  if (t < 5.4) {
    gx = lerp(W * 0.5, W * 0.72, smoothstep(2.6, 4.2, t));
    gy = H * 0.48;
    radius = 740;
    alpha = 0.16 * smoothstep(1.8, 3.2, t);
  } else if (t < 11.2) {
    gx = W * 0.5;
    gy = H * 0.18;
    radius = 850;
    alpha = 0.11;
  } else if (t < 17.6) {
    gx = W * 0.5;
    gy = H * 0.44;
    radius = 780;
    alpha = 0.17;
  } else if (t < 24.8) {
    gx = W * 0.65;
    gy = H * 0.65;
    radius = 720;
    if (t >= 21.6) {
      color = '74, 222, 128';
      alpha = lerp(0.22, 0.12, smoothstep(21.6, 23.6, t));
    } else if (t >= 19.6) {
      color = '251, 191, 36';
      alpha = 0.13 + Math.sin(t * 6) * 0.03;
    } else {
      alpha = 0.12;
    }
  } else if (t < 29.8) {
    gx = W * 0.5;
    gy = H * 0.5;
    radius = 700;
    alpha = 0.2;
  } else if (t < 34.8) {
    gx = W * 0.5;
    gy = H * 0.45;
    radius = 660;
    alpha = 0.22;
  } else {
    gx = W * 0.5;
    gy = H * 0.5;
    radius = 860;
    alpha = 0.24 * (1 - smoothstep(39.0, 40.0, t));
  }

  const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(0.5, `rgba(${color}, ${alpha * 0.35})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawSwissGrid(ctx, t, W, H) {
  const step = 120;
  const shiftX = ((t * 9) % step);
  const shiftY = ((t * 5) % step);
  const gridAlpha = 0.048 * smoothstep(0.0, 0.8, t) * (1 - smoothstep(39.1, 40.0, t));

  ctx.save();
  ctx.strokeStyle = `rgba(255, 255, 255, ${gridAlpha})`;
  ctx.lineWidth = 1;

  ctx.beginPath();
  for (let x = -step + shiftX; x <= W + step; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = -step + shiftY; y <= H + step; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Subtle Swiss intersection crosshairs
  ctx.strokeStyle = `rgba(35, 115, 244, ${gridAlpha * 3.1})`;
  ctx.beginPath();
  for (let x = -step + shiftX; x <= W + step; x += step * 2) {
    for (let y = -step + shiftY; y <= H + step; y += step * 2) {
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawAmbientMotes(ctx, t, W, H) {
  const fade = smoothstep(0.4, 1.5, t) * (1 - smoothstep(38.8, 40.0, t));
  if (fade <= 0.01) return;
  ctx.save();
  for (const m of AMBIENT_MOTES) {
    const x = ((m.x + m.vx * t) % W + W) % W;
    const y = ((m.y + m.vy * t) % H + H) % H;
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.phase));
    const a = 0.24 * pulse * fade;
    ctx.fillStyle = m.blue ? `rgba(35, 115, 244, ${a * 1.4})` : `rgba(255, 255, 255, ${a})`;
    ctx.fillRect(x - m.r, y - m.r, m.r * 2, m.r * 2);
  }
  ctx.restore();
}

function drawAct1Canvas(ctx, t, W, H) {
  const cx = W * 0.5;
  const cy = H * 0.5;

  // Phase 1a (0.0 - 2.35s): Chaos particles orbiting -> snapping inward at 2.05s
  if (t < 3.4) {
    const implode = easeInOutExpo(invLerp(1.95, 2.55, t));
    const fadeOut = 1 - smoothstep(2.55, 3.25, t);
    ctx.save();
    for (const p of CHAOS_PARTICLES) {
      const ang = p.angle + t * p.speed + implode * 2.4;
      const dist = p.dist * (1 - implode * 0.96);
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.68;
      ctx.fillStyle = p.hue;
      ctx.globalAlpha = 0.55 * smoothstep(0.1, 0.7, t) * fadeOut;
      ctx.fillRect(px - p.size * 0.5, py - p.size * 0.5, p.size, p.size);
    }
    ctx.restore();
  }

  // Phase 1b (2.45 - 3.9s): Luminous Precision Spark & Shockwave Rings
  if (t >= 2.4 && t <= 4.3) {
    const p = invLerp(2.45, 3.85, t);
    const r1 = easeOutExpo(p) * 980;
    const r2 = easeOutExpo(clamp((p - 0.08) / 0.92)) * 780;
    const a1 = (1 - p) * 0.75;
    const a2 = (1 - clamp((p - 0.08) / 0.92)) * 0.45;

    ctx.save();
    if (a1 > 0.01) {
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(35, 115, 244, ${a1})`;
      ctx.lineWidth = 3 * (1 - p) + 0.8;
      ctx.stroke();
    }
    if (a2 > 0.01) {
      ctx.beginPath();
      ctx.arc(cx, cy, r2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(242, 247, 160, ${a2})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Core flash
    const flash = Math.exp(-Math.pow((t - 2.55) / 0.22, 2));
    if (flash > 0.02) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 260 * flash + 40);
      g.addColorStop(0, `rgba(255, 255, 255, ${flash * 0.9})`);
      g.addColorStop(0.28, `rgba(242, 247, 160, ${flash * 0.6})`);
      g.addColorStop(0.6, `rgba(35, 115, 244, ${flash * 0.35})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // Phase 1c (2.6 - 5.8s): Lloura Signature 3D Parametric Matrix Wave Ribbon on right half
  if (t >= 2.55) {
    const enter = smoothstep(2.55, 3.6, t);
    const exit = 1 - smoothstep(5.0, 5.75, t);
    draw3DMatrixRibbon(ctx, t, W, H, {
      originX: W * 0.45,
      spanX: W * 0.60,
      centerY: H * 0.56,
      halfWidth: 250,
      alphaScale: enter * exit,
      blueTint: 0.52,
      goldSpark: 0.30,
      maskLeft: true,
    });
  }
}

export function draw3DMatrixRibbon(ctx, t, W, H, opts) {
  const {
    originX,
    spanX,
    centerY,
    halfWidth,
    alphaScale,
    blueTint = 0.45,
    goldSpark = 0.25,
    maskLeft = true,
  } = opts;
  if (alphaScale <= 0.01) return;

  const numLength = 92;
  const numWidth = 38;
  const fov = 720;
  const cameraZ = 520;
  const sweepX = Math.sin(t * 0.95) * 0.45 + 0.5;

  const particles = [];

  for (let i = 0; i < numLength; i++) {
    const u = i / (numLength - 1);
    const curveX = originX + u * spanX + Math.sin(u * Math.PI) * (W * 0.035);
    const curveY =
      centerY +
      Math.sin(u * 3.8 + t * 0.85) * (H * 0.17) +
      Math.cos(u * 2.2 - t * 0.55) * (H * 0.075);
    const curveZ =
      Math.cos(u * 3.2 + t * 0.72) * 165 +
      Math.sin(u * 1.5 - t * 0.45) * 85;

    const widthEnvelope = Math.pow(Math.sin(u * Math.PI), 0.62);
    const ribbonHalfWidth = halfWidth * widthEnvelope;
    const twistAngle = u * 3.14 + Math.sin(u * 2.6 + t * 0.85) * 0.9 + t * 0.4;
    const cosTwist = Math.cos(twistAngle);
    const sinTwist = Math.sin(twistAngle);

    const distToSweep = Math.abs(u - sweepX);
    const sweepPulse = Math.exp(-(distToSweep * distToSweep) / 0.032);

    for (let j = 0; j < numWidth; j++) {
      const v = (j / (numWidth - 1)) * 2 - 1;
      const ripple1 = Math.sin(u * 12 - t * 2.4 + v * 3) * 15;
      const ripple2 = Math.cos(u * 7 + v * 5 + t * 1.5) * 10;
      const ripple3 = sweepPulse * Math.sin(v * Math.PI * 2 + t * 3.6) * 24;
      const totalRipple = ripple1 + ripple2 + ripple3;

      const crossDist = v * ribbonHalfWidth;
      const x3d = curveX;
      const y3d = curveY + crossDist * cosTwist + totalRipple * sinTwist;
      const z3d = curveZ + crossDist * sinTwist - totalRipple * cosTwist;

      const zTotal = cameraZ + z3d;
      if (zTotal <= 60) continue;
      const scale = fov / zTotal;

      const px = (x3d - W * 0.5) * scale + W * 0.5;
      const py = (y3d - H * 0.5) * scale + H * 0.5;

      const normDepth = clamp((z3d + 200) / 400);
      const facingBrightness = Math.abs(cosTwist);
      const baseAlpha = 0.14 + normDepth * 0.36 + facingBrightness * 0.36 + sweepPulse * 0.35;
      const finalAlpha = Math.min(0.95, baseAlpha) * alphaScale;
      const size = clamp((1.3 + normDepth * 1.55) * scale * 1.15, 1.0, 4.2);

      particles.push({
        px,
        py,
        size,
        alpha: finalAlpha,
        depth: z3d,
        sweep: sweepPulse,
        edge: Math.abs(v),
      });
    }
  }

  particles.sort((a, b) => a.depth - b.depth);

  ctx.save();
  for (let k = 0; k < particles.length; k++) {
    const pt = particles[k];
    if (pt.sweep > 0.72 && pt.edge < 0.25 && goldSpark > 0) {
      ctx.fillStyle = `rgba(242, 247, 160, ${pt.alpha})`;
    } else if (pt.sweep > 0.32 || (pt.edge > 0.72 && blueTint > 0)) {
      ctx.fillStyle = `rgba(35, 115, 244, ${pt.alpha * (0.75 + blueTint * 0.45)})`;
    } else if (pt.alpha > 0.52) {
      ctx.fillStyle = `rgba(255, 255, 255, ${pt.alpha})`;
    } else {
      ctx.fillStyle = `rgba(198, 212, 236, ${pt.alpha})`;
    }
    const s = pt.size;
    ctx.fillRect(pt.px - s * 0.5, pt.py - s * 0.5, s, s);
  }

  if (maskLeft) {
    const g = ctx.createLinearGradient(0, 0, W * 0.72, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.96)');
    g.addColorStop(0.46, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawAct3HarmonicWaves(ctx, t, W, H) {
  const enter = smoothstep(11.1, 11.9, t);
  const fire = smoothstep(13.3, 14.1, t);
  const exit = 1 - smoothstep(17.2, 18.0, t);
  const master = enter * exit;
  if (master <= 0.01) return;

  ctx.save();

  // 14 Harmonic Workflow Curves sweeping across the middle band (y ~ 392)
  const numLines = 14;
  const midY = 392;
  const ampScale = lerp(0.32, 1.0, fire);

  for (let i = 0; i < numLines; i++) {
    const lineOffset = (i - numLines / 2) * 5.2;
    const phase = i * 0.22;
    const isCenter = Math.abs(i - numLines / 2) <= 1.2;

    const grad = ctx.createLinearGradient(0, 0, W, 0);
    if (isCenter) {
      grad.addColorStop(0, 'rgba(35, 115, 244, 0)');
      grad.addColorStop(0.22, `rgba(35, 115, 244, ${0.85 * master})`);
      grad.addColorStop(0.5, `rgba(242, 247, 160, ${0.95 * master * fire + 0.35 * master})`);
      grad.addColorStop(0.78, `rgba(35, 115, 244, ${0.85 * master})`);
      grad.addColorStop(1, 'rgba(35, 115, 244, 0)');
    } else {
      const a = (0.14 + (1 - Math.abs(i - numLines / 2) / (numLines / 2)) * 0.42) * master;
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.25, `rgba(35, 115, 244, ${a})`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${a * 1.15})`);
      grad.addColorStop(0.75, `rgba(35, 115, 244, ${a})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
    }

    ctx.beginPath();
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = u * W;
      const w1 = Math.sin(x * 0.005 + t * (2.2 + i * 0.05) + phase) * 28 * ampScale;
      const w2 = Math.cos(x * 0.009 - t * 1.4 + phase * 0.7) * 14 * ampScale;
      const y = midY + lineOffset + w1 + w2;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = isCenter ? 2.2 : 1.0;
    ctx.stroke();
  }

  // Glowing Bezier Routing Conduits from Command Shell (960, 326) -> 3 Executive Lanes
  if (fire > 0.01) {
    const targets = [370, 960, 1550];
    for (let idx = 0; idx < 3; idx++) {
      const tx = targets[idx];
      const sx = 960;
      const sy = 328;
      const ty = 472;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx, sy + 78, tx, ty - 78, tx, ty);
      ctx.strokeStyle = `rgba(35, 115, 244, ${0.55 * fire * exit})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -t * 75;
      ctx.stroke();
      ctx.setLineDash([]);

      // Traveling photon packets along cubic bezier
      for (let p = 0; p < 3; p++) {
        const u = ((t * 1.15 + idx * 0.27 + p * 0.33) % 1);
        const omt = 1 - u;
        const bx = omt * omt * omt * sx + 3 * omt * omt * u * sx + 3 * omt * u * u * tx + u * u * u * tx;
        const by = omt * omt * omt * sy + 3 * omt * omt * u * (sy + 78) + 3 * omt * u * u * (ty - 78) + u * u * u * ty;

        const g = ctx.createRadialGradient(bx, by, 0, bx, by, 18);
        g.addColorStop(0, `rgba(255,255,255, ${0.95 * fire * exit})`);
        g.addColorStop(0.35, `rgba(242,247,160, ${0.8 * fire * exit})`);
        g.addColorStop(0.7, `rgba(35,115,244, ${0.45 * fire * exit})`);
        g.addColorStop(1, 'rgba(35,115,244,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

function drawAct4ApprovalBurst(ctx, t, W, H) {
  const p = invLerp(21.6, 23.2, t);
  if (p <= 0 || p >= 1) return;
  const cx = 1592;
  const cy = 854;
  const r = easeOutExpo(p) * 900;
  const alpha = (1 - p) * 0.65;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
  ctx.lineWidth = 3 * (1 - p) + 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(35, 115, 244, ${alpha * 0.8})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export const CONSTELLATION_RINGS = [
  { rx: 375, ry: 215, speed: 0.14, count: 5 },
  { rx: 615, ry: 345, speed: -0.10, count: 6 },
  { rx: 830, ry: 455, speed: 0.075, count: 7 },
];

function drawAct5Constellation(ctx, t, W, H) {
  const enter = smoothstep(24.5, 25.5, t);
  const exit = 1 - smoothstep(29.3, 30.1, t);
  const a = enter * exit;
  if (a <= 0.01) return;

  const cx = W * 0.5;
  const cy = H * 0.5;

  ctx.save();

  // Concentric orbital ellipses
  CONSTELLATION_RINGS.forEach((ring, idx) => {
    const scale = lerp(0.55, 1.0, easeOutExpo(clamp((t - 24.6 - idx * 0.12) / 1.0)));
    ctx.beginPath();
    ctx.ellipse(cx, cy, ring.rx * scale, ring.ry * scale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 0
      ? `rgba(35, 115, 244, ${0.42 * a})`
      : `rgba(255, 255, 255, ${0.14 * a})`;
    ctx.lineWidth = idx === 0 ? 1.5 : 1;
    if (idx === 1) ctx.setLineDash([6, 10]);
    else ctx.setLineDash([]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Data beams from center to each node on ring
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + (t - 24.8) * ring.speed + idx * 0.45;
      const nx = cx + Math.cos(ang) * ring.rx * scale;
      const ny = cy + Math.sin(ang) * ring.ry * scale;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = `rgba(35, 115, 244, ${0.14 * a})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Traveling pulse dot along radial spoke
      const pulseU = ((t * 0.72 + i * 0.19 + idx * 0.33) % 1);
      const px = lerp(cx, nx, pulseU);
      const py = lerp(cy, ny, pulseU);
      ctx.fillStyle = pulseU > 0.75 ? `rgba(242, 247, 160, ${0.9 * a})` : `rgba(35, 115, 244, ${0.95 * a})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  ctx.restore();
}

function drawAct6SecurityRadar(ctx, t, W, H) {
  const enter = smoothstep(29.6, 30.5, t);
  const exit = 1 - smoothstep(34.3, 35.1, t);
  const a = enter * exit;
  if (a <= 0.01) return;

  const cx = W * 0.5;
  const cy = 472;
  const localT = t - 29.8;

  ctx.save();

  // Horizontal encrypted channels (left & right into central shield)
  const leftX1 = 165, leftX2 = cx - 220;
  const rightX1 = cx + 220, rightX2 = W - 165;

  ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 * a})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 7]);
  ctx.lineDashOffset = -t * 50;
  ctx.beginPath();
  ctx.moveTo(leftX1, cy);
  ctx.lineTo(leftX2, cy);
  ctx.moveTo(rightX1, cy);
  ctx.lineTo(rightX2, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Pulsing encrypted packets entering from left & verified packets exiting right
  for (let i = 0; i < 4; i++) {
    const u = ((t * 0.85 + i * 0.25) % 1);
    const lx = lerp(leftX1 + 60, leftX2, u);
    const rx = lerp(rightX1, rightX2 - 60, u);

    drawGlowDot(ctx, lx, cy, 4.2, '#2373F4', a);
    drawGlowDot(ctx, rx, cy, 4.2, '#4ADE80', a);
  }

  // Volumetric Conical Radar Sweep
  const sweepAng = localT * 1.45 - Math.PI * 0.5;
  const sweepSpan = 0.85;
  const sweepR = 225 * easeOutExpo(enter);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweepAng);
  const sweepGrad = ctx.createRadialGradient(0, 0, 15, 0, 0, sweepR);
  sweepGrad.addColorStop(0, `rgba(35, 115, 244, ${0.34 * a})`);
  sweepGrad.addColorStop(0.65, `rgba(35, 115, 244, ${0.12 * a})`);
  sweepGrad.addColorStop(1, 'rgba(35, 115, 244, 0)');
  ctx.fillStyle = sweepGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, sweepR, -sweepSpan, 0);
  ctx.closePath();
  ctx.fill();

  // Leading radar laser ray
  ctx.strokeStyle = `rgba(91, 155, 255, ${0.85 * a})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(sweepR, 0);
  ctx.stroke();
  ctx.restore();

  // Concentric radar rings (outer, mid, inner)
  const rings = [
    { r: 225, dash: [8, 16], speed: 0.28, color: `rgba(35, 115, 244, ${0.42 * a})`, w: 1.8 },
    { r: 170, dash: [10, 10], speed: -0.45, color: `rgba(35, 115, 244, ${0.65 * a})`, w: 2 },
    { r: 112, dash: [], speed: 0, color: `rgba(255, 255, 255, ${0.24 * a})`, w: 1.2 },
  ];

  for (const rg of rings) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(localT * rg.speed);
    ctx.beginPath();
    ctx.arc(0, 0, rg.r * easeOutExpo(enter), 0, Math.PI * 2);
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = rg.w;
    if (rg.dash.length) ctx.setLineDash(rg.dash);
    ctx.stroke();
    ctx.restore();
  }

  // Concentric expanding defense ping
  const pingU = (localT * 0.55) % 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 70 + pingU * 170, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(35, 115, 244, ${(1 - pingU) * 0.48 * a})`;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Target crosshairs
  ctx.strokeStyle = `rgba(35, 115, 244, ${0.9 * a})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 134, cy); ctx.lineTo(cx - 98, cy);
  ctx.moveTo(cx + 98, cy); ctx.lineTo(cx + 134, cy);
  ctx.moveTo(cx, cy - 134); ctx.lineTo(cx, cy - 98);
  ctx.moveTo(cx, cy + 98); ctx.lineTo(cx, cy + 134);
  ctx.stroke();

  // Orbiting security beacons
  const bx1 = cx + Math.cos(localT * 0.8) * 170;
  const by1 = cy + Math.sin(localT * 0.8) * 170;
  const bx2 = cx + Math.cos(localT * 0.8 + Math.PI) * 170;
  const by2 = cy + Math.sin(localT * 0.8 + Math.PI) * 170;
  drawGlowDot(ctx, bx1, by1, 4.5, '#2373F4', a);
  drawGlowDot(ctx, bx2, by2, 3.8, '#F2F7A0', a);

  ctx.restore();
}

function drawGlowDot(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.5);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
