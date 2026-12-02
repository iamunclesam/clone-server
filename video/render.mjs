// Parallel 60 FPS 1080p Deterministic Renderer for Lloura Motion Film
// Usage:
//   node render.mjs --preview   -> Captures 9 keyframe stills across all 7 acts for visual QA
//   node render.mjs             -> Renders full 40.0s (2400 frames @ 60fps) H.264 MP4 + Stereo AAC Audio

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';
import { generateSoundtrack } from './audio.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath).replace(/^(\.\.[\/\\])+/, '');
      const fullPath = path.join(rootDir, safePath === '/' || safePath === '\\' ? 'stage.html' : safePath);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        fs.createReadStream(fullPath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/stage.html` });
    });
  });
}

const FPS = 60;
const DURATION = 40.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 2400
const WORKERS = 4;

const IS_PREVIEW = process.argv.includes('--preview');

function runFFmpeg(args, label = 'ffmpeg') {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let errLog = '';
    proc.stderr.on('data', (d) => {
      errLog += d.toString();
    });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited ${code}:\n${errLog.slice(-1200)}`));
    });
  });
}

async function renderPreviewStills() {
  const outDir = path.join(__dirname, 'previews');
  fs.mkdirSync(outDir, { recursive: true });
  const { server, url: stageUrl } = await startStaticServer(__dirname);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => console.error('PAGE ERROR:', err));
  await page.goto(stageUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__fontsReady);

  const keyMoments = [
    { name: '01-act1-chaos.png', sec: 1.3 },
    { name: '02-act1-hero.png', sec: 4.4 },
    { name: '03-act2-team.png', sec: 8.6 },
    { name: '04-act3-orchestration.png', sec: 15.6 },
    { name: '05-act4-gate-paused.png', sec: 20.9 },
    { name: '06-act4-gate-approved.png', sec: 23.2 },
    { name: '07-act5-constellation.png', sec: 27.4 },
    { name: '08-act6-vault.png', sec: 32.4 },
    { name: '09-act7-metrics.png', sec: 35.8 },
    { name: '10-act7-finale.png', sec: 38.4 },
  ];

  for (const m of keyMoments) {
    const f = Math.round(m.sec * FPS);
    await page.evaluate(([frame, total, fps]) => window.__renderFrame(frame, total, fps), [f, TOTAL_FRAMES, FPS]);
    const dest = path.join(outDir, m.name);
    await page.screenshot({ path: dest, type: 'png' });
    console.log(`Captured ${m.name} (t=${m.sec}s)`);
  }

  await browser.close();
  server.closeAllConnections?.();
  server.close();
  console.log('Preview capture complete.');
}

async function renderChunk(browser, stageUrl, workerId, startFrame, endFrame, segPath) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => console.error(`WORKER ${workerId} PAGE ERROR:`, err));
  await page.goto(stageUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__fontsReady);

  const ff = spawn(
    ffmpegPath,
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-r', String(FPS),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '15',
      '-pix_fmt', 'yuv420p',
      '-profile:v', 'high',
      '-level', '4.2',
      segPath,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let errLog = '';
  ff.stderr.on('data', (d) => {
    errLog += d.toString();
  });

  const ffDone = new Promise((resolve, reject) => {
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Worker ${workerId} ffmpeg exited ${code}:\n${errLog.slice(-1000)}`));
    });
  });

  const totalInChunk = endFrame - startFrame;
  for (let f = startFrame; f < endFrame; f++) {
    await page.evaluate(([frame, total, fps]) => window.__renderFrame(frame, total, fps), [f, TOTAL_FRAMES, FPS]);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
    const done = f - startFrame + 1;
    if (done % 120 === 0 || done === totalInChunk) {
      console.log(`[Worker ${workerId}] ${done}/${totalInChunk} frames (${Math.round((done / totalInChunk) * 100)}%)`);
    }
  }

  ff.stdin.end();
  await ffDone;
  await page.close();
}

async function renderFullVideo() {
  const t0 = Date.now();
  const tmpDir = path.join(__dirname, '.tmp-segments');
  fs.mkdirSync(tmpDir, { recursive: true });

  // 1. Synthesize synced stereo WAV soundtrack
  const wavPath = path.join(tmpDir, 'soundtrack.wav');
  generateSoundtrack(wavPath);

  // 2. Render 4 parallel 60fps lossless-fed video segments
  const { server, url: stageUrl } = await startStaticServer(__dirname);
  console.log(`Launching Chrome (${WORKERS} parallel workers) for ${TOTAL_FRAMES} frames @ ${FPS}fps (1920x1080)...`);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
  });

  const chunkSize = Math.ceil(TOTAL_FRAMES / WORKERS);
  const segPaths = [];
  const tasks = [];

  for (let w = 0; w < WORKERS; w++) {
    const startF = w * chunkSize;
    const endF = Math.min(TOTAL_FRAMES, startF + chunkSize);
    if (startF >= endF) break;
    const segPath = path.join(tmpDir, `seg-${w}.mp4`);
    segPaths.push(segPath);
    tasks.push(renderChunk(browser, stageUrl, w + 1, startF, endF, segPath));
  }

  await Promise.all(tasks);
  await browser.close();
  server.closeAllConnections?.();
  server.close();

  // 3. Concatenate segments and mux stereo AAC 256kbps soundtrack into final master MP4
  const concatList = path.join(tmpDir, 'concat.txt');
  fs.writeFileSync(
    concatList,
    segPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n')
  );

  const outMp4 = path.join(__dirname, 'lloura-motion-showcase.mp4');
  console.log('Muxing final Full HD 60fps MP4 with stereo soundtrack...');
  await runFFmpeg(
    [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatList,
      '-i', wavPath,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '256k',
      '-ar', '48000',
      '-shortest',
      '-movflags', '+faststart',
      outMp4,
    ],
    'final-mux'
  );

  // Clean up temporary segment directory
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const stats = fs.statSync(outMp4);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`DONE in ${elapsed}s! Master video: ${outMp4} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
}

if (IS_PREVIEW) {
  renderPreviewStills().catch((e) => {
    console.error(e);
    process.exit(1);
  });
} else {
  renderFullVideo().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
