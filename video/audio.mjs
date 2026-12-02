// Frame-Synced Procedural Stereo Cinematic Score & UI Foley Synthesizer (48kHz 16-bit WAV)
// Locked to exact timestamps of Lloura's 7-Act 40.0s Motion Film.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SR = 48000;
const DURATION = 40.0;
const SAMPLES = Math.floor(SR * DURATION);

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// Fast deterministic noise for filtered risers & subtle breath
let rng = 133742;
function whiteNoise() {
  rng = (rng * 1664525 + 1013904223) >>> 0;
  return (rng / 2147483648) - 1;
}

export function generateSoundtrack(outWavPath) {
  const L = new Float32Array(SAMPLES);
  const R = new Float32Array(SAMPLES);

  const addSample = (idx, left, right) => {
    if (idx >= 0 && idx < SAMPLES) {
      L[idx] += left;
      R[idx] += right;
    }
  };

  // --- Helper: Lush Detuned Analog Pad Chord ---
  function addPadChord(startSec, durSec, notes, vol = 0.085, attack = 0.9, release = 1.4) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(durSec * SR);
    const freqs = notes.map(midiToHz);

    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const t = i / SR;
      const envIn = Math.min(1, t / attack);
      const envOut = Math.min(1, (durSec - t) / release);
      const env = Math.sin(envIn * Math.PI * 0.5) * Math.sin(Math.max(0, envOut) * Math.PI * 0.5);

      let sl = 0;
      let sr = 0;
      for (let n = 0; n < freqs.length; n++) {
        const f = freqs[n];
        const detune = 0.0032 * (n % 2 === 0 ? 1 : -1);
        const w1 = Math.sin(2 * Math.PI * f * (1 - detune) * t);
        const w2 = Math.sin(2 * Math.PI * f * (1 + detune) * t);
        const harm = 0.24 * Math.sin(2 * Math.PI * f * 2 * t + 0.4) * (0.6 + 0.4 * Math.sin(t * 0.7 + n));
        const pan = (n / Math.max(1, freqs.length - 1)) * 0.7 - 0.35;
        const v = (w1 + w2) * 0.5 + harm;
        sl += v * (0.5 - pan * 0.5);
        sr += v * (0.5 + pan * 0.5);
      }
      const norm = (vol * env) / freqs.length;
      addSample(idx, sl * norm, sr * norm);
    }
  }

  // --- Helper: Sub Bass Note with Subtle Pulse ---
  function addBass(startSec, durSec, midi, vol = 0.14) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(durSec * SR);
    const f = midiToHz(midi);
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const t = i / SR;
      const env = Math.min(1, t / 0.18) * Math.min(1, (durSec - t) / 0.35);
      // 112 BPM subtle sidechain breathing
      const beat = ((startSec + t) * (112 / 60)) % 1;
      const pump = 0.72 + 0.28 * Math.min(1, beat * 3.2);
      const s = (Math.sin(2 * Math.PI * f * t) + 0.28 * Math.sin(2 * Math.PI * f * 2 * t)) * env * pump * vol;
      addSample(idx, s, s);
    }
  }

  // --- Helper: Crystalline Bell / Pluck ---
  function addPluck(startSec, midi, durSec = 0.85, vol = 0.09, pan = 0) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(durSec * SR);
    const f = midiToHz(midi);
    const gl = Math.cos((pan + 1) * Math.PI * 0.25);
    const gr = Math.sin((pan + 1) * Math.PI * 0.25);

    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const t = i / SR;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * (4.2 / durSec));
      const sig =
        (Math.sin(2 * Math.PI * f * t) +
          0.35 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 8) +
          0.14 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t * 14)) *
        env *
        vol;
      addSample(idx, sig * gl, sig * gr);
    }
  }

  // --- Helper: Crisp Tactile UI Click / Tick ---
  function addClick(startSec, freq = 1450, vol = 0.06, pan = 0) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(0.032 * SR);
    const gl = Math.cos((pan + 1) * Math.PI * 0.25);
    const gr = Math.sin((pan + 1) * Math.PI * 0.25);
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const t = i / SR;
      const env = Math.exp(-t * 160);
      const s = (Math.sin(2 * Math.PI * freq * t) * 0.7 + whiteNoise() * 0.25) * env * vol;
      addSample(idx, s * gl, s * gr);
    }
  }

  // --- Helper: Filtered Cinema Swoosh / Riser ---
  function addSwoosh(startSec, durSec, peakVol = 0.09, rising = true) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(durSec * SR);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const u = i / len;
      const shape = rising ? Math.pow(u, 2.2) * (1 - Math.max(0, (u - 0.92) / 0.08)) : Math.sin(u * Math.PI);
      const cutoff = rising ? 0.015 + u * 0.18 : 0.02 + Math.sin(u * Math.PI) * 0.14;
      lp += cutoff * (whiteNoise() - lp);
      const s = lp * shape * peakVol;
      const pan = Math.sin(u * Math.PI * 1.5) * 0.35;
      addSample(idx, s * (1 - pan), s * (1 + pan));
    }
  }

  // --- Helper: Deep Sub Impact Drop ---
  function addImpact(startSec, vol = 0.28) {
    const start = Math.floor(startSec * SR);
    const len = Math.floor(1.4 * SR);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx >= SAMPLES) break;
      const t = i / SR;
      const freq = 135 * Math.exp(-t * 5.2) + 34;
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.min(1, t / 0.012) * Math.exp(-t * 2.9);
      const s = Math.sin(phase) * env * vol;
      addSample(idx, s, s);
    }
  }

  // =========================================================================
  // 1. HARMONIC SCORE PROGRESSION (D Minor 9 / Modern Tech Cinema)
  // =========================================================================
  // Intro tension drone (0.0 - 2.5s)
  addPadChord(0.0, 2.7, [50, 57, 64], 0.065, 0.5, 0.5);

  // Act 1 Spark Hero (2.48 - 5.4s): D min9 open & luminous
  addPadChord(2.45, 3.6, [50, 57, 62, 65, 69, 76], 0.125, 0.35, 1.1);
  addBass(2.5, 3.0, 38, 0.17);

  // Act 2 Executive Team (5.2 - 11.4s): Bb maj9 -> C add9
  addPadChord(5.2, 3.4, [46, 53, 58, 62, 65, 72], 0.105, 0.6, 1.0);
  addBass(5.2, 3.1, 34, 0.14);
  addPadChord(8.2, 3.6, [48, 55, 60, 64, 67, 74], 0.105, 0.6, 1.0);
  addBass(8.2, 3.1, 36, 0.14);

  // Act 3 Orchestration (11.2 - 17.8s): D min9 -> F maj9
  addPadChord(11.2, 3.5, [50, 57, 62, 65, 69, 76], 0.11, 0.6, 1.0);
  addBass(11.2, 3.2, 38, 0.15);
  addPadChord(14.3, 3.8, [53, 60, 64, 67, 72, 76], 0.12, 0.5, 1.1);
  addBass(14.3, 3.3, 41, 0.16);

  // Act 4 Console & Founder Gate (17.5 - 25.0s): A min9 suspense -> F maj9 lift on approve!
  addPadChord(17.5, 4.3, [45, 52, 57, 60, 64, 71], 0.105, 0.6, 0.9);
  addBass(17.5, 4.0, 33, 0.14);
  addPadChord(21.6, 3.8, [53, 60, 65, 69, 72, 76, 81], 0.14, 0.25, 1.2);
  addBass(21.6, 3.3, 41, 0.17);

  // Act 5 Integrations Constellation (24.8 - 30.2s): G min9 -> Bb maj9
  addPadChord(24.8, 3.0, [43, 50, 55, 58, 62, 69], 0.11, 0.6, 1.0);
  addBass(24.8, 2.7, 31, 0.14);
  addPadChord(27.3, 3.2, [46, 53, 58, 62, 65, 72], 0.11, 0.6, 1.0);
  addBass(27.3, 2.7, 34, 0.14);

  // Act 6 Security Vault (29.8 - 35.0s): C sus2 -> A min11
  addPadChord(29.8, 2.9, [48, 55, 60, 62, 67, 74], 0.11, 0.5, 1.0);
  addBass(29.8, 2.6, 36, 0.15);
  addPadChord(32.3, 3.0, [45, 52, 57, 60, 64, 69], 0.115, 0.5, 1.0);
  addBass(32.3, 2.6, 33, 0.15);

  // Act 7 Metrics & Iconic Finale (34.8 - 40.0s): D maj9 radiant triumphant resolution!
  addPadChord(34.8, 2.2, [50, 57, 62, 65, 69, 76], 0.125, 0.4, 0.9);
  addBass(34.8, 2.0, 38, 0.17);
  addPadChord(36.7, 3.3, [50, 57, 62, 66, 69, 73, 76, 81], 0.155, 0.35, 1.8);
  addBass(36.7, 2.8, 38, 0.18);

  // =========================================================================
  // 2. SUBTLE CRYSTALLINE ARPEGGIO PULSE (Modern Tech Drive)
  // =========================================================================
  const arpPattern = [62, 69, 72, 76, 69, 74, 76, 81]; // D, A, C, E, A, D, E, A
  const stepDur = 60 / 112 / 2; // 8th notes at 112 BPM (~0.268s)
  let stepIdx = 0;
  for (let t = 2.6; t < 36.4; t += stepDur) {
    // Pause arpeggio briefly right before Founder Gate click for tension!
    if (t > 20.6 && t < 21.6) {
      stepIdx++;
      continue;
    }
    const note = arpPattern[stepIdx % arpPattern.length];
    const pan = Math.sin(stepIdx * 0.7) * 0.55;
    const vol = t > 13.3 && t < 17.4 ? 0.048 : 0.032;
    addPluck(t, note, 0.42, vol, pan);
    stepIdx++;
  }

  // =========================================================================
  // 3. EXACT FRAME-SYNCED FOLEY & TRANSITION HITS
  // =========================================================================
  // Act 1: Chaos card pops + Gravity Riser -> 2.48s Spark Drop!
  for (let i = 0; i < 6; i++) addClick(0.12 + i * 0.11, 880 + i * 110, 0.04, (i - 2.5) * 0.25);
  addSwoosh(1.75, 0.75, 0.14, true);
  addImpact(2.48, 0.32);
  addPluck(2.48, 74, 1.6, 0.11, -0.2);
  addPluck(2.54, 81, 1.6, 0.11, 0.2);
  addPluck(2.60, 86, 1.8, 0.09, 0.0);

  // Act 2: Transition swoosh + 4 staggered executive card arrivals
  addSwoosh(5.0, 0.65, 0.085, false);
  for (let i = 0; i < 4; i++) {
    addClick(5.58 + i * 0.16, 1100 + i * 160, 0.055, -0.5 + i * 0.33);
    addPluck(5.60 + i * 0.16, 62 + i * 3, 0.55, 0.045, -0.5 + i * 0.33);
  }

  // Act 3: Transition + Mechanical typing (11.65 - 13.25s) + Command Ignition (13.35s)
  addSwoosh(11.0, 0.65, 0.085, false);
  for (let i = 0; i < 24; i++) {
    const kt = 11.66 + i * 0.065;
    addClick(kt, 1650 + (i % 5) * 180, 0.032, -0.15 + (i % 3) * 0.15);
  }
  addSwoosh(13.15, 0.38, 0.11, true);
  addImpact(13.36, 0.22);
  addPluck(13.36, 76, 1.1, 0.09, 0);

  // Parallel execution verification chimes
  [14.23, 14.38, 15.05, 15.20, 15.87, 16.05].forEach((ct, idx) => {
    addPluck(ct, 74 + (idx % 4) * 2, 0.55, 0.055, -0.45 + (idx % 3) * 0.45);
  });

  // Act 4: Console zoom + Ledger ticks + ONE-TAP FOUNDER GATE CLICK (21.60s!)
  addSwoosh(17.3, 0.7, 0.09, false);
  addClick(18.05, 1280, 0.045, -0.2);
  addClick(18.30, 1420, 0.045, 0.0);
  addClick(18.55, 1560, 0.045, 0.2);
  // Subtle amber gate alert double-tone at 19.0s
  addPluck(19.0, 69, 0.5, 0.06, 0.25);
  addPluck(19.18, 72, 0.5, 0.05, 0.25);

  // THE TAP at 21.60s!
  addClick(21.60, 1950, 0.11, 0.2);
  addImpact(21.60, 0.24);
  addPluck(21.61, 77, 1.4, 0.11, -0.25);
  addPluck(21.68, 81, 1.5, 0.11, 0.25);
  addPluck(21.75, 84, 1.7, 0.11, 0.0);
  addPluck(22.80, 88, 1.2, 0.08, 0.3); // v2.4 Live toast chime!

  // Act 5: Constellation expansion sparkle
  addSwoosh(24.5, 0.8, 0.095, false);
  for (let i = 0; i < 8; i++) {
    addPluck(24.85 + i * 0.11, 69 + (i % 5) * 3, 0.7, 0.05, Math.sin(i) * 0.7);
  }

  // Act 6: Vault lock & Radar sonar pings
  addSwoosh(29.55, 0.75, 0.095, false);
  addImpact(29.85, 0.2);
  addPluck(30.4, 79, 1.1, 0.065, 0);
  addPluck(32.2, 79, 1.1, 0.055, 0);

  // Act 7: Metrics odometer ticks -> Soaring Lloura Finale Lockup (36.7s)
  addSwoosh(34.55, 0.6, 0.09, false);
  for (let i = 0; i < 4; i++) {
    addClick(34.82 + i * 0.12, 1300 + i * 190, 0.055, -0.5 + i * 0.33);
  }
  addSwoosh(36.35, 0.45, 0.12, true);
  addImpact(36.72, 0.26);
  addPluck(36.72, 74, 2.5, 0.11, -0.35);
  addPluck(36.82, 78, 2.5, 0.10, 0.35);
  addPluck(36.92, 81, 2.7, 0.11, 0.0);
  addPluck(37.06, 86, 2.8, 0.09, 0.0);

  // =========================================================================
  // 4. SIMPLE SCHROEDER-STYLE STEREO DIFFUSION & MASTER SOFT LIMITER
  // =========================================================================
  const delayL = Math.floor(0.115 * SR);
  const delayR = Math.floor(0.163 * SR);
  for (let i = delayR; i < SAMPLES; i++) {
    L[i] += R[i - delayL] * 0.22;
    R[i] += L[i - delayR] * 0.22;
  }

  // Master fade in (0.15s) and graceful fade out (38.8s - 40.0s) + tanh soft clip
  const outBuf = Buffer.alloc(44 + SAMPLES * 4);
  outBuf.write('RIFF', 0);
  outBuf.writeUInt32LE(36 + SAMPLES * 4, 4);
  outBuf.write('WAVE', 8);
  outBuf.write('fmt ', 12);
  outBuf.writeUInt32LE(16, 16);
  outBuf.writeUInt16LE(1, 20); // PCM
  outBuf.writeUInt16LE(2, 22); // Stereo
  outBuf.writeUInt32LE(SR, 24);
  outBuf.writeUInt32LE(SR * 4, 28);
  outBuf.writeUInt16LE(4, 32);
  outBuf.writeUInt16LE(16, 34);
  outBuf.write('data', 36);
  outBuf.writeUInt32LE(SAMPLES * 4, 40);

  let off = 44;
  for (let i = 0; i < SAMPLES; i++) {
    const t = i / SR;
    const fadeIn = Math.min(1, t / 0.15);
    const fadeOut = Math.min(1, Math.max(0, (DURATION - t) / 1.15));
    const gain = 1.28 * fadeIn * fadeOut;

    const sl = Math.tanh(L[i] * gain);
    const sr = Math.tanh(R[i] * gain);

    outBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sl * 32767))), off);
    outBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sr * 32767))), off + 2);
    off += 4;
  }

  fs.writeFileSync(outWavPath, outBuf);
  console.log(`Soundtrack synthesized: ${outWavPath} (${(outBuf.length / 1024 / 1024).toFixed(2)} MB)`);
}

if (process.argv[1] && process.argv[1].endsWith('audio.mjs')) {
  generateSoundtrack(fileURLToPath(new URL('./soundtrack.wav', import.meta.url)));
}
