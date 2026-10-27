import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { callLLM } from "@clone/ai-runtime";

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

    const [employees, tasks, approvals, activity, integrations, report, findings, facts, discovery] = await Promise.all([
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.task.findMany({ where: { companyId }, take: 30, orderBy: { createdAt: "desc" } }),
      prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 20, orderBy: { createdAt: "desc" } }),
      prisma.activityLog.findMany({ where: { companyId }, take: 20, orderBy: { createdAt: "desc" } }),
      prisma.connectedAccount.findMany({ where: { companyId } }),
      prisma.intelligenceReport.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
      prisma.productFinding.findMany({ where: { companyId, status: { in: ["OPEN", "APPROVED"] } }, take: 10, orderBy: { priority: "asc" } }),
      prisma.companyFact.findMany({ where: { companyId }, take: 20 }),
      prisma.discoveryRun.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
    ]);

    const liveIntegrations = (integrations || []).filter((i: any) => i.status === "CONNECTED");
    const blockers = (findings || []).filter((f: any) => f.category === "BUG" || f.category === "RISK" || f.category === "GAP");
    const taskStats = {
      total: tasks.length,
      pending: tasks.filter((t: any) => t.status === "PENDING" || t.status === "QUEUED").length,
      inProgress: tasks.filter((t: any) => t.status === "IN_PROGRESS" || t.status === "RUNNING").length,
      completed: tasks.filter((t: any) => t.status === "COMPLETED" || t.status === "DONE").length,
    };

    return reply.send({
      success: true,
      data: {
        company: {
          id: company.id,
          name: company.name,
          productDescription: company.productDescription,
          businessStage: company.businessStage,
          goals: company.goals || [],
          challenges: company.challenges || [],
          onboardingCompleted: company.onboardingCompleted,
          onboardingStep: company.onboardingStep,
          discoveryStatus: company.discoveryStatus,
          lastDiscoveryAt: company.lastDiscoveryAt,
        },
        briefing: {
          productSummary: report?.productSummary || company.productDescription || "Product summary will appear after discovery.",
          architectureSummary: report?.architectureSummary || "",
          activitySummary: report?.activitySummary || "",
          limitations: report?.limitations || [],
        },
        team: employees.map((e: any) => ({
          id: e.id,
          name: e.name,
          role: e.role,
          department: e.department,
          status: e.status,
          responsibilities: e.responsibilities || [],
          avatarUrl: e.avatarUrl,
        })),
        priorities: findings.slice(0, 5),
        blockers,
        tasks: taskStats,
        recentTasks: tasks.slice(0, 8),
        pendingApprovals: approvals,
        recentActivity: activity,
        integrations: {
          connected: liveIntegrations.map((i: any) => ({
            provider: i.provider,
            accountName: i.accountName,
            status: i.status,
          })),
          health: liveIntegrations.length ? "ok" : "none",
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
        facts: facts.slice(0, 8),
        reportId: report?.id || null,
      },
      requestId: request.id,
    });
  });

  // POST /companies/:companyId/nora/chat — company-level assistant (read/recommend; no silent writes)
  app.post("/:companyId/nora/chat", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = z.object({
      message: z.string().min(1).max(4000),
      history: z.array(z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })).max(12).optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Message required", requestId: request.id },
      });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const [facts, findings, employees, tasks, approvals] = await Promise.all([
      prisma.companyFact.findMany({ where: { companyId }, take: 15 }),
      prisma.productFinding.findMany({ where: { companyId }, take: 10, orderBy: { priority: "asc" } }),
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.task.findMany({ where: { companyId }, take: 10, orderBy: { createdAt: "desc" } }),
      prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 5 }),
    ]);

    // Never include tokens/secrets — only sanitized company knowledge
    const context = `
Company: ${company?.name}
Product: ${company?.productDescription || "n/a"}
Goals: ${(company?.goals || []).join("; ") || "n/a"}
Facts:
${facts.map((f: any) => `- [${f.kind} ${Math.round((f.confidence || 0) * 100)}%] ${f.key}: ${f.content}`).join("\n") || "(none)"}
Priorities:
${findings.map((f: any) => `- ${f.title} (${f.category}, ${f.kind})`).join("\n") || "(none)"}
Team: ${employees.map((e: any) => `${e.name} (${e.role})`).join(", ") || "(none)"}
Open tasks: ${tasks.filter((t: any) => t.status !== "COMPLETED" && t.status !== "DONE").map((t: any) => t.title).join("; ") || "(none)"}
Pending approvals: ${approvals.length}
`.trim();

    const llm = await callLLM({
      preferredModel: "mistral-small-latest",
      messages: [
        {
          role: "system",
          content: `You are Nora, the company intelligence for Clone — the AI workforce platform for solo founders.
You are NOT a specialist employee. You coordinate understanding across the company and recommend work for CTO/CMO/COO Clones.
Speak clearly and cite evidence kinds (VERIFIED vs INFERENCE). Never invent integration results or claim actions completed.
You cannot execute write actions yourself; recommend routing through the Runtime Engine / specialist Clones and founder approval when needed.

COMPANY CONTEXT:
${context}`,
        },
        ...(body.data.history || []).slice(-8),
        { role: "user", content: body.data.message },
      ],
      temperature: 0.3,
      maxTokens: 700,
    });

    if (!llm.success) {
      return reply.status(502).send({
        success: false,
        error: { code: "LLM_ERROR", message: llm.error || "Nora is temporarily unavailable", requestId: request.id },
      });
    }

    return reply.send({
      success: true,
      data: {
        response: llm.content,
        model: llm.modelUsed || "mistral-small-latest",
      },
      requestId: request.id,
    });
  });
}
