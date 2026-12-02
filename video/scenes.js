// Deterministic 7-Act Scene Choreography for Lloura Motion Film (40.0s @ 60fps)
import {
  clamp,
  lerp,
  invLerp,
  easeOutExpo,
  easeInOutExpo,
  easeOutQuart,
  easeInOutQuart,
  easeOutBack,
  smoothstep,
  CONSTELLATION_RINGS,
} from './canvas-engine.js';
import { llouraLogoSVG, toolIcon, execEmblem } from './icons.js';

const COMMAND_STRING = 'Ship v2.4, design the launch campaign, and update our runway.';

const CONSTELLATION_TOOLS = [
  // Ring 0 (5 inner core tools)
  'GitHub', 'Stripe', 'Slack', 'Vercel', 'Linear',
  // Ring 1 (6 middle tools)
  'Canva', 'Figma', 'Gmail', 'Google Drive', 'Notion', 'E2B Sandbox',
  // Ring 2 (7 outer tools)
  'YouTube', 'X', 'Google Calendar', 'Google Sheets', 'HubSpot', 'Sentry', 'TikTok',
];

const CHAOS_ITEMS = [
  { tag: 'ENGINEERING', title: 'PR #142 Unreviewed', sub: '14 files · deploy blocked', x: 255, y: 205, rot: -4 },
  { tag: 'FINANCE', title: 'Stripe Churn Spike', sub: 'MRR forecast stale 12d', x: 1345, y: 185, rot: 3.5 },
  { tag: 'MARKETING', title: 'Launch Banners Missing', sub: 'X + YouTube overdue', x: 195, y: 725, rot: 3 },
  { tag: 'OPERATIONS', title: '3 Calendar Conflicts', sub: '47 unread founder emails', x: 1355, y: 740, rot: -3.5 },
  { tag: 'DEVOPS', title: 'CI Test Suite Queued', sub: '52 proofs waiting', x: 775, y: 135, rot: 1.8 },
  { tag: 'DESIGN', title: 'Deck & Assets Outdated', sub: 'Figma handoff stalled', x: 790, y: 830, rot: -2.2 },
];

const ACT_LABELS = [
  [0, 5.2, '01 / 07 · THE SOLO FOUNDER'],
  [5.2, 11.2, '02 / 07 · DAY-ONE AI TEAM'],
  [11.2, 17.5, '03 / 07 · ORCHESTRATION'],
  [17.5, 24.8, '04 / 07 · FOUNDER GATE'],
  [24.8, 29.8, '05 / 07 · 18+ INTEGRATIONS'],
  [29.8, 34.8, '06 / 07 · SECURITY VAULT'],
  [34.8, 40.1, '07 / 07 · LLOURA OS'],
];

