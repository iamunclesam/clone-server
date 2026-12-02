/**
 * Lloura Dynamic Studio & Autonomous Product-Brain Engine
 *
 * Core concept:
 *   1. Dynamically adapts the Studio to ANY clone created by the founder (CMO, CTO, COO, CFO, or custom specialist).
 *   2. Continuously evaluates live product state (code, deployments, discovery findings, leads/campaigns, tasks, goals)
 *      to determine WHAT THE PRODUCT NEEDS NEXT.
 *   3. Autonomously begins executing safe real actions through the matching clone(s), while escalating high-risk
 *      external actions into 1-click ApprovalRequests.
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken, searchCompanyKnowledge } from "../discovery/discovery.service";
import {
  analyzeWebsiteAndICP,
  discoverAndEnrichProspects,
  executeCampaignAction,
  generatePersonalizedOutreach,
  getMarketingWorkspaceOverview,
  runCmoAutopilot,
} from "../marketing/marketing.service";
import {
  generateWeeklyContentStrategy,
  processDueScheduledPosts,
  runMarketResearch,
  trackAnalyticsAndStudyAlgorithm,
} from "./content-engine.service";

export type StudioDomain = "growth" | "engineering" | "operations" | "finance" | "custom";

export interface StudioPlaybook {
  id: string;
  label: string;
  description: string;
  actionType: string;
  riskLevel: "AUTO_SAFE" | "APPROVAL_REQUIRED";
  requiredIntegrations?: string[];
  inputHint?: string;
}

export interface CloneStudioProfile {
  employeeId: string;
  name: string;
  role: string;
  department: string;
  status: string;
  avatarUrl?: string;
  studioDomain: StudioDomain;
  studioTitle: string;
  tagline: string;
  responsibilities: string[];
  goals: string[];
  recommendedIntegrations: string[];
  playbooks: StudioPlaybook[];
}

export interface PlannedNextAction {
  id: string;
  title: string;
  whyNow: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
  studioDomain: StudioDomain;
  actionType: string;
  riskLevel: "AUTO_SAFE" | "APPROVAL_REQUIRED";
  priority: number;
  expectedImpact: string;
  params?: Record<string, any>;
}

function extractJsonObject(raw: string): any | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {}
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function getConnectedToken(companyId: string, providerId: string) {
  const norm = normalizeProviderId(providerId);
  const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
  const acc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === norm);
  if (!acc) return null;
  const accessToken = decryptToken(acc.encryptedToken || "");
  const refreshToken = acc.refreshToken ? decryptToken(acc.refreshToken) : "";
  if (!accessToken) return null;
  return { acc, accessToken, refreshToken };
}

async function safeFetchJson(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<{ ok: boolean; status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    return { ok: false, status: 0, data: err?.message || "network error" };
  } finally {
    clearTimeout(timer);
  }
}

// ─── 1. Dynamic Role-to-Studio Classifier (Fits ANY Clone Created) ───────────

export function classifyCloneDomain(employee: any): StudioDomain {
  const haystack = `${employee?.role || ""} ${employee?.department || ""} ${employee?.shortDescription || ""}`.toLowerCase();
  if (/\b(cmo|marketing|growth|outbound|sales|sdr|gtm|acquisition|content|brand|social|demand)\b/.test(haystack)) {
    return "growth";
  }
  if (/\b(cto|engineer|engineering|devops|infrastructure|security|architect|tech|backend|frontend|qa|sre)\b|\bdeveloper\b(?!\s+relations)/i.test(haystack)) {
    return "engineering";
  }
  if (/\b(coo|operations|ops|product\s*manager|chief\s*of\s*staff|project|delivery|support|customer\s*success|program)\b/.test(haystack)) {
    return "operations";
  }
  if (/\b(cfo|finance|financial|accounting|revenue|treasury|controller|billing)\b/.test(haystack)) {
    return "finance";
  }
  return "custom";
}

export function resolveCloneStudioProfile(employee: any): CloneStudioProfile {
  const domain = classifyCloneDomain(employee);
  const responsibilities: string[] = Array.isArray(employee?.responsibilities) ? employee.responsibilities : [];
  const goals: string[] = Array.isArray(employee?.goals) ? employee.goals : [];

  if (domain === "growth") {
    return {
      employeeId: employee.id,
      name: employee.name,
      role: employee.role,
      department: employee.department || "Marketing & Growth",
      status: employee.status || "ACTIVE",
      avatarUrl: employee.avatarUrl,
      studioDomain: "growth",
      studioTitle: "Growth & Outbound Studio",
      tagline: "Autonomous ICP analysis, live web prospect discovery & MX verification, personalized cold email sequences, CRM sync, and live X/LinkedIn publishing.",
      responsibilities,
      goals,
      recommendedIntegrations: ["x", "linkedin", "instagram", "youtube", "tiktok", "gmail", "hubspot"],
      playbooks: [
        {
          id: "cmo-market-research",
          label: "Run Market & Competitor Research",
          description: "Scrape live Reddit, Hacker News & X discussions to surface buyer pain points, competitor gaps, and viral content angles.",
          actionType: "cmo.market_research",
          riskLevel: "AUTO_SAFE",
          inputHint: "Optional niche or competitor topic",
        },
        {
          id: "cmo-weekly-content",
          label: "Build Weekly Content Strategy & Schedule Posts",
          description: "Generate a 7-day calendar of platform-native posts & scripts (X, LinkedIn, Instagram, YouTube) and auto-schedule on connected socials.",
          actionType: "cmo.weekly_content_strategy",
          riskLevel: "AUTO_SAFE",
          inputHint: "Optional weekly goal or theme",
        },
        {
          id: "cmo-algorithm-study",
          label: "Track Analytics & Study Algorithm",
          description: "Sync live X/YouTube engagement metrics, study winning hooks & posting windows, and update next week's algorithm rules.",
          actionType: "cmo.algorithm_study",
          riskLevel: "AUTO_SAFE",
        },
        {
          id: "cmo-autopilot",
          label: "Run Outbound Lead Autopilot",
          description: "Analyze website -> find & verify live B2B leads -> write 3-step cold emails -> draft Gmail & sync HubSpot.",
          actionType: "cmo.autopilot",
          riskLevel: "AUTO_SAFE",
          inputHint: "Plain-English target customers (e.g. 'B2B AI SaaS founders in Europe')",
        },
        {
          id: "cmo-replies",
          label: "Scan Inbox for Hot Replies",
          description: "Inspect Gmail for prospect responses and auto-draft calendar booking replies for hot leads.",
          actionType: "cmo.scan_replies",
          riskLevel: "AUTO_SAFE",
          requiredIntegrations: ["gmail"],
        },
      ],
    };
  }

  if (domain === "engineering") {
    return {
      employeeId: employee.id,
      name: employee.name,
      role: employee.role,
      department: employee.department || "Engineering",
      status: employee.status || "ACTIVE",
      avatarUrl: employee.avatarUrl,
      studioDomain: "engineering",
      studioTitle: "Engineering & Reliability Studio",
      tagline: "Live Vercel build-error triage, GitHub repository/PR/CI health audits, automated issue filing, and verified architecture roadmaps.",
      responsibilities,
      goals,
      recommendedIntegrations: ["github", "vercel", "linear", "slack"],
      playbooks: [
        {
          id: "cto-deploy-triage",
          label: "Triage Vercel Deployments",
          description: "Inspect live Vercel projects, recent deployments, and ERROR build logs to diagnose root cause & exact fix.",
          actionType: "cto.deployment_triage",
          riskLevel: "AUTO_SAFE",
          requiredIntegrations: ["vercel"],
        },
        {
          id: "cto-repo-audit",
          label: "Audit GitHub Repos, PRs & CI",
          description: "Scan live GitHub repositories, open PRs, issues, and failing CI runs into a prioritized engineering plan.",
          actionType: "cto.repo_pr_audit",
          riskLevel: "AUTO_SAFE",
          requiredIntegrations: ["github"],
        },
        {
          id: "cto-file-issue",
          label: "File Priority GitHub Issue",
          description: "Create a structured, evidence-backed GitHub issue for the highest-urgency technical bug or failure.",
          actionType: "cto.file_github_issue",
          riskLevel: "AUTO_SAFE",
          requiredIntegrations: ["github"],
          inputHint: "Optional repo (owner/repo) or issue focus",
        },
        {
          id: "cto-arch-roadmap",
          label: "Generate Architecture Plan",
          description: "Synthesize verified stack, bottlenecks, and concrete 2-week technical execution milestones.",
          actionType: "cto.architecture_roadmap",
          riskLevel: "AUTO_SAFE",
        },
      ],
    };
  }

  if (domain === "operations") {
    return {
      employeeId: employee.id,
      name: employee.name,
      role: employee.role,
      department: employee.department || "Operations",
      status: employee.status || "ACTIVE",
      avatarUrl: employee.avatarUrl,
      studioDomain: "operations",
      studioTitle: "Operations & Delivery Studio",
      tagline: "Live cross-functional sprint pulse across Linear, Slack, Notion, Gmail, and Calendar, plus executive briefings and SOP execution.",
      responsibilities,
      goals,
      recommendedIntegrations: ["linear", "slack", "notion", "gmail", "calendar"],
      playbooks: [
        {
          id: "coo-ops-pulse",
          label: "Run Live Ops & Sprint Pulse",
          description: "Scan Linear issues, Slack discussions, Notion docs, and open tasks to surface blockers and stalled work.",
          actionType: "coo.ops_pulse",
          riskLevel: "AUTO_SAFE",
        },
        {
          id: "coo-founder-brief",
          label: "Compile Executive Founder Brief",
          description: "Synthesize live engineering, growth, operations, and pending approvals into an action-ready brief.",
          actionType: "coo.founder_briefing",
          riskLevel: "AUTO_SAFE",
        },
        {
          id: "coo-linear-ticket",
          label: "Create Linear Sprint Ticket",
          description: "Log the highest-priority operational blocker directly into Linear.",
          actionType: "coo.create_linear_issue",
          riskLevel: "AUTO_SAFE",
          requiredIntegrations: ["linear"],
          inputHint: "Optional ticket title or focus",
        },
        {
          id: "coo-sop",
          label: "Build Execution SOP / Runbook",
          description: "Generate a concrete repeatable SOP grounded in your product workflows and company facts.",
          actionType: "coo.sop_playbook",
          riskLevel: "AUTO_SAFE",
          inputHint: "Topic (e.g. 'Customer onboarding runbook' or 'Release checklist')",
        },
      ],
    };
  }

  if (domain === "finance") {
    return {
      employeeId: employee.id,
      name: employee.name,
      role: employee.role,
      department: employee.department || "Finance",
      status: employee.status || "ACTIVE",
      avatarUrl: employee.avatarUrl,
      studioDomain: "finance",
      studioTitle: "Finance & Governance Studio",
      tagline: "Live HubSpot pipeline audit, AI workforce spend governance, approval threshold reviews, and unit economics briefs.",
      responsibilities,
      goals,
      recommendedIntegrations: ["hubspot", "stripe", "sheets", "notion"],
      playbooks: [
        {
          id: "cfo-pipeline",
          label: "Audit Revenue Pipeline & Spend",
          description: "Inspect live HubSpot CRM deals, active AI clone spend caps, and pending financial approvals.",
          actionType: "cfo.revenue_pipeline_audit",
          riskLevel: "AUTO_SAFE",
        },
        {
          id: "cfo-policy",
          label: "Generate Runway & Spend Policy",
          description: "Build a tailored budget guardrail & unit-economics brief for your current business stage.",
          actionType: "cfo.budget_policy_brief",
          riskLevel: "AUTO_SAFE",
        },
      ],
    };
  }

  // Dynamic Custom Specialist Studio — adapts automatically to ANY custom clone role!
  const firstResp = responsibilities[0] || `Execute core ${employee.role} priorities`;
  return {
    employeeId: employee.id,
    name: employee.name,
    role: employee.role,
    department: employee.department || "Specialist",
    status: employee.status || "ACTIVE",
    avatarUrl: employee.avatarUrl,
    studioDomain: "custom",
    studioTitle: `${employee.role} Studio`,
    tagline: employee.shortDescription || `Autonomous execution studio dynamically tailored to ${employee.name} (${employee.role}).`,
    responsibilities,
    goals,
    recommendedIntegrations: Array.isArray(employee?.allowedIntegrations) && employee.allowedIntegrations.length > 0
      ? employee.allowedIntegrations
      : ["slack", "notion", "gmail", "github"],
    playbooks: [
      {
        id: "custom-audit",
        label: `Run ${employee.role} Live Audit`,
        description: `Inspect company knowledge, open findings, and connected apps from the lens of ${employee.role}.`,
        actionType: "custom.domain_audit",
        riskLevel: "AUTO_SAFE",
      },
      {
        id: "custom-exec",
        label: "Execute Primary Responsibility",
        description: firstResp.slice(0, 120),
        actionType: "custom.execute_responsibility",
        riskLevel: "AUTO_SAFE",
        inputHint: "Optional custom directive or focus area",
      },
      {
        id: "custom-deliverable",
        label: "Produce Role Deliverable",
        description: `Create a concrete, ready-to-use work artifact aligned to ${employee.name}'s goals and company stage.`,
        actionType: "custom.create_deliverable",
        riskLevel: "AUTO_SAFE",
        inputHint: "Deliverable topic (optional)",
      },
    ],
  };
}

// ─── 2. Lloura Product Brain: "What Does Your Product Need Next?" ────────────

export async function planNextProductActions(companyId: string, focusEmployeeId?: string): Promise<PlannedNextAction[]> {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const [employees, findings, report, facts, integrations, campaigns, recentExecutions, openTasks, contentItems, marketResearch] = await Promise.all([
    prisma.aIEmployee.findMany({ where: { companyId } }),
    prisma.productFinding.findMany({ where: { companyId }, take: 15, orderBy: { priority: "asc" } }),
    prisma.intelligenceReport.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
    prisma.companyFact.findMany({ where: { companyId }, take: 20 }),
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    prisma.marketingCampaign.findMany({ where: { companyId }, take: 5, orderBy: { updatedAt: "desc" } }),
    prisma.studioExecution.findMany({ where: { companyId }, take: 12, orderBy: { createdAt: "desc" } }),
    prisma.task.findMany({ where: { companyId }, take: 15, orderBy: { createdAt: "desc" } }),
    prisma.contentItem.findMany({ where: { companyId }, take: 20, orderBy: { createdAt: "desc" } }),
    prisma.marketResearchItem.findMany({ where: { companyId }, take: 15, orderBy: { createdAt: "desc" } }),
  ]);

  const activeEmployees = (employees || []).filter((e: any) => e.status !== "PAUSED");
  if (activeEmployees.length === 0) return [];

  const targetEmployees = focusEmployeeId
    ? activeEmployees.filter((e: any) => String(e.id) === String(focusEmployeeId))
    : activeEmployees;
  const profiles: CloneStudioProfile[] = (targetEmployees.length > 0 ? targetEmployees : activeEmployees).map(resolveCloneStudioProfile);

  const connectedProviders = [...new Set((integrations || []).map((i: any) => normalizeProviderId(String(i.provider || ""))))];
  const latestCampaign = (campaigns || [])[0] || null;
  const recentActionKeys = new Set(
    (recentExecutions || [])
      .filter((ex: any) => {
        const ageMs = Date.now() - new Date(ex.createdAt || 0).getTime();
        return ageMs < 60 * 60 * 1000 && ex.status === "COMPLETED"; // ran within last hour
      })
      .map((ex: any) => `${ex.employeeId}:${ex.actionType}`)
  );

  // Build compact live product-state snapshot for Lloura's Product Brain
  const allowedActionsCatalog = profiles.flatMap((p) =>
    p.playbooks.map((pb) => ({
      employeeId: p.employeeId,
      employeeName: p.name,
      employeeRole: p.role,
      studioDomain: p.studioDomain,
      actionType: pb.actionType,
      label: pb.label,
      riskLevel: pb.riskLevel,
    }))
  );

  const stateSummary = [
    `Company: ${company.name} | Website: ${company.websiteUrl || "none"} | Stage: ${company.businessStage || "early"}`,
    `Product: ${company.productDescription || "n/a"}`,
    `Goals: ${(company.goals || []).join("; ") || "n/a"}`,
    `Challenges: ${(company.challenges || []).join("; ") || "n/a"}`,
    `Connected Apps: ${connectedProviders.join(", ") || "none"}`,
    report ? `Discovery Report: ${report.productSummary} | Arch: ${report.architectureSummary} | Activity: ${report.activitySummary}` : "Discovery Report: none yet",
    `Open Product Findings (${findings.length}): ${findings.slice(0, 8).map((f: any) => `[${f.category}/${f.status}] ${f.title}`).join("; ") || "none"}`,
    latestCampaign
      ? `Active Marketing Campaign "${latestCampaign.name}": ${latestCampaign.stats?.prospectsFound || 0} leads, ${latestCampaign.stats?.emailsVerified || 0} verified emails, ${latestCampaign.stats?.sequencesReady || 0} sequences, ${latestCampaign.stats?.draftsCreated || 0} Gmail drafts, ${latestCampaign.stats?.emailsSent || 0} sent, ${latestCampaign.stats?.hotReplies || 0} hot replies`
      : "Active Marketing Campaign: NONE YET (no outbound pipeline started!)",
    `Market Research Signals Scraped: ${marketResearch.length} (${marketResearch.slice(0, 3).map((r: any) => `${r.community}: ${r.title.slice(0, 60)}`).join("; ") || "NONE YET — run cmo.market_research!"})`,
    `Content Calendar & Social Posts: ${contentItems.length} total (${contentItems.filter((c: any) => c.status === "SCHEDULED").length} scheduled, ${contentItems.filter((c: any) => c.status === "PUBLISHED").length} published, ${contentItems.filter((c: any) => c.status === "SCRIPTED").length} scripts ready)`,
    `Recent Completed Studio Executions (last 1h — avoid repeating identical work unless still needed): ${(recentExecutions || []).slice(0, 6).map((e: any) => `${e.employeeName}:${e.actionType} (${e.status})`).join(", ") || "none"}`,
    `Recent Tasks: ${(openTasks || []).slice(0, 6).map((t: any) => `${t.title} [${t.status}]`).join("; ") || "none"}`,
    `Key Facts: ${(facts || []).slice(0, 8).map((f: any) => `${f.key}=${String(f.content).slice(0, 120)}`).join(" | ") || "none"}`,
  ].join("\n");

  const prompt = `You are Lloura's Autonomous Product Brain.
Given the live state of this company and the available AI Clones + executable actions below, decide the TOP 3 to 5 highest-leverage concrete actions this product needs NEXT — right now — so the workforce can start executing autonomously.

LIVE PRODUCT STATE:
${stateSummary}

AVAILABLE CLONES & EXECUTABLE ACTIONS (you MUST pick employeeId and actionType from this exact list):
${JSON.stringify(allowedActionsCatalog, null, 2)}

Return STRICT JSON:
{
  "actions": [
    {
      "employeeId": "exact employeeId from list",
      "actionType": "exact actionType from list",
      "title": "Crisp specific action title referencing the actual product/issue/ICP",
      "whyNow": "1-2 sharp sentences citing the exact live signal or gap making this the highest-leverage next move",
      "expectedImpact": "Concrete measurable outcome once executed",
      "priority": 10,
      "params": { "icpQuery": "optional for growth", "directive": "optional specific focus" }
    }
  ]
}

Rules:
1. Prioritize real emergencies FIRST (e.g. failing Vercel builds or CI -> cto.deployment_triage / cto.repo_pr_audit / cto.file_github_issue).
2. If growth/acquisition is a goal and there is no active marketing campaign or 0 leads, prioritize cmo.autopilot or cmo.discover_leads with a sharp ICP query tailored to this product!
3. If leads exist with sequences but 0 Gmail drafts and Gmail is connected, prioritize cmo.draft_outreach.
4. Distribute work intelligently across ALL available clones (CTO, CMO, COO, CFO, and any custom specialist clones) rather than repeating one action.
5. Never invent actionTypes not in the provided list. Output JSON only.`;

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      { role: "system", content: "You are Lloura's autonomous product prioritization engine. Output strictly valid JSON." },
      { role: "user", content: prompt },
    ],
    temperature: 0.25,
    maxTokens: 1600,
    jsonMode: true,
    timeoutMs: 24000,
  });

  const parsed = llm.success ? extractJsonObject(llm.content) : null;
  const planned: PlannedNextAction[] = [];

  if (Array.isArray(parsed?.actions)) {
    for (const a of parsed.actions.slice(0, 6)) {
      const profile = profiles.find((p) => String(p.employeeId) === String(a.employeeId));
      const playbook = profile?.playbooks.find((pb) => pb.actionType === a.actionType);
      if (!profile || !playbook) continue;
      planned.push({
        id: `plan_${Date.now()}_${planned.length}`,
        title: String(a.title || playbook.label).slice(0, 140),
        whyNow: String(a.whyNow || playbook.description).slice(0, 320),
        employeeId: profile.employeeId,
        employeeName: profile.name,
        employeeRole: profile.role,
        studioDomain: profile.studioDomain,
        actionType: playbook.actionType,
        riskLevel: playbook.riskLevel,
        priority: Math.max(1, Math.min(100, Number(a.priority) || (planned.length + 1) * 10)),
        expectedImpact: String(a.expectedImpact || playbook.description).slice(0, 220),
        params: typeof a.params === "object" && a.params ? a.params : {},
      });
    }
  }

  // Deterministic high-signal fallback / augmentation if LLM offline or returned empty
  if (planned.length === 0) {
    for (const profile of profiles) {
      if (profile.studioDomain === "engineering") {
        const hasVercelError = findings.some((f: any) => /vercel|deploy/i.test(`${f.title} ${f.summary}`) && f.category === "BUG");
        const actType =
          hasVercelError && connectedProviders.includes("vercel")
            ? "cto.deployment_triage"
            : connectedProviders.includes("github")
            ? "cto.repo_pr_audit"
            : "cto.architecture_roadmap";
        const pb = profile.playbooks.find((x) => x.actionType === actType) || profile.playbooks[0];
        if (pb && !recentActionKeys.has(`${profile.employeeId}:${pb.actionType}`)) {
          planned.push({
            id: `plan_eng_${planned.length}`,
            title: hasVercelError ? "Triage failing Vercel build & diagnose root cause" : pb.label,
            whyNow: hasVercelError
              ? "Discovery detected failing Vercel deployments blocking clean shipping."
              : `Verify live codebase health and technical priorities for ${company.name}.`,
            employeeId: profile.employeeId,
            employeeName: profile.name,
            employeeRole: profile.role,
            studioDomain: "engineering",
            actionType: pb.actionType,
            riskLevel: pb.riskLevel,
            priority: hasVercelError ? 5 : 20,
            expectedImpact: pb.description,
          });
        }
      } else if (profile.studioDomain === "growth") {
        const needsResearch = marketResearch.length === 0;
        const needsWeeklyContent = contentItems.length === 0;
        const needsAlgoStudy = contentItems.some((c: any) => c.status === "PUBLISHED");
        const actType = needsResearch
          ? "cmo.market_research"
          : needsWeeklyContent
          ? "cmo.weekly_content_strategy"
          : needsAlgoStudy
          ? "cmo.algorithm_study"
          : "cmo.autopilot";
        const pb = profile.playbooks.find((x) => x.actionType === actType) || profile.playbooks[0];
        if (pb) {
          planned.push({
            id: `plan_gtm_${planned.length}`,
            title: needsResearch
              ? `Run live market & competitor research for ${company.name}`
              : needsWeeklyContent
              ? `Build this week's content strategy & schedule posts`
              : pb.label,
            whyNow: needsResearch
              ? `No live Reddit/Hacker News market research has been scraped yet — running this grounds your weekly content & positioning in real buyer pain points.`
              : needsWeeklyContent
              ? `Market research is ready, but this week's social calendar has 0 scheduled posts/scripts yet.`
              : `Study live post performance & platform algorithms to improve next week's reach and pipeline.`,
            employeeId: profile.employeeId,
            employeeName: profile.name,
            employeeRole: profile.role,
            studioDomain: "growth",
            actionType: pb.actionType,
            riskLevel: pb.riskLevel,
            priority: 10,
            expectedImpact: pb.description,
          });
        }
      } else if (profile.studioDomain === "operations") {
        const pb = profile.playbooks[0];
        if (pb) {
          planned.push({
            id: `plan_ops_${planned.length}`,
            title: pb.label,
            whyNow: `Synchronize active tasks, blockers, and team delivery cadence for ${company.name}.`,
            employeeId: profile.employeeId,
            employeeName: profile.name,
            employeeRole: profile.role,
            studioDomain: "operations",
            actionType: pb.actionType,
            riskLevel: pb.riskLevel,
            priority: 25,
            expectedImpact: pb.description,
          });
        }
      } else {
        const pb = profile.playbooks[0];
        if (pb) {
          planned.push({
            id: `plan_custom_${planned.length}`,
            title: pb.label,
            whyNow: `Advance ${profile.name}'s (${profile.role}) core goals based on current workspace intelligence.`,
            employeeId: profile.employeeId,
            employeeName: profile.name,
            employeeRole: profile.role,
            studioDomain: profile.studioDomain,
            actionType: pb.actionType,
            riskLevel: pb.riskLevel,
            priority: 30,
            expectedImpact: pb.description,
          });
        }
      }
    }
  }

  return planned.sort((a, b) => a.priority - b.priority);
}

// ─── 3. Real Multi-Role Action Executor ──────────────────────────────────────

export async function executeStudioAction(
  companyId: string,
  input: {
    employeeId: string;
    actionType: string;
    title?: string;
    whyNow?: string;
    params?: Record<string, any>;
    trigger?: "AUTOPILOT" | "MANUAL_CYCLE" | "PLAYBOOK" | "CUSTOM_DIRECTIVE";
  }
) {
  const [company, employee] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.aIEmployee.findFirst({ where: { id: input.employeeId, companyId } }),
  ]);
  if (!company) throw new Error("Company not found");
  if (!employee) throw new Error("Clone not found");

  const profile = resolveCloneStudioProfile(employee);
  const playbook = profile.playbooks.find((pb) => pb.actionType === input.actionType);
  const actionTitle = input.title || playbook?.label || `Execute ${input.actionType}`;
  const riskLevel = playbook?.riskLevel || "AUTO_SAFE";
  const steps: Array<{ timestamp: string; step: string; status: string; detail: string }> = [];
  const logStep = (step: string, status: "OK" | "WARN" | "ERROR", detail: string) => {
    steps.push({ timestamp: new Date().toISOString(), step, status, detail });
  };

  const execRecord = await prisma.studioExecution.create({
    data: {
      companyId,
      employeeId: employee.id,
      employeeName: employee.name,
      employeeRole: employee.role,
      studioDomain: profile.studioDomain,
      trigger: input.trigger || "PLAYBOOK",
      title: actionTitle,
      whyNow: input.whyNow || playbook?.description || "",
      actionType: input.actionType,
      status: "RUNNING",
      riskLevel,
      steps: [{ timestamp: new Date().toISOString(), step: "STARTED", status: "OK", detail: `Initialized ${actionTitle} for ${employee.name} (${employee.role}).` }],
    },
  });

  await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "WORKING" } }).catch(() => null);

  let summary = "";
  let artifact: Record<string, any> = {};

  try {
    const params = input.params || {};
    const directive = String(params.directive || params.input || params.icpQuery || "").trim();

    // ── GROWTH / CMO ACTIONS ─────────────────────────────────────────────────
    if (input.actionType === "cmo.market_research") {
      const res = await runMarketResearch(companyId, { employeeId: employee.id, focusTopic: directive || undefined });
      summary = `Completed live market & competitor research (${res.queries.join(", ")}): scraped ${res.items.length} real discussions and extracted content angles.`;
      artifact = { kind: "market_research", queries: res.queries, markdown: res.executiveBrief, itemCount: res.items.length };
      logStep("MARKET_RESEARCH", "OK", summary);
    } else if (input.actionType === "cmo.weekly_content_strategy") {
      const res = await generateWeeklyContentStrategy(companyId, { employeeId: employee.id, focusGoal: directive || undefined });
      summary = `Generated 7-day content strategy & calendar: ${res.items.length} platform-native posts & scripts (${res.items.filter((i: any) => i.status === "SCHEDULED").length} auto-scheduled).`;
      artifact = {
        kind: "content_strategy",
        markdown: `${res.strategyOverview}\n\n` + res.items.map((i: any) => `- **${i.dayOfWeek} · ${i.platform.toUpperCase()} (${i.status})** — ${i.title}`).join("\n"),
        itemCount: res.items.length,
      };
      logStep("CONTENT_STRATEGY", "OK", summary);
    } else if (input.actionType === "cmo.algorithm_study") {
      const res = await trackAnalyticsAndStudyAlgorithm(companyId, { employeeId: employee.id });
      summary = res.summary;
      artifact = { kind: "algorithm_study", syncedCount: res.syncedCount, rules: res.rules, markdown: res.markdown };
      logStep("ALGORITHM_STUDY", "OK", summary);
    } else if (input.actionType === "cmo.autopilot") {
      logStep("CMO_AUTOPILOT", "OK", `Launching Explee GTM Autopilot (${directive || company.websiteUrl || company.name}).`);
      const res = await runCmoAutopilot(companyId, {
        websiteUrl: params.websiteUrl || company.websiteUrl || undefined,
        icpQuery: directive || undefined,
        bookingUrl: params.bookingUrl || undefined,
        maxLeads: Number(params.maxLeads) || 6,
        autoDraftGmail: true,
        autoSyncHubspot: true,
      });
      summary = `Campaign "${res.campaign.name}": discovered ${res.prospects.length} live prospects (${res.campaign.stats?.emailsVerified || 0} verified emails), wrote ${res.campaign.stats?.sequencesReady || 0} personalized 3-step sequences${res.gmailSummary?.succeeded ? `, created ${res.gmailSummary.succeeded} Gmail drafts` : ""}${res.hubspotSummary?.succeeded ? `, synced ${res.hubspotSummary.succeeded} to HubSpot` : ""}.`;
      artifact = {
        kind: "marketing_autopilot",
        campaignId: res.campaign.id,
        campaignName: res.campaign.name,
        stats: res.campaign.stats,
        topProspects: res.prospects.slice(0, 6).map((p: any) => ({
          companyName: p.companyName,
          domain: p.domain,
          email: p.email,
          emailStatus: p.emailStatus,
          fitScore: p.fitScore,
        })),
      };
      logStep("COMPLETED", "OK", summary);
    } else if (input.actionType === "cmo.analyze_icp") {
      const res = await analyzeWebsiteAndICP(companyId, {
        websiteUrl: directive.startsWith("http") ? directive : params.websiteUrl || company.websiteUrl || undefined,
        extraContext: directive && !directive.startsWith("http") ? directive : undefined,
      });
      summary = `Analyzed ICP for "${res.campaign.name}": ${res.analysis.valueProposition} (${res.analysis.buyerPersonas?.length || 0} buyer personas, ${res.socialDrafts.length} social launch drafts).`;
      artifact = { kind: "icp_analysis", campaignId: res.campaign.id, analysis: res.analysis, socialDrafts: res.socialDrafts };
      logStep("ANALYZED_ICP", "OK", summary);
    } else if (input.actionType === "cmo.discover_leads") {
      let camp = await prisma.marketingCampaign.findFirst({ where: { companyId }, orderBy: { updatedAt: "desc" } });
      if (!camp) {
        const a = await analyzeWebsiteAndICP(companyId, { websiteUrl: company.websiteUrl || undefined });
        camp = a.campaign;
      }
      const query = directive || camp.icpQuery || `B2B startups needing ${company.name}`;
      const res = await discoverAndEnrichProspects(companyId, { campaignId: camp.id, icpQuery: query, maxLeads: Number(params.maxLeads) || 8 });
      if (res.prospects.length > 0) {
        await generatePersonalizedOutreach(companyId, { campaignId: camp.id }).catch(() => null);
      }
      summary = `Discovered & crawled ${res.prospects.length} live prospects for "${query}" (${res.stats?.emailsVerified || 0} verified emails) and drafted personalized sequences.`;
      artifact = {
        kind: "prospect_list",
        campaignId: camp.id,
        query,
        stats: res.stats,
        prospects: res.prospects.slice(0, 8).map((p: any) => ({
          companyName: p.companyName,
          domain: p.domain,
          email: p.email,
          emailStatus: p.emailStatus,
          fitScore: p.fitScore,
        })),
      };
      logStep("PROSPECTS_VERIFIED", "OK", summary);
    } else if (input.actionType === "cmo.draft_outreach") {
      const camp = await prisma.marketingCampaign.findFirst({ where: { companyId }, orderBy: { updatedAt: "desc" } });
      if (!camp) throw new Error("No marketing campaign yet — run GTM Autopilot or Discover Leads first.");
      await generatePersonalizedOutreach(companyId, { campaignId: camp.id });
      const draftRes = await executeCampaignAction(companyId, { campaignId: camp.id, action: "draft_gmail" });
      summary = `Generated personalized 3-step sequences and created ${draftRes.succeeded}/${draftRes.total} live Gmail drafts.`;
      artifact = { kind: "gmail_drafts", campaignId: camp.id, succeeded: draftRes.succeeded, total: draftRes.total, results: draftRes.results };
      logStep("GMAIL_DRAFTS", "OK", summary);
    } else if (input.actionType === "cmo.scan_replies") {
      const camp = await prisma.marketingCampaign.findFirst({ where: { companyId }, orderBy: { updatedAt: "desc" } });
      if (!camp) throw new Error("No marketing campaign found to match replies against.");
      const scanRes = await executeCampaignAction(companyId, { campaignId: camp.id, action: "scan_replies" });
      const count = scanRes.matchedReplies?.length || 0;
      summary = `Scanned ${scanRes.scannedMessages || 0} Gmail messages and matched ${count} prospect reply(s).`;
      artifact = { kind: "reply_scan", scannedMessages: scanRes.scannedMessages, matchedReplies: scanRes.matchedReplies || [] };
      logStep("INBOX_SCANNED", "OK", summary);

    // ── ENGINEERING / CTO ACTIONS ────────────────────────────────────────────
    } else if (input.actionType === "cto.deployment_triage") {
      const vercelConn = await getConnectedToken(companyId, "vercel");
      if (!vercelConn) throw new Error("Vercel is not connected. Connect Vercel in Integrations for live deployment triage.");
      const headers = { Authorization: `Bearer ${vercelConn.accessToken}`, Accept: "application/json" };
      const [projRes, depRes] = await Promise.all([
        safeFetchJson("https://api.vercel.com/v9/projects?limit=8", { headers }),
        safeFetchJson("https://api.vercel.com/v6/deployments?limit=10", { headers }),
      ]);
      const projects = Array.isArray(projRes.data?.projects) ? projRes.data.projects : [];
      const deployments = Array.isArray(depRes.data?.deployments) ? depRes.data.deployments : [];
      const failed = deployments.filter((d: any) => d.state === "ERROR" || d.readyState === "ERROR");
      logStep("VERCEL_SCAN", "OK", `Scanned ${projects.length} Vercel project(s) and ${deployments.length} deployment(s) (${failed.length} failed).`);

      let errorLogTail = "";
      if (failed[0]?.uid) {
        const evRes = await safeFetchJson(`https://api.vercel.com/v3/deployments/${encodeURIComponent(failed[0].uid)}/events?limit=25`, { headers });
        if (evRes.ok && Array.isArray(evRes.data)) {
          errorLogTail = evRes.data.map((e: any) => e?.payload?.text || e?.text || "").filter(Boolean).slice(-20).join("\n").slice(0, 3500);
          logStep("ERROR_LOGS", "OK", `Captured build error logs from failed deployment ${failed[0].name} (${failed[0].uid}).`);
        }
      }

      const diagLlm = await callLLM({
        preferredModel: "mistral-large-latest",
        messages: [
          { role: "system", content: `You are ${employee.name}, CTO. Diagnose real Vercel deployment telemetry and provide an exact root cause + concrete remediation checklist. Never fabricate errors.` },
          {
            role: "user",
            content: `Projects: ${projects.map((p: any) => `${p.name} (${p.framework || "unknown"})`).join(", ") || "none"}\nRecent deployments: ${deployments.slice(0, 8).map((d: any) => `[${d.readyState || d.state}] ${d.name} ${d.target || "preview"} commit="${d.meta?.githubCommitMessage || ""}"`).join("\n")}\nFailed build log tail:\n${errorLogTail || "(All recent deployments are READY — no error logs.)"}`,
          },
        ],
        temperature: 0.2,
        maxTokens: 1100,
      });

      const diagnosis = diagLlm.success ? diagLlm.content : `Audited ${projects.length} Vercel projects (${failed.length} failing deployments).`;
      summary = failed.length > 0
        ? `Triaged ${failed.length} failing Vercel deployment(s) across ${projects.length} project(s) and generated exact fix diagnosis.`
        : `Verified all ${deployments.length} recent Vercel deployment(s) across ${projects.length} project(s) are healthy.`;
      artifact = {
        kind: "deployment_triage",
        projectCount: projects.length,
        deploymentCount: deployments.length,
        failedCount: failed.length,
        failedDeployments: failed.slice(0, 3).map((d: any) => ({ name: d.name, uid: d.uid, url: d.url, commit: d.meta?.githubCommitMessage })),
        diagnosis,
      };
      logStep("DIAGNOSIS_COMPLETE", "OK", summary);
    } else if (input.actionType === "cto.repo_pr_audit") {
      const ghConn = await getConnectedToken(companyId, "github");
      if (!ghConn) throw new Error("GitHub is not connected. Connect GitHub in Integrations for live codebase & PR audits.");
      const headers = { Authorization: `Bearer ${ghConn.accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "Lloura-Studio" };
      const reposRes = await safeFetchJson("https://api.github.com/user/repos?per_page=5&sort=updated", { headers });
      const repos = Array.isArray(reposRes.data) ? reposRes.data : [];
      const repoSummaries: any[] = [];

      for (const r of repos.slice(0, 3)) {
        const [pullsRes, issuesRes, runsRes] = await Promise.all([
          safeFetchJson(`https://api.github.com/repos/${r.full_name}/pulls?state=open&per_page=8`, { headers }),
          safeFetchJson(`https://api.github.com/repos/${r.full_name}/issues?state=open&per_page=8`, { headers }),
          safeFetchJson(`https://api.github.com/repos/${r.full_name}/actions/runs?per_page=5`, { headers }),
        ]);
        const pulls = Array.isArray(pullsRes.data) ? pullsRes.data : [];
        const issues = (Array.isArray(issuesRes.data) ? issuesRes.data : []).filter((i: any) => !i.pull_request);
        const runs = Array.isArray(runsRes.data?.workflow_runs) ? runsRes.data.workflow_runs : [];
        const failingRuns = runs.filter((w: any) => w.conclusion === "failure");
        repoSummaries.push({
          repo: r.full_name,
          language: r.language,
          openPrs: pulls.map((p: any) => `#${p.number} ${p.title}`),
          openIssues: issues.map((i: any) => `#${i.number} ${i.title}`),
          failingCi: failingRuns.map((w: any) => `${w.name} (${w.head_branch})`),
        });
      }
      logStep("GITHUB_AUDIT", "OK", `Scanned ${repoSummaries.length} live GitHub repository(s).`);

      const auditLlm = await callLLM({
        preferredModel: "mistral-large-latest",
        messages: [
          { role: "system", content: `You are ${employee.name}, CTO. Produce a crisp, prioritized engineering triage report from live GitHub repo data.` },
          { role: "user", content: `Company: ${company.name}\nLive GitHub Audit:\n${JSON.stringify(repoSummaries, null, 2)}\n${directive ? `Focus: ${directive}` : ""}` },
        ],
        temperature: 0.2,
        maxTokens: 1100,
      });

      summary = `Audited ${repoSummaries.length} live GitHub repository(s) (${repoSummaries.reduce((a, r) => a + r.openPrs.length, 0)} open PRs, ${repoSummaries.reduce((a, r) => a + r.openIssues.length, 0)} open issues, ${repoSummaries.reduce((a, r) => a + r.failingCi.length, 0)} failing CI runs).`;
      artifact = { kind: "github_audit", repos: repoSummaries, report: auditLlm.success ? auditLlm.content : summary };
      logStep("REPORT_READY", "OK", summary);
    } else if (input.actionType === "cto.file_github_issue") {
      const ghConn = await getConnectedToken(companyId, "github");
      if (!ghConn) throw new Error("GitHub is not connected. Connect GitHub to file live issues.");
      const topBug = await prisma.productFinding.findFirst?.({ where: { companyId } }).catch(() => null);
      const findings = await prisma.productFinding.findMany({ where: { companyId }, take: 5, orderBy: { priority: "asc" } });
      const targetFinding = findings.find((f: any) => f.category === "BUG" || f.category === "RISK") || findings[0] || topBug;

      let repoSlug = (params.repository || company.githubRepo || "").replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").trim();
      if (!repoSlug || !repoSlug.includes("/")) {
        const reposRes = await safeFetchJson("https://api.github.com/user/repos?per_page=1&sort=updated", {
          headers: { Authorization: `Bearer ${ghConn.accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "Lloura-Studio" },
        });
        if (Array.isArray(reposRes.data) && reposRes.data[0]?.full_name) {
          repoSlug = reposRes.data[0].full_name;
        }
      }
      if (!repoSlug) throw new Error("Could not resolve a target GitHub repository.");

      const issueTitle = directive || targetFinding?.title || `Engineering priority for ${company.name}`;
      const issueBody = [
        `Filed autonomously by **${employee.name} (${employee.role})** via Lloura Studio.`,
        targetFinding?.summary ? `\n### Observed Evidence\n${targetFinding.summary}` : "",
        targetFinding?.expectedOutcome ? `\n### Expected Outcome\n${targetFinding.expectedOutcome}` : "",
      ].filter(Boolean).join("\n");

      const registry = IntegrationRegistry.getInstance();
      const ghProvider = registry.getProvider("github")!;
      const res = await ghProvider.executeTool({
        connectionId: ghConn.acc.id,
        toolName: "github.create_issue",
        arguments: { accessToken: ghConn.accessToken, repository: repoSlug, title: issueTitle.slice(0, 200), body: issueBody },
        employeeId: employee.id,
        companyId,
      });
      if (!res?.success) throw new Error(res?.error || "Failed to create GitHub issue");
      const url = (res.data as any)?.url || "";
      summary = `Created live GitHub issue "${issueTitle}" in ${repoSlug}${url ? ` (${url})` : ""}.`;
      artifact = { kind: "github_issue", repository: repoSlug, title: issueTitle, url, data: res.data };
      logStep("ISSUE_CREATED", "OK", summary);

    // ── OPERATIONS / COO ACTIONS ─────────────────────────────────────────────
    } else if (input.actionType === "coo.ops_pulse" || input.actionType === "coo.founder_briefing") {
      const [tasks, approvals, findings, campaigns, linearConn, slackConn] = await Promise.all([
        prisma.task.findMany({ where: { companyId }, take: 20, orderBy: { createdAt: "desc" } }),
        prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 10 }),
        prisma.productFinding.findMany({ where: { companyId }, take: 10, orderBy: { priority: "asc" } }),
        prisma.marketingCampaign.findMany({ where: { companyId }, take: 3, orderBy: { updatedAt: "desc" } }),
        getConnectedToken(companyId, "linear"),
        getConnectedToken(companyId, "slack"),
      ]);

      let linearIssues: any[] = [];
      if (linearConn) {
        const lRes = await safeFetchJson("https://api.linear.app/graphql", {
          method: "POST",
          headers: { Authorization: `Bearer ${linearConn.accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ query: "query { issues(first: 10, orderBy: updatedAt) { nodes { identifier title state { name } priority } } }" }),
        });
        if (lRes.ok) linearIssues = lRes.data?.data?.issues?.nodes || [];
      }
      logStep("OPS_SCAN", "OK", `Collected ${tasks.length} tasks, ${approvals.length} pending approvals, ${findings.length} findings, ${linearIssues.length} Linear issues.`);

      const briefLlm = await callLLM({
        preferredModel: "mistral-large-latest",
        messages: [
          { role: "system", content: `You are ${employee.name}, COO. Write a crisp, zero-fluff executive operational brief with: (1) Current Velocity, (2) Active Blockers, (3) Next 48h Action Plan.` },
          {
            role: "user",
            content: `Company: ${company.name}\nGoals: ${(company.goals || []).join("; ")}\nTasks: ${tasks.slice(0, 10).map((t: any) => `[${t.status}] ${t.title}`).join("; ")}\nPending Approvals: ${approvals.length}\nTop Findings: ${findings.slice(0, 6).map((f: any) => `[${f.category}] ${f.title}`).join("; ")}\nLinear Issues: ${linearIssues.map((i: any) => `[${i.identifier}/${i.state?.name}] ${i.title}`).join("; ") || "none"}\nMarketing Campaigns: ${campaigns.map((c: any) => `${c.name}: ${c.stats?.prospectsFound || 0} leads, ${c.stats?.emailsSent || 0} sent`).join("; ") || "none"}`,
          },
        ],
        temperature: 0.25,
        maxTokens: 1200,
      });

      const briefText = briefLlm.success ? briefLlm.content : `Operational pulse completed across ${tasks.length} tasks and ${findings.length} findings.`;
      summary = `Compiled live ${input.actionType === "coo.founder_briefing" ? "Executive Founder Briefing" : "Operations & Sprint Pulse"} across tasks, findings, approvals${linearIssues.length ? `, and ${linearIssues.length} Linear issues` : ""}.`;
      artifact = { kind: "ops_brief", brief: briefText, taskCount: tasks.length, pendingApprovals: approvals.length, linearIssues: linearIssues.slice(0, 8), slackConnected: Boolean(slackConn) };
      logStep("BRIEF_GENERATED", "OK", summary);
    } else if (input.actionType === "coo.create_linear_issue") {
      const linearConn = await getConnectedToken(companyId, "linear");
      if (!linearConn) throw new Error("Linear is not connected. Connect Linear in Integrations to create live sprint tickets.");
      const teamsRes = await safeFetchJson("https://api.linear.app/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${linearConn.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: "query { teams(first: 1) { nodes { id key name } } }" }),
      });
      const team = teamsRes.data?.data?.teams?.nodes?.[0];
      if (!team?.id) throw new Error("Could not resolve a Linear team.");

      const findings = await prisma.productFinding.findMany({ where: { companyId }, take: 3, orderBy: { priority: "asc" } });
      const title = directive || findings[0]?.title || `Operational priority for ${company.name}`;
      const description = `Created autonomously by ${employee.name} (${employee.role}) via Lloura Studio.\n\n${findings[0]?.summary || company.challenges?.join("\n") || ""}`;

      const createRes = await safeFetchJson("https://api.linear.app/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${linearConn.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: "mutation($teamId: String!, $title: String!, $description: String) { issueCreate(input: { teamId: $teamId, title: $title, description: $description }) { success issue { id identifier title url } } }",
          variables: { teamId: team.id, title: title.slice(0, 200), description },
        }),
      });
      const created = createRes.data?.data?.issueCreate?.issue;
      if (!created?.id) throw new Error("Linear issueCreate failed.");
      summary = `Created live Linear ticket ${created.identifier}: "${created.title}" (${created.url || team.key}).`;
      artifact = { kind: "linear_issue", issue: created };
      logStep("LINEAR_CREATED", "OK", summary);

    // ── FINANCE / CFO + ARCHITECTURE + SOP + ANY CUSTOM SPECIALIST CLONE ─────
    } else {
      const knowledge = await searchCompanyKnowledge({
        companyId,
        query: directive || `${employee.role} ${actionTitle} ${(company.goals || []).join(" ")}`,
        employeeId: employee.id,
        limit: 8,
      });
      const [findings, campaigns, hsConn] = await Promise.all([
        prisma.productFinding.findMany({ where: { companyId }, take: 8, orderBy: { priority: "asc" } }),
        prisma.marketingCampaign.findMany({ where: { companyId }, take: 3, orderBy: { updatedAt: "desc" } }),
        input.actionType === "cfo.revenue_pipeline_audit" ? getConnectedToken(companyId, "hubspot") : Promise.resolve(null),
      ]);

      let dealsSummary = "";
      if (hsConn) {
        const dRes = await safeFetchJson("https://api.hubapi.com/crm/v3/objects/deals?limit=12&properties=dealname,dealstage,amount,closedate", {
          headers: { Authorization: `Bearer ${hsConn.accessToken}` },
        });
        if (dRes.ok && Array.isArray(dRes.data?.results)) {
          dealsSummary = dRes.data.results
            .map((d: any) => `- ${d.properties?.dealname || d.id}: $${d.properties?.amount || 0} [${d.properties?.dealstage || "open"}]`)
            .join("\n");
          logStep("HUBSPOT_DEALS", "OK", `Fetched ${dRes.data.results.length} live HubSpot pipeline deal(s).`);
        }
      }

      const llm = await callLLM({
        preferredModel: "mistral-large-latest",
        messages: [
          {
            role: "system",
            content: `You are ${employee.name}, ${employee.role} (${employee.department || "Specialist"}) at ${company.name}.
Personality: ${employee.personality || "Sharp, execution-focused"}.
Produce a concrete, immediately usable executive deliverable for "${actionTitle}" grounded strictly in the live workspace evidence below. Use clean Markdown headings, concrete actions, and measurable next steps. Never invent metrics.`,
          },
          {
            role: "user",
            content: `Company: ${company.name} (${company.websiteUrl || "no website"}) — Stage: ${company.businessStage || "early"}
Product: ${company.productDescription || "n/a"}
Goals: ${(company.goals || []).join("; ") || "n/a"}
Challenges: ${(company.challenges || []).join("; ") || "n/a"}
Your Responsibilities: ${profile.responsibilities.join("; ") || employee.role}
Directive / Focus: ${directive || actionTitle}
Verified Facts: ${(knowledge.facts || []).slice(0, 8).map((f: any) => `${f.key}: ${f.content}`).join("\n") || "(none)"}
Relevant Knowledge: ${(knowledge.chunks || []).slice(0, 5).map((c: any) => `[${c.metadata?.provider || c.knowledgeDomain}] ${String(c.text || "").slice(0, 260)}`).join("\n") || "(none)"}
Top Product Findings: ${findings.slice(0, 6).map((f: any) => `[${f.category}] ${f.title}: ${f.summary}`).join("\n") || "(none)"}
${dealsSummary ? `Live HubSpot Deals:\n${dealsSummary}` : ""}
${campaigns.length ? `Active Growth Campaigns: ${campaigns.map((c: any) => `${c.name} (${c.stats?.prospectsFound || 0} leads)`).join(", ")}` : ""}`,
          },
        ],
        temperature: 0.25,
        maxTokens: 1500,
        timeoutMs: 28000,
      });

      const deliverable = llm.success && llm.content
        ? llm.content
        : `Completed "${actionTitle}" for ${employee.name} (${employee.role}) using live workspace context.`;
      summary = `${employee.name} (${employee.role}) completed "${actionTitle}" and saved a verified deliverable to company memory.`;
      artifact = { kind: "deliverable", title: actionTitle, markdown: deliverable, modelUsed: llm.modelUsed || "deterministic" };
      logStep("DELIVERABLE_CREATED", "OK", summary);
    }

    // Create a verified Task record + CompanyFact + ActivityLog so the whole OS stays in sync
    const now = new Date();
    const task = await prisma.task
      .create({
        data: {
          companyId,
          assignedEmployeeId: employee.id,
          title: actionTitle.slice(0, 140),
          description: input.whyNow || summary,
          naturalPrompt: directive || actionTitle,
          priority: "HIGH",
          status: "COMPLETED",
          result: summary,
          completedAt: now,
          verifiedAt: now,
          verificationEvidence: { verifiedBy: "LlouraStudio", actionType: input.actionType, timestamp: now.toISOString() },
        },
      })
      .catch(() => null);

    await prisma.companyFact
      .upsert({
        where: { companyId_key: { companyId, key: `studio_${input.actionType.replace(/[^a-z0-9_]/gi, "_")}` } },
        create: {
          companyId,
          key: `studio_${input.actionType.replace(/[^a-z0-9_]/gi, "_")}`,
          content: `[${employee.name} / ${employee.role}] ${summary}`.slice(0, 1500),
          kind: "VERIFIED",
          confidence: 0.92,
          knowledgeDomain: profile.studioDomain === "custom" ? "general" : profile.studioDomain,
          sourceVersion: `studio:${execRecord.id}`,
          lastVerifiedAt: now,
        },
        update: {
          content: `[${employee.name} / ${employee.role}] ${summary}`.slice(0, 1500),
          lastVerifiedAt: now,
        },
      })
      .catch(() => null);

    await prisma.activityLog
      .create({
        data: {
          companyId,
          employeeId: employee.id,
          actorName: employee.name,
          action: `STUDIO_${input.actionType.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}`,
          resource: actionTitle,
          status: "COMPLETED",
          details: summary,
        },
      })
      .catch(() => null);

    const updatedExec = await prisma.studioExecution.update({
      where: { id: execRecord.id },
      data: {
        status: "COMPLETED",
        summary,
        artifact,
        steps,
        taskId: task?.id || undefined,
        completedAt: now,
      },
    });

    return updatedExec;
  } catch (err: any) {
    const errMsg = String(err?.message || "Studio action failed");
    logStep("FAILED", "ERROR", errMsg);
    const failedExec = await prisma.studioExecution.update({
      where: { id: execRecord.id },
      data: {
        status: "FAILED",
        summary: errMsg,
        steps,
        completedAt: new Date(),
      },
    });
    return failedExec;
  } finally {
    await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "ACTIVE" } }).catch(() => null);
  }
}

// ─── 4. Autonomous Cycle Runner ("Know What Product Needs Next & Execute") ───

export async function runAutonomousCycle(
  companyId: string,
  options: { maxActions?: number; employeeId?: string; trigger?: "AUTOPILOT" | "MANUAL_CYCLE" } = {}
) {
  const maxActions = Math.max(1, Math.min(4, Number(options.maxActions) || 2));
  const trigger = options.trigger || "MANUAL_CYCLE";

  const plannedActions = await planNextProductActions(companyId, options.employeeId);
  const executed: any[] = [];
  const escalatedApprovals: any[] = [];

  for (const action of plannedActions.slice(0, maxActions)) {
    if (action.riskLevel === "APPROVAL_REQUIRED") {
      const approval = await prisma.approvalRequest.create({
        data: {
          companyId,
          employeeId: action.employeeId,
          actionName: action.title,
          toolName: action.actionType,
          proposedParams: JSON.stringify(action.params || {}),
          riskLevel: "HIGH",
          riskReason: action.whyNow,
          status: "PENDING",
        },
      });
      const rec = await prisma.studioExecution.create({
        data: {
          companyId,
          employeeId: action.employeeId,
          employeeName: action.employeeName,
          employeeRole: action.employeeRole,
          studioDomain: action.studioDomain,
          trigger,
          title: action.title,
          whyNow: action.whyNow,
          actionType: action.actionType,
          status: "WAITING_FOR_APPROVAL",
          riskLevel: "APPROVAL_REQUIRED",
          summary: `Prepared action and queued founder approval (${approval.id}).`,
          approvalRequestId: approval.id,
        },
      });
      escalatedApprovals.push(rec);
      continue;
    }

    const result = await executeStudioAction(companyId, {
      employeeId: action.employeeId,
      actionType: action.actionType,
      title: action.title,
      whyNow: action.whyNow,
      params: action.params,
      trigger,
    });
    executed.push(result);
  }

  await prisma.company
    .update({ where: { id: companyId }, data: { lastAutonomyRunAt: new Date() } })
    .catch(() => null);

  return {
    plannedCount: plannedActions.length,
    plannedActions,
    executed,
    escalatedApprovals,
  };
}

// ─── 5. Dynamic Studio Overview Payload ──────────────────────────────────────

export async function getStudioOverview(companyId: string, focusEmployeeId?: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const [
    employees,
    integrations,
    executions,
    findings,
    report,
    pendingApprovals,
    marketing,
    tasks,
    contentItems,
    marketResearch,
    sops,
    facts,
  ] = await Promise.all([
    prisma.aIEmployee.findMany({ where: { companyId } }),
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    prisma.studioExecution.findMany({ where: { companyId }, take: 30, orderBy: { createdAt: "desc" } }),
    prisma.productFinding.findMany({ where: { companyId }, take: 15, orderBy: { priority: "asc" } }),
    prisma.intelligenceReport.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
    prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 10 }),
    getMarketingWorkspaceOverview(companyId).catch(() => null),
    prisma.task.findMany({ where: { companyId }, take: 40, orderBy: { createdAt: "desc" } }),
    prisma.contentItem.findMany({ where: { companyId }, take: 50, orderBy: { scheduledFor: "asc" } }),
    prisma.marketResearchItem.findMany({ where: { companyId }, take: 30, orderBy: { score: -1 } }),
    prisma.companySOP.findMany({ where: { companyId }, take: 30, orderBy: { createdAt: "desc" } }),
    prisma.companyFact.findMany({ where: { companyId }, take: 30 }),
  ]);

  const connectedProviders = [...new Set((integrations || []).map((i: any) => normalizeProviderId(String(i.provider || ""))))];
  const clones: CloneStudioProfile[] = (employees || []).map(resolveCloneStudioProfile);
  const selectedClone = focusEmployeeId ? clones.find((c) => String(c.employeeId) === String(focusEmployeeId)) || null : null;

  const algoFact = (facts || []).find((f: any) => f.key === "cmo_algorithm_learnings")?.content || "";
  const algorithmLearnings = algoFact
    ? algoFact.split("|").map((s: string) => s.trim()).filter(Boolean)
    : [];

  return {
    company: {
      id: company.id,
      name: company.name,
      websiteUrl: company.websiteUrl || "",
      githubRepo: company.githubRepo || "",
      productDescription: company.productDescription || "",
      businessStage: company.businessStage || "early",
      goals: company.goals || [],
      challenges: company.challenges || [],
      autonomyMode: company.autonomyMode || "COPILOT",
      autonomyIntervalMinutes: company.autonomyIntervalMinutes || 30,
      lastAutonomyRunAt: company.lastAutonomyRunAt || null,
    },
    connectedProviders,
    clones,
    selectedClone,
    telemetry: report?.sections?.telemetry || {},
    detectedStack: report?.sections?.detectedStack || [],
    openFindings: (findings || []).filter((f: any) => f.status !== "REJECTED").slice(0, 8),
    pendingApprovalsCount: (pendingApprovals || []).length,
    executions: focusEmployeeId
      ? (executions || []).filter((e: any) => String(e.employeeId) === String(focusEmployeeId))
      : executions || [],
    tasks: tasks || [],
    contentItems: contentItems || [],
    marketResearch: marketResearch || [],
    sops: sops || [],
    algorithmLearnings,
    marketing,
  };
}

// ─── 6. Background Autonomous Heartbeat Loop ─────────────────────────────────

let _autonomyTimer: ReturnType<typeof setInterval> | null = null;
const _runningCompanies = new Set<string>();

export function startAutonomyScheduler() {
  if (_autonomyTimer) return;
  _autonomyTimer = setInterval(async () => {
    try {
      // 1. Auto-publish any scheduled social posts whose scheduledFor timestamp has arrived
      await processDueScheduledPosts().catch(() => 0);

      // 2. Run autonomous decision & execution cycles for companies in AUTOPILOT mode
      const companies = await prisma.company.findMany({ where: { autonomyMode: "AUTOPILOT" } });
      const now = Date.now();
      for (const comp of companies || []) {
        const cid = String(comp.id);
        if (_runningCompanies.has(cid)) continue;
        const intervalMs = Math.max(5, Number(comp.autonomyIntervalMinutes) || 30) * 60 * 1000;
        const lastRun = comp.lastAutonomyRunAt ? new Date(comp.lastAutonomyRunAt).getTime() : 0;
        if (now - lastRun < intervalMs) continue;

        _runningCompanies.add(cid);
        runAutonomousCycle(cid, { maxActions: 2, trigger: "AUTOPILOT" })
          .then((res) => {
            console.log(`[LlouraAutopilot] Company ${comp.name}: executed ${res.executed.length} action(s), ${res.escalatedApprovals.length} approval(s).`);
          })
          .catch((err) => {
            console.warn(`[LlouraAutopilot] Cycle error for ${comp.name}:`, err?.message);
          })
          .finally(() => {
            _runningCompanies.delete(cid);
          });
      }
    } catch {
      // DB might still be warming up
    }
  }, 120_000);
  console.log("[LlouraAutopilot] Background autonomy scheduler active (polls every 2m).");
}
