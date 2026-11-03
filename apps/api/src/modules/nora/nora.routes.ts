import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { callLLM, groundLLMResponse } from "@clone/ai-runtime";
import { searchCompanyKnowledge } from "../discovery/discovery.service";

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
    const [knowledge, findings, employees, tasks, approvals, integrations] = await Promise.all([
      searchCompanyKnowledge({ companyId, query: body.data.message, role: "NORA", limit: 8 }),
      prisma.productFinding.findMany({ where: { companyId }, take: 10, orderBy: { priority: "asc" } }),
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.task.findMany({ where: { companyId }, take: 10, orderBy: { createdAt: "desc" } }),
      prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 5 }),
      prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    ]);

    const facts = knowledge.facts || [];
    const chunks = knowledge.chunks || [];
    const openTasks = tasks.filter((t: any) => t.status !== "COMPLETED" && t.status !== "DONE");
    const completedTasks = tasks.filter((t: any) => t.status === "COMPLETED" || t.status === "DONE");

    // Never include tokens/secrets — only sanitized company knowledge & evidence
    const context = `
Company: ${company?.name || "Workspace"}
Product: ${company?.productDescription || "n/a"}
Stage: ${company?.businessStage || "n/a"}
Goals: ${(company?.goals || []).join("; ") || "n/a"}
Challenges: ${(company?.challenges || []).join("; ") || "n/a"}
Connected Integrations: ${integrations.map((i: any) => `${i.provider} (${i.permissionLevel || "READ_ONLY"})`).join(", ") || "none"}
Verified & Inferred Facts:
${facts.map((f: any) => `- [${f.kind} ${Math.round((f.confidence || 0) * 100)}%] ${f.key}: ${f.content}`).join("\n") || "(none)"}
Relevant Knowledge Excerpts:
${chunks.slice(0, 4).map((c: any) => `- [${c.metadata?.provider || c.knowledgeDomain}] ${String(c.text || "").slice(0, 220)}`).join("\n") || "(none)"}
Priorities & Findings:
${findings.map((f: any) => `- ${f.title} (${f.category}, ${f.kind}, owner: ${f.suggestedOwnerRole || "Team"})`).join("\n") || "(none)"}
AI Team: ${employees.map((e: any) => `${e.name} (${e.role})`).join(", ") || "(none provisioned yet)"}
Open Tasks: ${openTasks.map((t: any) => `${t.title} [${t.status}]`).join("; ") || "(none)"}
Completed Verified Tasks: ${completedTasks.map((t: any) => t.title).join("; ") || "(none)"}
Pending Approvals: ${approvals.length}
`.trim();

    const llm = await callLLM({
      preferredModel: "mistral-small-latest",
      messages: [
        {
          role: "system",
          content: `You are Nora, the central company intelligence for Clone — the AI workforce platform for solo founders.
You are NOT a specialist employee. You coordinate understanding across the company and recommend or queue work for specialist Clones (CTO, CMO, COO, CFO).
Speak clearly and cite evidence kinds (VERIFIED vs INFERENCE vs UNKNOWN). Never invent integration results or claim actions completed without verified runtime evidence.
You cannot execute unauthorized write actions directly; all actions pass through the Runtime Engine, AuthorityGate, and founder approval when required.

COMPANY CONTEXT:
${context}`,
        },
        ...(body.data.history || []).slice(-8),
        { role: "user", content: body.data.message },
      ],
      temperature: 0.3,
      maxTokens: 700,
    });

    let rawReply = "";
    let modelUsed = llm.modelUsed || "nora-evidence-engine";

    if (llm.success && llm.content) {
      rawReply = llm.content;
    } else {
      // Deterministic, grounded fallback using real workspace knowledge when external LLM is offline
      const topPriority = findings[0];
      const teamList = employees.length
        ? employees.map((e: any) => `${e.name} (${e.role})`).join(", ")
        : "no specialist Clones provisioned yet";
      rawReply = [
        `**${company?.name || "Workspace"} Briefing (Nora Intelligence):**`,
        company?.productDescription
          ? `- **Product [VERIFIED]:** ${company.productDescription}`
          : `- **Product [UNKNOWN]:** Product description has not been verified yet.`,
        `- **AI Team:** ${teamList}.`,
        `- **Active Work:** ${openTasks.length} open task(s), ${completedTasks.length} completed, and ${approvals.length} pending founder approval(s).`,
        topPriority
          ? `- **Top Recommended Priority [${topPriority.kind}]:** ${topPriority.title} — suggested owner: ${topPriority.suggestedOwnerRole || "CTO"} (${topPriority.expectedOutcome || topPriority.summary}).`
          : `- **Priorities:** Run Product Discovery or review your Starting Plan to queue new specialist tasks.`,
        chunks.length > 0
          ? `- **Matched Knowledge Evidence:** Found ${chunks.length} indexed chunk(s) across ${[...new Set(chunks.map((c: any) => c.knowledgeDomain))].join(", ")}.`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    }

    const grounded = groundLLMResponse(rawReply, {
      executedTools: [],
      mode: "conversation",
    });

    const finalResponse = grounded.safe ? rawReply : grounded.sanitised;

    return reply.send({
      success: true,
      data: {
        response: finalResponse,
        model: modelUsed,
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