export function buildStageDOM(root) {
  root.innerHTML = `
    <!-- GLOBAL HUD CHROME -->
    <div id="hud-layer">
      <div class="hud-top-left" id="hud-brand">
        ${llouraLogoSVG(30)}
        <span class="hud-brand-text">Lloura</span>
      </div>
      <div class="hud-top-right" id="hud-meta">
        <span class="hud-dot"></span>
        <span id="hud-act-label">01 / 07 · THE SOLO FOUNDER</span>
      </div>
      <div class="hud-progress-track">
        <div class="hud-progress-fill" id="hud-progress"></div>
      </div>
    </div>

    <!-- ============================================================
         ACT 1: CHAOS -> GRAVITY SPARK -> HERO LOCKUP (0.0s - 5.4s)
         ============================================================ -->
    <section class="act" id="act-1">
      <div id="chaos-layer" style="position:absolute;inset:0;">
        ${CHAOS_ITEMS.map((c, i) => `
          <div class="chaos-card" id="chaos-${i}" style="left:${c.x}px;top:${c.y}px;">
            <span class="chaos-tag">${c.tag}</span>
            <span class="chaos-title">${c.title}</span>
            <span class="chaos-sub">${c.sub}</span>
          </div>
        `).join('')}

        <div id="chaos-center-badge" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;">
          <div class="mono" style="font-size:15px;letter-spacing:0.22em;color:#71717A;text-transform:uppercase;margin-bottom:14px;">ONE PERSON. SIX DEPARTMENTS.</div>
          <div style="font-size:84px;font-weight:300;letter-spacing:-0.03em;line-height:1;">1 Founder.</div>
          <div class="mono" style="font-size:20px;color:#F87171;margin-top:14px;letter-spacing:0.08em;">42 OPEN TASKS · 0 EMPLOYEES</div>
        </div>
      </div>

      <!-- Assembling Lloura Mark at Center -> Moves to Hero -->
      <div id="act1-logo-spark" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);opacity:0;">
        ${llouraLogoSVG(136)}
      </div>

      <!-- Hero Copy -->
      <div class="act1-hero-wrap" id="act1-hero">
        <div class="mask-line"><span class="mask-inner eyebrow" id="act1-eyebrow">Built for Solo Founders</span></div>
        <h1 class="act1-h1">
          <span class="mask-line"><span class="mask-inner" id="act1-h1-a">Run your company alone.</span></span>
          <span class="mask-line"><span class="mask-inner accent" id="act1-h1-b">Zero payroll. Full leverage.</span></span>
        </h1>
        <p class="act1-lead" id="act1-lead">
          Lloura runs your engineering, marketing, finance, and operations — so you can build a 50-person company by yourself.
        </p>
        <div class="act1-rule" id="act1-rule"></div>
      </div>
    </section>

    <!-- ============================================================
         ACT 2: MEET YOUR DAY-ONE AI EXECUTIVE TEAM (5.2s - 11.4s)
         ============================================================ -->
    <section class="act" id="act-2">
      <div class="act2-header" id="act2-header">
        <div>
          <span class="eyebrow">Your Day-One Team</span>
          <h2 class="act2-title">An entire executive team.<br><span style="color:#2373F4;font-weight:400;">Zero payroll.</span></h2>
        </div>
        <p class="act2-sub">
          Autonomous AI executives with dedicated tools, memory, and 24/7 execution across every department.
        </p>
      </div>

      <div class="team-grid">
        <!-- CTO -->
        <div class="exec-card" id="exec-0">
          <div>
            <div class="exec-top">
              <span class="exec-dept">01 · Engineering</span>
              <span class="exec-status"><i></i>ONLINE</span>
            </div>
            <div class="exec-avatar-row">
              <div class="exec-avatar">${execEmblem('cto')}</div>
              <div>
                <div class="exec-name">Sarah Chen</div>
                <div class="exec-role">Chief Technology Officer</div>
              </div>
            </div>
            <p class="exec-desc">Audits pull requests, runs 52+ sandbox test proofs, and prepares zero-downtime releases.</p>
            <div class="exec-viz mono" style="font-size:12px;">
              <div style="display:flex;justify-content:space-between;color:#71717A;"><span>PR #142 · billing-webhooks</span><span style="color:#4ADE80;">0 CVEs</span></div>
              <div style="color:#d4d4d8;line-height:1.65;">
                <div><span style="color:#4ADE80;">+</span> validateWebhookSig(payload)</div>
                <div><span style="color:#4ADE80;">+</span> runE2BProofs(52/52 passed)</div>
              </div>
              <div style="height:4px;background:rgba(255,255,255,0.08);"><div id="viz-cto-bar" style="height:100%;width:0%;background:#2373F4;"></div></div>
            </div>
          </div>
          <div class="exec-tools">
            <span class="tool-pill">${toolIcon('GitHub')}GitHub</span>
            <span class="tool-pill">${toolIcon('E2B Sandbox')}E2B</span>
            <span class="tool-pill">${toolIcon('Vercel')}Vercel</span>
          </div>
        </div>

        <!-- CMO -->
        <div class="exec-card" id="exec-1">
          <div>
            <div class="exec-top">
              <span class="exec-dept">02 · Marketing</span>
              <span class="exec-status"><i></i>ONLINE</span>
            </div>
            <div class="exec-avatar-row">
              <div class="exec-avatar">${execEmblem('cmo')}</div>
              <div>
                <div class="exec-name">Maya Patel</div>
                <div class="exec-role">Chief Marketing Officer</div>
              </div>
            </div>
            <p class="exec-desc">Designs launch banners in Canva, stages YouTube demos, and writes high-impact threads.</p>
            <div class="exec-viz">
              <div class="mono" style="display:flex;justify-content:space-between;font-size:11.5px;color:#71717A;"><span>CANVA · 4 EXPORT CARDS</span><span style="color:#F2F7A0;">2400×1260</span></div>
              <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;height:66px;align-items:end;">
                <div id="viz-cmo-0" style="background:linear-gradient(135deg,#2373F4,#091736);border:1px solid rgba(255,255,255,0.2);height:100%;"></div>
                <div id="viz-cmo-1" style="background:linear-gradient(135deg,#172554,#2373F4);border:1px solid rgba(255,255,255,0.2);height:82%;"></div>
                <div id="viz-cmo-2" style="background:linear-gradient(135deg,#111827,#F2F7A0);border:1px solid rgba(255,255,255,0.2);height:92%;"></div>
                <div id="viz-cmo-3" style="background:linear-gradient(135deg,#0f172a,#4ADE80);border:1px solid rgba(255,255,255,0.2);height:74%;"></div>
              </div>
              <div class="mono" style="font-size:11px;color:#4ADE80;">✓ YouTube + X thread staged</div>
            </div>
          </div>
          <div class="exec-tools">
            <span class="tool-pill">${toolIcon('Canva')}Canva</span>
            <span class="tool-pill">${toolIcon('YouTube')}YouTube</span>
            <span class="tool-pill">${toolIcon('X')}X</span>
          </div>
        </div>

        <!-- CFO -->
        <div class="exec-card" id="exec-2">
          <div>
            <div class="exec-top">
              <span class="exec-dept">03 · Finance</span>
              <span class="exec-status"><i></i>ONLINE</span>
            </div>
            <div class="exec-avatar-row">
              <div class="exec-avatar">${execEmblem('cfo')}</div>
              <div>
                <div class="exec-name">Alex Rivera</div>
                <div class="exec-role">Chief Financial Officer</div>
              </div>
            </div>
            <p class="exec-desc">Monitors Stripe MRR daily, catches subscription churn, and models live cash runway.</p>
            <div class="exec-viz">
              <div class="mono" style="display:flex;justify-content:space-between;font-size:12px;">
                <span style="color:#fff;font-weight:600;" id="viz-mrr-val">$34,800 MRR</span>
                <span style="color:#4ADE80;">+8.4% MoM</span>
              </div>
              <svg width="100%" height="62" viewBox="0 0 320 62" fill="none">
                <path d="M0 54 L48 48 L96 44 L144 38 L192 31 L240 22 L288 14 L320 8" stroke="#4ADE80" stroke-width="2.5" stroke-dasharray="360" id="viz-mrr-line" stroke-dashoffset="360"/>
                <path d="M0 54 L48 48 L96 44 L144 38 L192 31 L240 22 L288 14 L320 8 L320 62 L0 62 Z" fill="rgba(74,222,128,0.12)"/>
              </svg>
              <div class="mono" style="font-size:11px;color:#A1A1AA;">Runway buffer: <span style="color:#fff;">18.4 months</span></div>
            </div>
          </div>
          <div class="exec-tools">
            <span class="tool-pill">${toolIcon('Stripe')}Stripe</span>
            <span class="tool-pill">${toolIcon('Google Sheets')}Sheets</span>
            <span class="tool-pill">${toolIcon('Slack')}Slack</span>
          </div>
        </div>

        <!-- COO -->
        <div class="exec-card" id="exec-3">
          <div>
            <div class="exec-top">
              <span class="exec-dept">04 · Operations</span>
              <span class="exec-status"><i></i>ONLINE</span>
            </div>
            <div class="exec-avatar-row">
              <div class="exec-avatar">${execEmblem('coo')}</div>
              <div>
                <div class="exec-name">David Vance</div>
                <div class="exec-role">Chief Operating Officer</div>
              </div>
            </div>
            <p class="exec-desc">Resolves double-bookings, organizes Google Drive, and delivers your morning Slack brief.</p>
            <div class="exec-viz mono" style="font-size:11.5px;">
              <div style="display:flex;justify-content:space-between;color:#71717A;"><span>CALENDAR SYNC</span><span style="color:#4ADE80;">0 CONFLICTS</span></div>
              <div style="display:flex;flex-direction:column;gap:7px;">
                <div style="padding:5px 9px;background:rgba(35,115,244,0.16);border-left:2px solid #2373F4;color:#fff;">09:30 · Investor Update ✓</div>
                <div style="padding:5px 9px;background:rgba(74,222,128,0.14);border-left:2px solid #4ADE80;color:#fff;">11:00 · Customer Onboarding ✓</div>
              </div>
              <div style="font-size:11px;color:#A1A1AA;">Drive indexed · 142 docs sorted</div>
            </div>
          </div>
          <div class="exec-tools">
            <span class="tool-pill">${toolIcon('Gmail')}Gmail</span>
            <span class="tool-pill">${toolIcon('Google Calendar')}Calendar</span>
            <span class="tool-pill">${toolIcon('Notion')}Notion</span>
          </div>
        </div>
      </div>

      <!-- Live Telemetry Ticker -->
      <div class="ticker-bar" id="act2-ticker">
        <div class="ticker-label"><span style="width:7px;height:7px;background:#2373F4;display:inline-block;"></span>LIVE ACTIVITY</div>
        <div style="overflow:hidden;flex:1;">
          <div class="ticker-track" id="act2-ticker-track">
            <span><b style="color:#2373F4;">sarah.cto</b> → Audited PR #142 (52/52 tests passed)</span>
            <span><b style="color:#2373F4;">maya.cmo</b> → Rendered 4 launch banners in Canva</span>
            <span><b style="color:#2373F4;">alex.cfo</b> → Reconciled Stripe MRR: $34,800 (+8.4%)</span>
            <span><b style="color:#2373F4;">david.coo</b> → Cleared 3 Google Calendar conflicts</span>
            <span><b style="color:#FBBF24;">founder.gate</b> → Paused production deploy for 1-tap sign-off</span>
            <span><b style="color:#2373F4;">sarah.cto</b> → Audited PR #142 (52/52 tests passed)</span>
            <span><b style="color:#2373F4;">maya.cmo</b> → Rendered 4 launch banners in Canva</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         ACT 3: PLAIN-ENGLISH COMMAND -> PARALLEL ORCHESTRATION (11.2s - 17.7s)
         ============================================================ -->
    <section class="act" id="act-3">
      <div class="act3-top" id="act3-top">
        <span class="eyebrow">How Lloura Works</span>
        <h2 class="act3-title">Ask in plain English. <span style="color:#2373F4;font-weight:400;">Watch every department execute.</span></h2>
      </div>

      <!-- Command Prompt Bar -->
      <div class="cmd-shell" id="cmd-shell">
        <div class="cmd-left">
          ${llouraLogoSVG(40)}
          <div>
            <div class="mono" style="font-size:11px;letter-spacing:0.15em;color:#2373F4;text-transform:uppercase;margin-bottom:4px;">LLOURA CENTRAL INTELLIGENCE</div>
            <div class="cmd-prompt-text"><span id="cmd-typed"></span><span class="cmd-caret" id="cmd-caret"></span></div>
          </div>
        </div>
        <div class="cmd-run-badge" id="cmd-badge">ENTER COMMAND</div>
      </div>

      <!-- 3 Parallel Execution Lanes -->
      <div class="lanes-grid">
        <!-- Lane 0: Engineering -->
        <div class="lane-card" id="lane-0">
          <div class="lane-head">
            <div>
              <div class="lane-op">Sarah Chen</div>
              <div class="lane-role">CTO · Production Release</div>
            </div>
            <span class="mono" style="font-size:12px;color:#4ADE80;" id="lane0-meta">STANDBY</span>
          </div>
          <div class="lane-step" id="l0-s0">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('GitHub')}GitHub · PR #142</span>
              <span class="lane-step-status" id="l0-s0-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Audited 14 changed files for regressions · 0 CVEs found</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l0-s0-bar"></div></div>
          </div>
          <div class="lane-step" id="l0-s1">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('E2B Sandbox')}E2B Sandbox</span>
              <span class="lane-step-status" id="l0-s1-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Isolated micro-VM · 52/52 unit & integration tests passed</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l0-s1-bar"></div></div>
          </div>
          <div class="lane-step" id="l0-s2">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('Vercel')}Vercel · Deploy v2.4</span>
              <span class="lane-step-status" id="l0-s2-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Release bundle signed — paused for Founder 1-tap sign-off</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l0-s2-bar"></div></div>
          </div>
        </div>

        <!-- Lane 1: Marketing -->
        <div class="lane-card" id="lane-1">
          <div class="lane-head">
            <div>
              <div class="lane-op">Maya Patel</div>
              <div class="lane-role">CMO · Launch Campaign</div>
            </div>
            <span class="mono" style="font-size:12px;color:#4ADE80;" id="lane1-meta">STANDBY</span>
          </div>
          <div class="lane-step" id="l1-s0">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('Canva')}Canva · Brand Kit</span>
              <span class="lane-step-status" id="l1-s0-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Rendered 4 launch visual cards formatted for X & LinkedIn</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l1-s0-bar"></div></div>
          </div>
          <div class="lane-step" id="l1-s1">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('YouTube')}YouTube · Walkthrough</span>
              <span class="lane-step-status" id="l1-s1-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Uploaded product walkthrough unlisted with chapters & tags</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l1-s1-bar"></div></div>
          </div>
          <div class="lane-step" id="l1-s2">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('X')}X · Launch Thread</span>
              <span class="lane-step-status" id="l1-s2-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Drafted 6-part launch thread — awaiting Founder approval</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l1-s2-bar"></div></div>
          </div>
        </div>

        <!-- Lane 2: Finance -->
        <div class="lane-card" id="lane-2">
          <div class="lane-head">
            <div>
              <div class="lane-op">Alex Rivera</div>
              <div class="lane-role">CFO · Runway & Cash Flow</div>
            </div>
            <span class="mono" style="font-size:12px;color:#4ADE80;" id="lane2-meta">STANDBY</span>
          </div>
          <div class="lane-step" id="l2-s0">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('Stripe')}Stripe · Live Revenue</span>
              <span class="lane-step-status" id="l2-s0-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Reconciled $34,800 MRR (+8.4% MoM) · 0 failed charges</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l2-s0-bar"></div></div>
          </div>
          <div class="lane-step" id="l2-s1">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('Google Sheets')}Google Sheets · Model</span>
              <span class="lane-step-status" id="l2-s1-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Updated runway forecast: 18.4 months operating buffer</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l2-s1-bar"></div></div>
          </div>
          <div class="lane-step" id="l2-s2">
            <div class="lane-step-top">
              <span class="lane-step-tool">${toolIcon('Slack')}Slack · Founder Brief</span>
              <span class="lane-step-status" id="l2-s2-st">QUEUED</span>
            </div>
            <div class="lane-step-desc">Delivered plain-English daily cash & burn summary</div>
            <div class="lane-bar-bg"><div class="lane-bar-fill" id="l2-s2-bar"></div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         ACT 4: LIVE PRODUCT CONSOLE & ONE-TAP FOUNDER GATE (17.5s - 25.0s)
         ============================================================ -->
    <section class="act" id="act-4">
      <div class="console-stage" id="console-stage">
        <div class="console-winbar">
          <div style="display:flex;align-items:center;">
            <div class="win-dots"><span></span><span></span><span></span></div>
            <div class="win-url">app.lloura.ai / runtime / production-deploy</div>
          </div>
          <div class="win-tele">
            <span style="color:#4ADE80;">● 8 OPERATORS ONLINE</span>
            <span style="color:#2373F4;">LATENCY 284ms</span>
          </div>
        </div>

        <div class="console-body">
          <!-- Left Sidebar: Active Operator -->
          <div class="console-left">
            <div>
              <span class="mono" style="display:inline-block;padding:5px 12px;font-size:11.5px;letter-spacing:0.14em;color:#2373F4;border:1px solid rgba(35,115,244,0.45);margin-bottom:18px;">ACTIVE OPERATOR</span>
              <div style="display:flex;align-items:center;gap:18px;margin-bottom:24px;">
                <div class="exec-avatar" style="width:68px;height:68px;">${execEmblem('cto')}</div>
                <div>
                  <div style="font-size:30px;font-weight:400;letter-spacing:-0.02em;">Sarah Chen</div>
                  <div class="mono" style="font-size:13.5px;color:#2373F4;margin-top:4px;">Chief Technology Officer</div>
                </div>
              </div>
              <div style="padding:20px;border:1px solid rgba(255,255,255,0.1);background:#06070a;margin-bottom:24px;">
                <div class="mono" style="font-size:11px;letter-spacing:0.14em;color:#71717A;margin-bottom:8px;">CURRENT MANDATE</div>
                <div style="font-size:17px;line-height:1.5;color:#e4e4e7;">Review PR #142, execute test proofs in E2B sandbox, and deploy v2.4 to production.</div>
              </div>

              <div class="mono" style="font-size:11px;letter-spacing:0.14em;color:#71717A;margin-bottom:12px;">CONNECTED TOOLS</div>
              <div style="display:flex;flex-wrap:wrap;gap:10px;">
                <span class="tool-pill">${toolIcon('GitHub')}GitHub</span>
                <span class="tool-pill">${toolIcon('E2B Sandbox')}E2B Sandbox</span>
                <span class="tool-pill">${toolIcon('Linear')}Linear</span>
                <span class="tool-pill">${toolIcon('Vercel')}Vercel</span>
              </div>
            </div>

            <div style="padding-top:22px;border-top:1px solid rgba(255,255,255,0.1);display:grid;grid-template-columns:1fr 1fr;gap:18px;">
              <div>
                <div class="mono" style="font-size:11px;color:#71717A;letter-spacing:0.12em;">TEST PROOFS</div>
                <div class="mono" style="font-size:26px;color:#4ADE80;margin-top:4px;">52 / 52</div>
              </div>
              <div>
                <div class="mono" style="font-size:11px;color:#71717A;letter-spacing:0.12em;">SECURITY SCAN</div>
                <div class="mono" style="font-size:26px;color:#ffffff;margin-top:4px;">0 CVEs</div>
              </div>
            </div>
          </div>

          <!-- Right Panel: Execution Pipeline & Founder Gate -->
          <div class="console-right">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;">
                <span class="eyebrow">Live Execution Ledger</span>
                <span class="mono" style="font-size:13px;color:#71717A;">RELEASE v2.4.0 · SIGNED BUNDLE</span>
              </div>

              <div class="c-step-row" id="c-row-0">
                <span class="mono" style="color:#2373F4;font-weight:600;">01</span>
                <span class="mono" style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;">${toolIcon('GitHub')}GitHub</span>
                <span style="font-size:16px;color:#e4e4e7;">Audited PR #142 (14 files) · Zero regressions</span>
                <span class="mono" style="text-align:right;font-size:12px;color:#4ADE80;font-weight:600;">✓ VERIFIED</span>
              </div>

              <div class="c-step-row" id="c-row-1">
                <span class="mono" style="color:#2373F4;font-weight:600;">02</span>
                <span class="mono" style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;">${toolIcon('E2B Sandbox')}E2B VM</span>
                <span style="font-size:16px;color:#e4e4e7;">Ran 52 unit & integration tests in 1.4s</span>
                <span class="mono" style="text-align:right;font-size:12px;color:#4ADE80;font-weight:600;">✓ PASSED</span>
              </div>

              <div class="c-step-row" id="c-row-2">
                <span class="mono" style="color:#2373F4;font-weight:600;">03</span>
                <span class="mono" style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;">${toolIcon('Linear')}Linear</span>
                <span style="font-size:16px;color:#e4e4e7;">Linked proofs to ENG-402 · Ready for Deploy</span>
                <span class="mono" style="text-align:right;font-size:12px;color:#4ADE80;font-weight:600;">✓ SYNCED</span>
              </div>
            </div>

            <!-- THE FOUNDER GATE CARD -->
            <div class="gate-box" id="founder-gate-box">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                <span class="mono" id="gate-status-badge" style="font-size:13px;letter-spacing:0.15em;font-weight:700;color:#FBBF24;display:inline-flex;align-items:center;gap:10px;">
                  <span id="gate-dot" style="width:9px;height:9px;background:#FBBF24;display:inline-block;"></span>
                  HUMAN FOUNDER GATE ACTIVE
                </span>
                <span class="mono" style="font-size:12.5px;color:#A1A1AA;">STEP 04 / PRODUCTION WRITE</span>
              </div>

              <div style="font-size:32px;font-weight:400;letter-spacing:-0.02em;margin-bottom:10px;">Deploy v2.4 to Production</div>
              <div style="font-size:17px;color:#A1A1AA;margin-bottom:24px;line-height:1.5;">
                Big moves — releasing code, transferring money, or publishing publicly — always pause and wait for your one-tap approval.
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;padding-top:20px;border-top:1px solid rgba(255,255,255,0.12);">
                <div style="flex:1;margin-right:32px;">
                  <div class="mono" id="gate-deploy-caption" style="font-size:13px;color:#A1A1AA;margin-bottom:8px;">Awaiting cryptographic founder signature...</div>
                  <div style="height:5px;background:rgba(255,255,255,0.1);overflow:hidden;">
                    <div id="gate-deploy-bar" style="height:100%;width:0%;background:#4ADE80;"></div>
                  </div>
                </div>
                <div class="gate-btn" id="gate-btn">
                  <span id="gate-btn-label">AUTHORIZE DEPLOY →</span>
                </div>
              </div>
            </div>

            <!-- Live Approval Toast Overlay (slides in after approve) -->
            <div id="deploy-live-toast" style="position:absolute;top:14px;right:42px;background:#04150b;border:1px solid #4ADE80;border-left:4px solid #4ADE80;padding:10px 18px;opacity:0;transform:translateX(40px);">
              <div class="mono" style="font-size:11.5px;color:#4ADE80;font-weight:700;letter-spacing:0.12em;">✓ v2.4 LIVE ON VERCEL</div>
              <div class="mono" style="font-size:11px;color:#d4d4d8;margin-top:3px;">Zero downtime · Audit hash 0x8f4e...c91a</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Animated Vector Cursor -->
      <svg id="cursor-el" viewBox="0 0 32 32" fill="none">
        <path d="M5 3L25 14.5L15.5 17L11 26.5L5 3Z" fill="#FFFFFF" stroke="#000000" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </section>

    <!-- ============================================================
         ACT 5: 18+ NATIVE INTEGRATIONS CONSTELLATION (24.8s - 30.0s)
         ============================================================ -->
    <section class="act" id="act-5">
      <div id="constellation-nodes" style="position:absolute;inset:0;">
        ${CONSTELLATION_TOOLS.map((name, idx) => `
          <div class="tool-node" id="cnode-${idx}">
            ${toolIcon(name)}
            <span class="tool-node-name">${name}</span>
          </div>
        `).join('')}
      </div>

      <div class="act5-center-copy" id="act5-center">
        <div style="display:inline-flex;align-items:center;justify-content:center;width:104px;height:104px;border-radius:50%;background:radial-gradient(circle, rgba(35,115,244,0.38) 0%, rgba(0,0,0,0.95) 72%);border:1px solid rgba(35,115,244,0.65);margin-bottom:22px;">
          ${llouraLogoSVG(64)}
        </div>
        <div style="background:rgba(0,0,0,0.82);padding:18px 36px;border:1px solid rgba(255,255,255,0.12);border-top:2px solid #2373F4;">
          <div class="eyebrow" style="margin-bottom:10px;">Connected Ecosystem</div>
          <div style="font-size:46px;font-weight:300;letter-spacing:-0.025em;line-height:1.1;">18+ Native Tools.</div>
          <div class="mono" style="font-size:15px;color:#A1A1AA;margin-top:10px;letter-spacing:0.08em;">TWO-CLICK OAUTH · ZERO CODE · READY IN 5 MIN</div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         ACT 6: BANK-GRADE SECURITY & FOUNDER VAULT (29.8s - 35.0s)
         ============================================================ -->
    <section class="act" id="act-6">
      <div class="act6-header" id="act6-header">
        <span class="eyebrow">Safety & Control</span>
        <h2 class="act6-title">You always hold the keys.</h2>
      </div>

      <!-- Central Shield SVG + Left/Right Vault Nodes -->
      <div id="vault-stage" style="position:absolute;left:0;right:0;top:250px;height:444px;">
        <!-- Left Encrypted Data Node -->
        <div id="vault-left" style="position:absolute;left:112px;top:156px;width:248px;background:rgba(6,7,10,0.95);border:1px solid rgba(255,255,255,0.16);border-top:2px solid #2373F4;padding:22px 24px;">
          <div class="mono" style="font-size:12px;font-weight:700;color:#2373F4;letter-spacing:0.14em;margin-bottom:6px;">ENCRYPTED INPUT</div>
          <div style="font-size:21px;font-weight:500;">Private Company Data</div>
          <div class="mono" style="font-size:12.5px;color:#71717A;margin-top:6px;">AES-256 · ZERO TRAINING</div>
        </div>

        <!-- Center Shield Mark -->
        <div id="vault-shield" style="position:absolute;left:50%;top:222px;transform:translate(-50%,-50%);">
          <svg width="136" height="156" viewBox="-50 -52 100 112" fill="none">
            <path d="M 0 -46 Q 38 -46 40 -12 Q 42 32 0 52 Q -42 32 -40 -12 Q -38 -46 0 -46 Z" fill="#04070e" stroke="#2373F4" stroke-width="3"/>
            <path d="M 0 -36 Q 29 -36 31 -10 Q 32 24 0 40 Q -32 24 -31 -10 Q -29 -36 0 -36 Z" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
            <circle cx="0" cy="-8" r="9.5" fill="#2373F4"/>
            <path d="M -4 -5 L 4 -5 L 6.5 21 L -6.5 21 Z" fill="#2373F4"/>
            <circle cx="0" cy="-8" r="3.2" fill="#F2F7A0"/>
          </svg>
        </div>

        <!-- Right Founder Gate Node -->
        <div id="vault-right" style="position:absolute;right:112px;top:156px;width:248px;background:rgba(6,7,10,0.95);border:1px solid rgba(74,222,128,0.35);border-top:2px solid #4ADE80;padding:22px 24px;">
          <div class="mono" style="font-size:12px;font-weight:700;color:#4ADE80;letter-spacing:0.14em;margin-bottom:6px;">ONE-TAP GATE</div>
          <div style="font-size:21px;font-weight:500;">Founder Sign-Off</div>
          <div class="mono" style="font-size:12.5px;color:#71717A;margin-top:6px;">100% HUMAN CONTROL</div>
        </div>
      </div>

      <!-- 3 Security Pillars -->
      <div class="sec-pillars">
        <div class="sec-card" id="sec-0">
          <div class="sec-num">01 / GUARANTEE</div>
          <div class="sec-h">One-Tap Sign-Off</div>
          <div class="sec-p">Deploying code, paying money, or posting publicly always waits for your green light.</div>
        </div>
        <div class="sec-card" id="sec-1">
          <div class="sec-num">02 / GUARANTEE</div>
          <div class="sec-h">Bank-Grade Privacy</div>
          <div class="sec-p">End-to-end AES-256 encryption. Your company data is isolated and never used to train models.</div>
        </div>
        <div class="sec-card" id="sec-2">
          <div class="sec-num">03 / GUARANTEE</div>
          <div class="sec-h">Full Audit Visibility</div>
          <div class="sec-p">A clear, plain-English cryptographic log of every single action taken across every tool.</div>
        </div>
      </div>
    </section>

    <!-- ============================================================
         ACT 7: BENCHMARK IMPACT & ICONIC FINALE LOCKUP (34.8s - 40.0s)
         ============================================================ -->
    <section class="act" id="act-7">
      <!-- Phase 7a: Metrics Strip (34.8s - 37.0s) -->
      <div class="metrics-strip" id="metrics-strip">
        <div class="metric-box" id="met-0">
          <div class="metric-val" id="met-val-0">00</div>
          <div class="metric-lbl">Departments</div>
          <div class="metric-desc">Handled autonomously</div>
        </div>
        <div class="metric-box" id="met-1">
          <div class="metric-val" id="met-val-1">24/7</div>
          <div class="metric-lbl">Always On</div>
          <div class="metric-desc">Never stops working</div>
        </div>
        <div class="metric-box" id="met-2">
          <div class="metric-val" id="met-val-2">0+</div>
          <div class="metric-lbl">Native Tools</div>
          <div class="metric-desc">Plugs into your stack</div>
        </div>
        <div class="metric-box" id="met-3">
          <div class="metric-val" id="met-val-3">0%</div>
          <div class="metric-lbl">In Control</div>
          <div class="metric-desc">You approve big moves</div>
        </div>
      </div>

      <!-- Phase 7b: Final Brand Lockup (36.7s - 40.0s) -->
      <div class="finale-lockup" id="finale-lockup" style="opacity:0;">
        <div class="finale-brand" id="finale-brand">
          ${llouraLogoSVG(84)}
          <span class="finale-wordmark">Lloura</span>
        </div>
        <h2 class="finale-h">
          <span class="mask-line"><span class="mask-inner" id="fin-line-1">Ship like a 50-person company.</span></span>
          <span class="mask-line"><span class="mask-inner accent" id="fin-line-2">All by yourself.</span></span>
        </h2>
        <div class="finale-cta" id="finale-cta">
          <span style="color:#2373F4;font-weight:700;">LLOURA.AI</span>
          <span style="color:rgba(255,255,255,0.22);">|</span>
          <span>START FREE IN UNDER 5 MINUTES</span>
        </div>
      </div>
    </section>
  `;
}

