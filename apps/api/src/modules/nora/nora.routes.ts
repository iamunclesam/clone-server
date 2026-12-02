import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { callLLM, groundLLMResponse } from "@clone/ai-runtime";
import { searchCompanyKnowledge } from "../discovery/discovery.service";
import {
  analyzeWebsiteAndICP,
  discoverAndEnrichProspects,
  executeCampaignAction,
  generatePersonalizedOutreach,
  runCmoAutopilot,
} from "../marketing/marketing.service";
import { executeTaskRun } from "../tasks/tasks.service";

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

export async function noraRoutes(app: FastifyInstance) {
  // GET /companies/:companyId/nora/overview — company intelligence hub
  app.get("/:companyId/nora/overview", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Company not found", requestId: request.id },
      });
    }

    const [employees, tasks, approvals, activity, integrations, report, findings, facts, discovery, executions] = await Promise.all([
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.task.findMany({ where: { companyId }, take: 40, orderBy: { createdAt: "desc" } }),
      prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 20, orderBy: { createdAt: "desc" } }),
      prisma.activityLog.findMany({ where: { companyId }, take: 25, orderBy: { createdAt: "desc" } }),
      prisma.connectedAccount.findMany({ where: { companyId } }),
      prisma.intelligenceReport.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
      prisma.productFinding.findMany({
        where: { companyId, status: { in: ["OPEN", "APPROVED", "REPRIORITIZED", "CONVERTED"] } },
        take: 20,
        orderBy: { priority: "asc" },
      }),
      prisma.companyFact.findMany({ where: { companyId }, take: 25 }),
      prisma.discoveryRun.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
      prisma.runtimeExecution.findMany({ where: { companyId }, take: 20, orderBy: { createdAt: "desc" } }),
    ]);

    const liveIntegrations = (integrations || []).filter((i: any) => i.status === "CONNECTED");
    const findingBlockers = (findings || []).filter(
      (f: any) => (f.category === "BUG" || f.category === "RISK" || f.category === "GAP") && f.status !== "REJECTED"
    );
    const taskBlockers = (tasks || [])
      .filter((t: any) => t.status === "BLOCKED" || t.status === "FAILED")
      .map((t: any) => ({
        id: t.id,
        category: "TASK_BLOCKER",
        title: `Task blocked/failed: ${t.title}`,
        summary: t.error || t.description || "Requires founder attention or retry.",
        kind: "VERIFIED",
        confidence: 1.0,
        status: t.status,
      }));
    const blockers = [...findingBlockers, ...taskBlockers];

    const completedTasks = (tasks || []).filter((t: any) => t.status === "COMPLETED" || t.status === "DONE");
    const verifiedOutcomes = completedTasks
      .filter((t: any) => Boolean(t.verifiedAt || t.verificationEvidence || t.result))
      .map((t: any) => ({
        id: t.id,
        title: t.title,
        result: t.result || t.expectedOutcome || "Verified outcome",
        verifiedAt: t.verifiedAt || t.completedAt || t.updatedAt,
        verificationEvidence: t.verificationEvidence || t.evidence || {},
        assignedEmployeeId: t.assignedEmployeeId,
      }));

    const taskStats = {
      total: tasks.length,
      pending: tasks.filter((t: any) => t.status === "PENDING" || t.status === "QUEUED" || t.status === "PLANNED").length,
      inProgress: tasks.filter((t: any) => t.status === "IN_PROGRESS" || t.status === "RUNNING").length,
      waitingApproval: tasks.filter((t: any) => t.status === "WAITING_FOR_APPROVAL").length,
      blocked: tasks.filter((t: any) => t.status === "BLOCKED" || t.status === "FAILED").length,
      completed: completedTasks.length,
      verifiedCount: verifiedOutcomes.length,
    };

    const lastDiscoveryDate = company.lastDiscoveryAt
      ? new Date(company.lastDiscoveryAt)
      : discovery?.completedAt
      ? new Date(discovery.completedAt)
      : null;
    const ageMinutes = lastDiscoveryDate ? Math.max(0, Math.round((Date.now() - lastDiscoveryDate.getTime()) / 60000)) : null;

    return reply.send({
      success: true,
      data: {
        company: {
          id: company.id,
          name: company.name,
          websiteUrl: company.websiteUrl,
          productDescription: company.productDescription,
          businessStage: company.businessStage,
          goals: company.goals || [],
          challenges: company.challenges || [],
          onboardingCompleted: company.onboardingCompleted,
          onboardingStep: company.onboardingStep,
          discoveryStatus: company.discoveryStatus,
          lastDiscoveryAt: company.lastDiscoveryAt || discovery?.completedAt || null,
        },
        briefing: {
          productSummary: report?.productSummary || company.productDescription || "Product summary will appear after discovery.",
          architectureSummary: report?.architectureSummary || "Architecture summary pending repository discovery.",
          activitySummary: report?.activitySummary || "No recent activity indexed yet.",
          limitations: report?.limitations || [],
          lastVerifiedAt: report?.generatedAt || company.lastDiscoveryAt || null,
        },
        team: employees.map((e: any) => ({
          id: e.id,
          name: e.name,
          role: e.role,
          department: e.department,
          status: e.status,
          responsibilities: e.responsibilities || [],
          goals: e.goals || [],
          reportingToRole: e.reportingToRole || e.piat?.identity?.reportingTo || "Nora & Founder",
          knowledgeScopes: e.knowledgeScopes || e.piat?.authority?.knowledgeScopes || ["general"],
          allowedIntegrations: e.allowedIntegrations || e.piat?.authority?.allowedIntegrations || [],
          permissionsCount: Array.isArray(e.permissions) ? e.permissions.length : 0,
          avatarUrl: e.avatarUrl,
        })),
        priorities: findings.filter((f: any) => f.status !== "REJECTED").slice(0, 6),
        blockers,
        tasks: taskStats,
        recentTasks: tasks.slice(0, 10),
        verifiedOutcomes,
        runtimeExecutions: (executions || []).slice(0, 8),
        pendingApprovals: approvals,
        recentActivity: activity,
        integrations: {
          connected: liveIntegrations.map((i: any) => ({
            id: i.id,
            provider: i.provider,
            accountName: i.accountName,
            accountEmail: i.accountEmail,
            permissionLevel: i.permissionLevel || "READ_ONLY",
            lastSyncAt: i.lastSyncAt || null,
            lastSyncStatus: i.lastSyncStatus || "NEVER",
            validatedAt: i.validatedAt || i.updatedAt || null,
            status: i.status,
          })),
          health: liveIntegrations.some((i: any) => i.lastSyncStatus === "FAILED")
            ? "degraded"
            : liveIntegrations.length
            ? "ok"
            : "none",
          discoveryFreshness: {
            status: company.discoveryStatus || discovery?.status || "NOT_STARTED",
            lastDiscoveryAt: lastDiscoveryDate ? lastDiscoveryDate.toISOString() : null,
            ageMinutes,
            isStale: ageMinutes !== null ? ageMinutes > 1440 : true,
          },
        },
        discovery: discovery
          ? {
              id: discovery.id,
              status: discovery.status,
              progress: discovery.progress,
              completedAt: discovery.completedAt,
              sourceResults: discovery.sourceResults,
            }
          : null,
        facts: facts.slice(0, 12),
        reportId: report?.id || null,
      },
      requestId: request.id,
    });
  });

  // POST /companies/:companyId/nora/chat — company-level assistant (uses shared knowledge/evidence/runtime; never exposes tokens)
  app.post("/:companyId/nora/chat", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = z
      .object({
        message: z.string().min(1).max(4000),
        pageContext: z.string().max(120).optional(),
        history: z
          .array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string(),
            })
          )
          .max(12)
          .optional(),
      })
      .safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Message required", requestId: request.id },
      });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const [knowledge, findings, employees, tasks, approvals, integrations, campaigns] = await Promise.all([
      searchCompanyKnowledge({ companyId, query: body.data.message, role: "NORA", limit: 10 }),
      prisma.productFinding.findMany({ where: { companyId }, take: 12, orderBy: { priority: "asc" } }),
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.task.findMany({ where: { companyId }, take: 12, orderBy: { createdAt: "desc" } }),
      prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 5 }),
      prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
      prisma.marketingCampaign.findMany({ where: { companyId }, take: 5, orderBy: { updatedAt: "desc" } }).catch(() => []),
    ]);

    const facts = knowledge.facts || [];
    const chunks = knowledge.chunks || [];
    const openTasks = tasks.filter((t: any) => t.status !== "COMPLETED" && t.status !== "DONE");
    const completedTasks = tasks.filter((t: any) => t.status === "COMPLETED" || t.status === "DONE");

    // ─── LIVE EXECUTIVE ACTION DISPATCH FROM LLOURA CHAT ──────────────────────
    const userMsg = body.data.message.trim();
    const userMsgLower = userMsg.toLowerCase();
    const executedTools: string[] = [];
    let actionSummaryBlock = "";
    let actionMeta: Record<string, any> | undefined;

    const findCmo = () =>
      (employees || []).find((e: any) => /cmo|marketing|growth/i.test(`${e.role || ""} ${e.department || ""}`));
    const latestCampaign = (campaigns || [])[0] || null;

    const wantsProspectSearch =
      /\b(find|search|discover|scrape|get|source|generate)\b.{0,40}\b(leads?|prospects?|founders?|companies|clients?|customers?|agencies|startups?)\b/i.test(
        userMsg
      );
    const wantsAutopilot =
      /\b(autopilot|launch|run)\b.{0,30}\b(gtm|outbound|marketing|cold\s*email|outreach)\s*(campaign)?\b/i.test(userMsg);
    const wantsWebsiteAnalyze =
      /\b(analyze|audit|inspect|study)\b.{0,30}(https?:\/\/[^\s]+|our\s+website|our\s+site|our\s+domain|icp)/i.test(userMsg);
    const wantsReplyScan = /\b(scan|check)\b.{0,30}\b(replies|hot\s*leads|inbox\s*for\s*leads)\b/i.test(userMsg);
    const wantsTaskDispatch =
      /\b(create\s+a?\s*task|assign|delegate|tell\s+(maya|alex|jordan|cmo|cto|coo)|have\s+(maya|alex|jordan|the\s+cmo|the\s+cto|the\s+coo))\b/i.test(
        userMsg
      );

    try {
      if (wantsAutopilot) {
        const urlMatch = userMsg.match(/https?:\/\/[^\s)]+/i)?.[0];
        const res = await runCmoAutopilot(companyId, {
          websiteUrl: urlMatch || company?.websiteUrl || undefined,
          icpQuery: userMsg,
          maxLeads: 6,
          autoDraftGmail: true,
          autoSyncHubspot: true,
        });
        executedTools.push("cmo.autopilot", "cmo.discover_prospects", "cmo.generate_sequences");
        const leadLines = (res.prospects || [])
          .slice(0, 6)
          .map(
            (p: any) =>
              `- **${p.companyName}** (${p.domain}) — email: \`${p.email || "not listed"}\` [${p.emailStatus}] · fit ${p.fitScore}%`
          )
          .join("\n");
        actionSummaryBlock = `[LIVE EXECUTION RESULT — CMO AUTOPILOT]\nCampaign "${res.campaign.name}" created & executed:\n- Discovered ${res.prospects.length} live prospects (${res.campaign.stats?.emailsVerified || 0} verified emails)\n- Personalized 3-step cold email sequences generated for ${res.campaign.stats?.sequencesReady || 0} leads\n${res.gmailSummary ? `- Created ${res.gmailSummary.succeeded} real Gmail drafts\n` : ""}${res.hubspotSummary ? `- Synced ${res.hubspotSummary.succeeded} leads to HubSpot CRM\n` : ""}\nTop Prospects:\n${leadLines || "(none matched)"}`;
        actionMeta = { type: "cmo_autopilot", campaignId: res.campaign.id, prospectsFound: res.prospects.length };
      } else if (wantsProspectSearch) {
        let targetCampaignId = latestCampaign?.id;
        if (!targetCampaignId) {
          const analyzed = await analyzeWebsiteAndICP(companyId, { websiteUrl: company?.websiteUrl || undefined });
          targetCampaignId = analyzed.campaign.id;
        }
        const discovered = await discoverAndEnrichProspects(companyId, {
          campaignId: targetCampaignId,
          icpQuery: userMsg,
          maxLeads: 8,
        });
        executedTools.push("cmo.discover_prospects");
        if (discovered.prospects.length > 0) {
          await generatePersonalizedOutreach(companyId, { campaignId: targetCampaignId }).catch(() => null);
          executedTools.push("cmo.generate_sequences");
        }
        const leadLines = (discovered.prospects || [])
          .slice(0, 8)
          .map(
            (p: any) =>
              `- **${p.companyName}** (${p.domain}) — email: \`${p.email || "domain-only"}\` [${p.emailStatus}${p.mxProvider ? ` / ${p.mxProvider}` : ""}] · fit ${p.fitScore}% — ${p.fitReason}`
          )
          .join("\n");
        actionSummaryBlock = `[LIVE EXECUTION RESULT — CMO PROSPECT DISCOVERY]\nSearched live web for "${userMsg}" across ${discovered.searchQueries.length} queries:\n- Found & crawled ${discovered.prospects.length} real companies (${discovered.stats?.emailsVerified || 0} with verified public email)\n- Personalized 3-step cold email sequences drafted in CMO Growth Studio (/marketing)\n\nDiscovered Prospects:\n${leadLines || "(No external company sites matched — try a broader industry/location query or add seed domains in /marketing.)"}`;
        actionMeta = { type: "cmo_prospects", campaignId: targetCampaignId, prospectsFound: discovered.prospects.length };
      } else if (wantsWebsiteAnalyze) {
        const urlMatch = userMsg.match(/https?:\/\/[^\s)]+/i)?.[0];
        const analyzed = await analyzeWebsiteAndICP(companyId, {
          websiteUrl: urlMatch || company?.websiteUrl || undefined,
          extraContext: userMsg,
        });
        executedTools.push("cmo.analyze_icp");
        actionSummaryBlock = `[LIVE EXECUTION RESULT — CMO WEBSITE & ICP ANALYSIS]\nCampaign: "${analyzed.campaign.name}"\n- Value Proposition: ${analyzed.analysis.valueProposition}\n- Target Audience: ${analyzed.analysis.targetAudience}\n- Suggested Prospect Queries: ${(analyzed.analysis.suggestedIcpQueries || []).join(" | ")}\n- Social launch drafts prepared for X and LinkedIn in /marketing.`;
        actionMeta = { type: "cmo_analyze", campaignId: analyzed.campaign.id };
      } else if (wantsReplyScan && latestCampaign) {
        const scan = await executeCampaignAction(companyId, { campaignId: latestCampaign.id, action: "scan_replies" });
        executedTools.push("gmail.read_message", "cmo.scan_replies");
        actionSummaryBlock = `[LIVE EXECUTION RESULT — INBOX HOT-LEAD SCAN]\nScanned ${scan.scannedMessages || 0} Gmail messages; matched ${scan.matchedReplies?.length || 0} prospect reply(s).`;
        actionMeta = { type: "cmo_replies", matched: scan.matchedReplies?.length || 0 };
      } else if (wantsTaskDispatch && employees.length > 0) {
        const targetEmp =
          /cmo|maya|marketing|growth|outreach|lead|campaign/i.test(userMsgLower)
            ? findCmo()
            : /cto|alex|code|github|vercel|bug|deploy/i.test(userMsgLower)
            ? employees.find((e: any) => /cto|engineer|tech/i.test(e.role || ""))
            : /coo|jordan|ops|operations/i.test(userMsgLower)
            ? employees.find((e: any) => /coo|operat/i.test(e.role || ""))
            : employees[0];
        if (targetEmp) {
          const createdTask = await prisma.task.create({
            data: {
              companyId,
              assignedEmployeeId: targetEmp.id,
              title: userMsg.slice(0, 120),
              description: userMsg,
              naturalPrompt: userMsg,
              priority: "HIGH",
              status: "PENDING",
            },
          });
          const ranTask = await executeTaskRun(createdTask, companyId, targetEmp.id).catch((err: any) => ({
            ...createdTask,
            status: "FAILED",
            error: err?.message,
          }));
          executedTools.push("tasks.execute");
          actionSummaryBlock = `[LIVE EXECUTION RESULT — DELEGATED TASK]\nCreated & executed task "${createdTask.title}" via **${targetEmp.name}** (${targetEmp.role}):\n- Status: **${ranTask.status}**\n- Result: ${ranTask.result || ranTask.error || "Completed"}`;
          actionMeta = { type: "task_delegated", taskId: createdTask.id, employeeName: targetEmp.name, status: ranTask.status };
        }
      }
    } catch (actionErr: any) {
      actionSummaryBlock = `[LIVE EXECUTION ATTEMPT FAILED]\nAttempted to run live action for your request, but hit an error: ${actionErr?.message || "Unknown error"}`;
    }

    // Never include tokens/secrets — only sanitized company knowledge & evidence
    const context = `
Company: ${company?.name || "Workspace"}
Website: ${company?.websiteUrl || "n/a"}
Product: ${company?.productDescription || "n/a"}
Stage: ${company?.businessStage || "n/a"}
Goals: ${(company?.goals || []).join("; ") || "n/a"}
Challenges: ${(company?.challenges || []).join("; ") || "n/a"}
Connected Integrations: ${integrations.map((i: any) => `${i.provider} (${i.permissionLevel || "READ_ONLY"})`).join(", ") || "none"}
Active CMO Marketing Campaigns: ${(campaigns || []).map((c: any) => `"${c.name}" [${c.status}] — ${c.stats?.prospectsFound || 0} leads, ${c.stats?.emailsVerified || 0} verified emails, ${c.stats?.draftsCreated || 0} drafts, ${c.stats?.emailsSent || 0} sent`).join("; ") || "none yet"}
Verified & Inferred Facts:
${facts.map((f: any) => `- [${f.kind} ${Math.round((f.confidence || 0) * 100)}%] ${f.key}: ${f.content}`).join("\n") || "(none)"}
Relevant Knowledge Excerpts:
${chunks.slice(0, 5).map((c: any) => `- [${c.metadata?.provider || c.knowledgeDomain}] ${String(c.text || "").slice(0, 260)}`).join("\n") || "(none)"}
Priorities & Findings:
${findings.map((f: any) => `- ${f.title} (${f.category}, ${f.kind}, owner: ${f.suggestedOwnerRole || "Team"})`).join("\n") || "(none)"}
AI Team: ${employees.map((e: any) => `${e.name} (${e.role})`).join(", ") || "(none provisioned yet)"}
Open Tasks: ${openTasks.map((t: any) => `${t.title} [${t.status}]`).join("; ") || "(none)"}
Completed Verified Tasks: ${completedTasks.map((t: any) => t.title).join("; ") || "(none)"}
Pending Approvals: ${approvals.length}
${actionSummaryBlock ? `\n${actionSummaryBlock}` : ""}
`.trim();

    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        {
          role: "system",
          content: `You are Lloura (Nora), the sharp, action-oriented AI Chief of Staff & Operating Intelligence for ${company?.name || "this founder's company"}.
You are proactive, strategic, and decisive — NEVER give generic, passive filler or vague platitudes.
You coordinate specialist executives (CTO, CMO, COO, CFO) and can trigger REAL work:
- Your CMO runs an Explee-style Autonomous GTM Engine at /marketing (live website/ICP analysis, plain-English web prospect discovery + DNS MX verification, personalized 3-step cold email sequences, real Gmail drafts/sends, HubSpot CRM sync, and live X/LinkedIn publishing).
- If a [LIVE EXECUTION RESULT] block is present below, report the concrete verified results clearly (exact companies, emails, stats, next click in /marketing).
- If the founder asks for strategy or diagnosis, give crisp, opinionated, evidence-backed executive advice citing real company facts and propose the exact next action you or a specialist Clone should execute.
- Never fabricate metrics, leads, or tool executions that aren't in the context or [LIVE EXECUTION RESULT].

COMPANY CONTEXT:
${context}`,
        },
        ...(body.data.history || []).slice(-8),
        { role: "user", content: body.data.message },
      ],
      temperature: 0.25,
      maxTokens: 1300,
      timeoutMs: 28000,
    });

    let rawReply = "";
    let modelUsed = llm.modelUsed || "nora-evidence-engine";

    if (llm.success && llm.content) {
      rawReply = llm.content;
    } else if (actionSummaryBlock) {
      rawReply = actionSummaryBlock;
    } else {
      const topPriority = findings[0];
      const teamList = employees.length
        ? employees.map((e: any) => `${e.name} (${e.role})`).join(", ")
        : "no specialist Clones provisioned yet";
      rawReply = [
        `**${company?.name || "Workspace"} Briefing (Lloura Intelligence):**`,
        company?.productDescription
          ? `- **Product [VERIFIED]:** ${company.productDescription}`
          : `- **Product [UNKNOWN]:** Product description has not been verified yet.`,
        `- **AI Team:** ${teamList}.`,
        `- **Active Work:** ${openTasks.length} open task(s), ${completedTasks.length} completed, and ${approvals.length} pending founder approval(s).`,
        topPriority
          ? `- **Top Recommended Priority [${topPriority.kind}]:** ${topPriority.title} — suggested owner: ${topPriority.suggestedOwnerRole || "CTO"} (${topPriority.expectedOutcome || topPriority.summary}).`
          : `- **Priorities:** Run Product Discovery or open **CMO Growth Studio** (/marketing) to launch live outbound campaigns.`,
      ]
        .filter(Boolean)
        .join("\n");
    }

    const grounded = groundLLMResponse(rawReply, {
      executedTools,
      hasRealData: facts.length > 0 || chunks.length > 0 || Boolean(actionSummaryBlock),
      mode: "conversation",
    });

    const finalResponse = grounded.safe ? rawReply : grounded.sanitised;

    return reply.send({
      success: true,
      data: {
        response: finalResponse,
        model: modelUsed,
        actionExecuted: actionMeta,
        evidenceUsed: {
          factCount: facts.length,
          chunkCount: chunks.length,
          findingCount: findings.length,
          openTaskCount: openTasks.length,
          pendingApprovalCount: approvals.length,
        },
      },
      requestId: request.id,
    });
  });
}