function showAct(el, opacity) {
  if (opacity <= 0.002) {
    el.style.opacity = '0';
    el.style.visibility = 'hidden';
  } else {
    el.style.visibility = 'visible';
    el.style.opacity = opacity.toFixed(4);
  }
}

function setMaskedReveal(el, progress, fromY = 108) {
  const p = easeOutExpo(clamp(progress));
  const y = lerp(fromY, 0, p);
  el.style.transform = `translate3d(0, ${y.toFixed(2)}%, 0)`;
  el.style.opacity = clamp(p * 1.4).toFixed(4);
}

export function updateScenes(t, totalDuration = 40.0) {
  // === GLOBAL HUD ===
  const hudBrand = document.getElementById('hud-brand');
  const hudMeta = document.getElementById('hud-meta');
  const hudLabel = document.getElementById('hud-act-label');
  const hudProg = document.getElementById('hud-progress');

  const hudAlpha = smoothstep(3.2, 4.0, t) * (1 - smoothstep(36.6, 37.3, t));
  hudBrand.style.opacity = hudAlpha.toFixed(4);
  hudMeta.style.opacity = (smoothstep(0.3, 0.9, t) * (1 - smoothstep(39.0, 39.8, t))).toFixed(4);
  hudProg.style.width = `${(clamp(t / totalDuration) * 100).toFixed(3)}%`;

  for (const [start, end, label] of ACT_LABELS) {
    if (t >= start && t < end) {
      hudLabel.textContent = label;
      break;
    }
  }

  // =========================================================================
  // ACT 1: CHAOS -> GRAVITY SPARK -> HERO LOCKUP (0.0s - 5.6s)
  // =========================================================================
  const act1 = document.getElementById('act-1');
  const act1Alpha = 1 - smoothstep(5.0, 5.55, t);
  showAct(act1, act1Alpha);

  if (act1Alpha > 0.002) {
    // Chaos cards enter staggered 0.1s..0.9s, drift, then implode into center (1.95s..2.52s)
    const implode = easeInOutExpo(invLerp(1.95, 2.52, t));
    const chaosFade = 1 - smoothstep(2.42, 2.65, t);

    CHAOS_ITEMS.forEach((c, i) => {
      const el = document.getElementById(`chaos-${i}`);
      const ent = easeOutBack(invLerp(0.08 + i * 0.11, 0.62 + i * 0.11, t), 1.2);
      const driftX = Math.sin(t * 2.4 + i * 1.3) * 12;
      const driftY = Math.cos(t * 2.1 + i * 1.7) * 10;
      const curX = lerp(c.x + driftX, 825, implode);
      const curY = lerp(c.y + driftY, 495, implode);
      const sc = lerp(lerp(0.72, 1.0, clamp(ent)), 0.12, implode);
      const rot = lerp(c.rot, c.rot * 6, implode);

      el.style.left = `${curX.toFixed(1)}px`;
      el.style.top = `${curY.toFixed(1)}px`;
      el.style.transform = `scale(${sc.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
      el.style.opacity = (clamp(ent * 1.5) * chaosFade).toFixed(4);
    });

    const cBadge = document.getElementById('chaos-center-badge');
    const cEnt = easeOutExpo(invLerp(0.15, 0.9, t));
    const cScale = lerp(0.88, 1.0, cEnt) * lerp(1.0, 0.35, implode);
    cBadge.style.transform = `translate(-50%, -50%) scale(${cScale.toFixed(4)})`;
    cBadge.style.opacity = (cEnt * chaosFade).toFixed(4);

    // Logo Spark burst at 2.48s -> glides smoothly out at 3.55s
    const logoSpark = document.getElementById('act1-logo-spark');
    const logoIn = easeOutBack(invLerp(2.46, 3.05, t), 1.6);
    const logoSlide = easeInOutQuart(invLerp(3.05, 3.72, t));
    const lx = lerp(960, 148, logoSlide);
    const ly = lerp(540, 186, logoSlide);
    const lScale = lerp(0.15, 1.0, logoIn) * lerp(1.0, 0.52, logoSlide);
    const lRot = lerp(-120, 0, easeOutExpo(invLerp(2.46, 3.25, t)));
    logoSpark.style.left = `${lx.toFixed(1)}px`;
    logoSpark.style.top = `${ly.toFixed(1)}px`;
    logoSpark.style.transform = `translate(-50%, -50%) scale(${lScale.toFixed(4)}) rotate(${lRot.toFixed(2)}deg)`;
    logoSpark.style.opacity = (smoothstep(2.45, 2.75, t) * (1 - smoothstep(4.9, 5.4, t))).toFixed(4);

    // Hero Typography masked reveal
    const heroEl = document.getElementById('act1-hero');
    const heroExitY = lerp(0, -45, smoothstep(5.0, 5.55, t));
    heroEl.style.transform = `translate3d(0, ${heroExitY.toFixed(1)}px, 0)`;

    setMaskedReveal(document.getElementById('act1-eyebrow'), invLerp(3.25, 3.75, t));
    setMaskedReveal(document.getElementById('act1-h1-a'), invLerp(3.38, 4.02, t));
    setMaskedReveal(document.getElementById('act1-h1-b'), invLerp(3.56, 4.22, t));

    const lead = document.getElementById('act1-lead');
    const leadP = easeOutQuart(invLerp(3.78, 4.42, t));
    lead.style.opacity = leadP.toFixed(4);
    lead.style.transform = `translate3d(0, ${lerp(24, 0, leadP).toFixed(1)}px, 0)`;

    const rule = document.getElementById('act1-rule');
    const ruleP = easeOutExpo(invLerp(3.85, 4.65, t));
    rule.style.width = `${(ruleP * 320).toFixed(1)}px`;
  }

  // =========================================================================
  // ACT 2: DAY-ONE AI EXECUTIVE TEAM (5.1s - 11.5s)
  // =========================================================================
  const act2 = document.getElementById('act-2');
  const act2In = smoothstep(5.15, 5.65, t);
  const act2Out = 1 - smoothstep(10.85, 11.45, t);
  showAct(act2, act2In * act2Out);

  if (act2In * act2Out > 0.002) {
    const hdr = document.getElementById('act2-header');
    const hdrP = easeOutExpo(invLerp(5.2, 5.95, t));
    hdr.style.opacity = hdrP.toFixed(4);
    hdr.style.transform = `translate3d(0, ${lerp(28, 0, hdrP).toFixed(1)}px, 0)`;

    for (let i = 0; i < 4; i++) {
      const card = document.getElementById(`exec-${i}`);
      const cp = easeOutExpo(invLerp(5.55 + i * 0.16, 6.45 + i * 0.16, t));
      const exitY = lerp(0, -34, smoothstep(10.85 + i * 0.05, 11.4, t));
      card.style.opacity = cp.toFixed(4);
      card.style.transform = `translate3d(0, ${(lerp(56, 0, cp) + exitY).toFixed(1)}px, 0)`;
    }

    // Live micro-visualizations inside Executive Cards
    const ctoBar = document.getElementById('viz-cto-bar');
    ctoBar.style.width = `${(easeInOutQuart(invLerp(6.2, 9.4, t)) * 100).toFixed(1)}%`;

    for (let j = 0; j < 4; j++) {
      const tile = document.getElementById(`viz-cmo-${j}`);
      const tp = easeOutBack(invLerp(6.5 + j * 0.22, 7.2 + j * 0.22, t), 1.3);
      tile.style.transform = `scaleY(${clamp(tp, 0.05, 1.05).toFixed(3)})`;
      tile.style.transformOrigin = 'bottom center';
    }

    const mrrP = easeOutExpo(invLerp(6.6, 9.6, t));
    const mrrNum = Math.round(lerp(26400, 34800, mrrP));
    document.getElementById('viz-mrr-val').textContent = `$${mrrNum.toLocaleString()} MRR`;
    document.getElementById('viz-mrr-line').setAttribute('stroke-dashoffset', (360 * (1 - mrrP)).toFixed(1));

    // Smooth ticker scroll
    const track = document.getElementById('act2-ticker-track');
    const shift = ((t - 5.2) * 115) % 1650;
    track.style.transform = `translate3d(${-shift.toFixed(1)}px, 0, 0)`;
  }

  // =========================================================================
  // ACT 3: PLAIN-ENGLISH COMMAND -> MULTI-AGENT ORCHESTRATION (11.1s - 17.8s)
  // =========================================================================
  const act3 = document.getElementById('act-3');
  const act3In = smoothstep(11.15, 11.7, t);
  const act3Out = 1 - smoothstep(17.15, 17.75, t);
  showAct(act3, act3In * act3Out);

  if (act3In * act3Out > 0.002) {
    const topEl = document.getElementById('act3-top');
    const topP = easeOutExpo(invLerp(11.2, 11.9, t));
    topEl.style.opacity = topP.toFixed(4);
    topEl.style.transform = `translate3d(0, ${lerp(26, 0, topP).toFixed(1)}px, 0)`;

    // Command shell entrance
    const shell = document.getElementById('cmd-shell');
    const shellP = easeOutExpo(invLerp(11.35, 12.1, t));
    shell.style.opacity = shellP.toFixed(4);
    shell.style.transform = `translate3d(0, ${lerp(24, 0, shellP).toFixed(1)}px, 0) scale(${lerp(0.96, 1.0, shellP).toFixed(4)})`;

    // Typewriter command prompt (11.65s -> 13.25s)
    const typeP = invLerp(11.65, 13.25, t);
    const charCount = Math.floor(typeP * COMMAND_STRING.length);
    document.getElementById('cmd-typed').textContent = COMMAND_STRING.slice(0, charCount);
    const caretOn = typeP < 1 ? (Math.floor(t * 9) % 2 === 0 ? 1 : 0.2) : 0;
    document.getElementById('cmd-caret').style.opacity = caretOn.toString();

    // Badge switches on execution fire (13.35s)
    const badge = document.getElementById('cmd-badge');
    if (t >= 13.35) {
      badge.textContent = '● ORCHESTRATING 3 TEAMS';
      badge.style.background = '#092416';
      badge.style.color = '#4ADE80';
      badge.style.border = '1px solid #4ADE80';
    } else {
      badge.textContent = 'PRESS ENTER ↵';
      badge.style.background = '#2373F4';
      badge.style.color = '#ffffff';
      badge.style.border = 'none';
    }

    // 3 Parallel Lanes animate in and execute steps
    const laneConfigs = [
      { id: 0, start: 13.45, labels: ['VERIFIED', 'PASSED', 'FOUNDER GATE'], colors: ['#4ADE80', '#4ADE80', '#FBBF24'] },
      { id: 1, start: 13.60, labels: ['RENDERED', 'STAGED', 'FOUNDER GATE'], colors: ['#4ADE80', '#4ADE80', '#FBBF24'] },
      { id: 2, start: 13.75, labels: ['AUDITED', 'SYNCED', 'DELIVERED'], colors: ['#4ADE80', '#4ADE80', '#4ADE80'] },
    ];

    laneConfigs.forEach((lc, idx) => {
      const laneEl = document.getElementById(`lane-${idx}`);
      const lp = easeOutExpo(invLerp(12.2 + idx * 0.14, 13.0 + idx * 0.14, t));
      laneEl.style.opacity = lp.toFixed(4);
      laneEl.style.transform = `translate3d(0, ${lerp(42, 0, lp).toFixed(1)}px, 0)`;

      const meta = document.getElementById(`lane${idx}-meta`);
      if (t < lc.start) {
        meta.textContent = 'STANDBY';
        meta.style.color = '#71717A';
      } else if (t < lc.start + 2.7) {
        meta.textContent = '● EXECUTING';
        meta.style.color = '#2373F4';
      } else {
        meta.textContent = idx < 2 ? 'PAUSED · GATE' : '✓ COMPLETE';
        meta.style.color = idx < 2 ? '#FBBF24' : '#4ADE80';
      }

      for (let s = 0; s < 3; s++) {
        const sStart = lc.start + s * 0.82;
        const sEnd = sStart + 0.78;
        const sp = invLerp(sStart, sEnd, t);
        const bar = document.getElementById(`l${idx}-s${s}-bar`);
        const st = document.getElementById(`l${idx}-s${s}-st`);
        const stepBox = document.getElementById(`l${idx}-s${s}`);

        bar.style.width = `${(easeOutQuart(sp) * 100).toFixed(1)}%`;
        if (sp <= 0) {
          st.textContent = 'QUEUED';
          st.style.color = '#71717A';
          st.style.background = 'rgba(255,255,255,0.04)';
          bar.style.background = '#2373F4';
          stepBox.style.borderColor = 'rgba(255,255,255,0.08)';
        } else if (sp < 1) {
          st.textContent = 'RUNNING...';
          st.style.color = '#5B9BFF';
          st.style.background = 'rgba(35,115,244,0.16)';
          bar.style.background = '#2373F4';
          stepBox.style.borderColor = 'rgba(35,115,244,0.55)';
        } else {
          st.textContent = lc.labels[s];
          const col = lc.colors[s];
          st.style.color = col;
          st.style.background = col === '#4ADE80' ? 'rgba(74,222,128,0.14)' : 'rgba(251,191,36,0.16)';
          bar.style.background = col;
          stepBox.style.borderColor = col === '#4ADE80' ? 'rgba(74,222,128,0.35)' : 'rgba(251,191,36,0.5)';
        }
      }
    });
  }

  // =========================================================================
  // ACT 4: LIVE PRODUCT CONSOLE & ONE-TAP FOUNDER GATE (17.4s - 25.1s)
  // =========================================================================
  const act4 = document.getElementById('act-4');
  const act4In = smoothstep(17.45, 18.05, t);
  const act4Out = 1 - smoothstep(24.35, 24.95, t);
  showAct(act4, act4In * act4Out);

  if (act4In * act4Out > 0.002) {
    const stage = document.getElementById('console-stage');
    const enterP = easeOutExpo(invLerp(17.5, 18.5, t));
    // Subtle cinematic push-in toward the Founder Gate button right before the tap!
    const pushIn = easeInOutQuart(invLerp(19.8, 21.4, t)) * (1 - easeInOutQuart(invLerp(22.6, 23.8, t)));
    const camScale = lerp(0.94, 1.0, enterP) + pushIn * 0.032;
    const camX = -pushIn * 36;
    const camY = lerp(34, 0, enterP) - pushIn * 14;
    stage.style.transform = `translate3d(${camX.toFixed(1)}px, ${camY.toFixed(1)}px, 0) scale(${camScale.toFixed(4)})`;

    // Stagger verified rows
    for (let r = 0; r < 3; r++) {
      const row = document.getElementById(`c-row-${r}`);
      const rp = easeOutExpo(invLerp(18.0 + r * 0.25, 18.75 + r * 0.25, t));
      row.style.opacity = rp.toFixed(4);
      row.style.transform = `translate3d(${lerp(24, 0, rp).toFixed(1)}px, 0, 0)`;
    }

    // Founder Gate Box & Cursor Tap Choreography (Tap at t = 21.60s!)
    const gateBox = document.getElementById('founder-gate-box');
    const gateBadge = document.getElementById('gate-status-badge');
    const gateBtn = document.getElementById('gate-btn');
    const gateBtnLabel = document.getElementById('gate-btn-label');
    const deployCap = document.getElementById('gate-deploy-caption');
    const deployBar = document.getElementById('gate-deploy-bar');
    const liveToast = document.getElementById('deploy-live-toast');
    const cursor = document.getElementById('cursor-el');

    const gp = easeOutExpo(invLerp(18.85, 19.6, t));
    gateBox.style.opacity = gp.toFixed(4);
    gateBox.style.transform = `translate3d(0, ${lerp(28, 0, gp).toFixed(1)}px, 0)`;

    const isApproved = t >= 21.6;
    // Cursor swoops from (1060, 440) -> Authorize Deploy button center (1592, 854)
    const curAlpha = smoothstep(20.1, 20.45, t) * (1 - smoothstep(22.4, 23.0, t));
    const curMove = easeInOutQuart(invLerp(20.2, 21.45, t));
    const cx = lerp(1060, 1592, curMove);
    const cy = lerp(440, 854, curMove) - Math.sin(curMove * Math.PI) * 52;
    // Click dip between 21.52s and 21.74s
    const clickDip = Math.exp(-Math.pow((t - 21.6) / 0.08, 2));
    const curScale = 1 - clickDip * 0.22;

    cursor.style.opacity = curAlpha.toFixed(4);
    cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${curScale.toFixed(3)})`;

    if (isApproved) {
      gateBox.classList.add('approved');
      gateBtn.classList.add('approved');
      gateBtn.style.transform = `scale(${(1 - clickDip * 0.07).toFixed(4)})`;
      gateBadge.innerHTML = `<span style="width:9px;height:9px;background:#4ADE80;display:inline-block;"></span>AUTHORIZED BY FOUNDER · CRYPTOGRAPHICALLY SIGNED`;
      gateBadge.style.color = '#4ADE80';
      gateBtnLabel.textContent = '✓ AUTHORIZED';

      const depP = easeOutQuart(invLerp(21.65, 22.85, t));
      deployBar.style.width = `${(depP * 100).toFixed(1)}%`;
      deployCap.textContent = depP >= 0.99
        ? 'v2.4 live on production · 0 errors · Audit ledger signed'
        : `Deploying signed release bundle... ${Math.round(depP * 100)}%`;
      deployCap.style.color = '#4ADE80';

      const toastP = easeOutExpo(invLerp(22.75, 23.4, t));
      liveToast.style.opacity = toastP.toFixed(4);
      liveToast.style.transform = `translate3d(${lerp(42, 0, toastP).toFixed(1)}px, 0, 0)`;
    } else {
      gateBox.classList.remove('approved');
      gateBtn.classList.remove('approved');
      gateBtn.style.transform = `scale(${(1 + (curMove > 0.85 ? 0.03 : 0) - clickDip * 0.07).toFixed(4)})`;
      const pulse = 0.65 + 0.35 * Math.sin(t * 7.5);
      gateBadge.innerHTML = `<span style="width:9px;height:9px;background:#FBBF24;display:inline-block;opacity:${pulse.toFixed(2)};"></span>HUMAN FOUNDER GATE ACTIVE`;
      gateBadge.style.color = '#FBBF24';
      gateBtnLabel.textContent = 'AUTHORIZE DEPLOY →';
      deployBar.style.width = '0%';
      deployCap.textContent = 'Awaiting cryptographic founder signature...';
      deployCap.style.color = '#A1A1AA';
      liveToast.style.opacity = '0';
    }
  }

  // =========================================================================
  // ACT 5: 18+ NATIVE INTEGRATIONS CONSTELLATION (24.6s - 30.2s)
  // =========================================================================
  const act5 = document.getElementById('act-5');
  const act5In = smoothstep(24.65, 25.3, t);
  const act5Out = 1 - smoothstep(29.3, 29.95, t);
  showAct(act5, act5In * act5Out);

  if (act5In * act5Out > 0.002) {
    const center = document.getElementById('act5-center');
    const cP = easeOutBack(invLerp(24.75, 25.6, t), 1.15);
    center.style.transform = `translate(-50%, -50%) scale(${lerp(0.84, 1.0, cP).toFixed(4)})`;
    center.style.opacity = clamp(cP * 1.3).toFixed(4);

    let nodeIdx = 0;
    CONSTELLATION_RINGS.forEach((ring, rIdx) => {
      const scale = lerp(0.55, 1.0, easeOutExpo(clamp((t - 24.6 - rIdx * 0.12) / 1.0)));
      for (let i = 0; i < ring.count; i++) {
        const el = document.getElementById(`cnode-${nodeIdx}`);
        if (el) {
          const ang = (i / ring.count) * Math.PI * 2 + (t - 24.8) * ring.speed + rIdx * 0.45;
          const nx = 960 + Math.cos(ang) * ring.rx * scale;
          const ny = 540 + Math.sin(ang) * ring.ry * scale;
          const pop = easeOutBack(invLerp(24.75 + nodeIdx * 0.055, 25.35 + nodeIdx * 0.055, t), 1.3);
          el.style.left = `${nx.toFixed(1)}px`;
          el.style.top = `${ny.toFixed(1)}px`;
          el.style.transform = `translate(-50%, -50%) scale(${clamp(pop, 0.01, 1.06).toFixed(3)})`;
          el.style.opacity = clamp(pop * 1.4).toFixed(4);
        }
        nodeIdx++;
      }
    });
  }

  // =========================================================================
  // ACT 6: BANK-GRADE SECURITY & FOUNDER VAULT (29.6s - 35.1s)
  // =========================================================================
  const act6 = document.getElementById('act-6');
  const act6In = smoothstep(29.65, 30.3, t);
  const act6Out = 1 - smoothstep(34.3, 34.95, t);
  showAct(act6, act6In * act6Out);

  if (act6In * act6Out > 0.002) {
    const hdr = document.getElementById('act6-header');
    const hp = easeOutExpo(invLerp(29.75, 30.45, t));
    hdr.style.opacity = hp.toFixed(4);
    hdr.style.transform = `translate3d(0, ${lerp(24, 0, hp).toFixed(1)}px, 0)`;

    const sh = document.getElementById('vault-shield');
    const sp = easeOutBack(invLerp(29.85, 30.65, t), 1.35);
    const breathe = 1 + Math.sin((t - 29.8) * 3.0) * 0.03;
    sh.style.transform = `translate(-50%, -50%) scale(${(lerp(0.6, 1.0, sp) * breathe).toFixed(4)})`;

    const vl = document.getElementById('vault-left');
    const vr = document.getElementById('vault-right');
    const vp = easeOutExpo(invLerp(30.1, 30.9, t));
    vl.style.opacity = vp.toFixed(4);
    vl.style.transform = `translate3d(${lerp(-40, 0, vp).toFixed(1)}px, 0, 0)`;
    vr.style.opacity = vp.toFixed(4);
    vr.style.transform = `translate3d(${lerp(40, 0, vp).toFixed(1)}px, 0, 0)`;

    for (let i = 0; i < 3; i++) {
      const card = document.getElementById(`sec-${i}`);
      const cp = easeOutExpo(invLerp(30.45 + i * 0.18, 31.2 + i * 0.18, t));
      card.style.opacity = cp.toFixed(4);
      card.style.transform = `translate3d(0, ${lerp(36, 0, cp).toFixed(1)}px, 0)`;
    }
  }

  // =========================================================================
  // ACT 7: BENCHMARK IMPACT & ICONIC FINALE LOCKUP (34.6s - 40.0s)
  // =========================================================================
  const act7 = document.getElementById('act-7');
  const act7In = smoothstep(34.65, 35.15, t);
  const act7Out = 1 - smoothstep(39.15, 40.0, t);
  showAct(act7, act7In * act7Out);

  if (act7In * act7Out > 0.002) {
    // Phase 7a: Metrics Strip (34.7s - 36.9s)
    const mStrip = document.getElementById('metrics-strip');
    const mOut = 1 - smoothstep(36.35, 36.95, t);
    mStrip.style.opacity = mOut.toFixed(4);
    mStrip.style.transform = `translate3d(0, ${lerp(0, -34, 1 - mOut).toFixed(1)}px, 0)`;

    for (let i = 0; i < 4; i++) {
      const mb = document.getElementById(`met-${i}`);
      const mp = easeOutExpo(invLerp(34.75 + i * 0.12, 35.4 + i * 0.12, t));
      mb.style.opacity = mp.toFixed(4);
      mb.style.transform = `translate3d(0, ${lerp(40, 0, mp).toFixed(1)}px, 0)`;
    }

    const cnt = easeOutExpo(invLerp(34.85, 35.95, t));
    document.getElementById('met-val-0').textContent = `0${Math.round(lerp(0, 6, cnt))}`;
    document.getElementById('met-val-2').textContent = `${Math.round(lerp(0, 18, cnt))}+`;
    document.getElementById('met-val-3').textContent = `${Math.round(lerp(0, 100, cnt))}%`;

    // Phase 7b: Iconic Finale Brand Lockup (36.65s - 40.0s)
    const fin = document.getElementById('finale-lockup');
    const finIn = smoothstep(36.65, 37.25, t);
    fin.style.opacity = finIn.toFixed(4);

    const fBrand = document.getElementById('finale-brand');
    const fbP = easeOutBack(invLerp(36.7, 37.45, t), 1.2);
    fBrand.style.transform = `scale(${lerp(0.84, 1.0, fbP).toFixed(4)})`;

    setMaskedReveal(document.getElementById('fin-line-1'), invLerp(37.0, 37.75, t));
    setMaskedReveal(document.getElementById('fin-line-2'), invLerp(37.22, 37.95, t));

    const cta = document.getElementById('finale-cta');
    const ctaP = easeOutExpo(invLerp(37.55, 38.35, t));
    cta.style.opacity = ctaP.toFixed(4);
    cta.style.transform = `translate3d(0, ${lerp(22, 0, ctaP).toFixed(1)}px, 0)`;
  }
}
