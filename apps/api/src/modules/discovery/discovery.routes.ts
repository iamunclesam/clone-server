import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { getDiscoveryStatus, runDiscoveryJob } from "./discovery.service";

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

export async function discoveryRoutes(app: FastifyInstance) {
  // POST /companies/:companyId/discovery/runs — start (or resume idempotent) discovery
  app.post("/:companyId/discovery/runs", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = z.object({
      sources: z.array(z.string()).optional(),
      idempotencyKey: z.string().max(120).optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid discovery request", requestId: request.id },
      });
    }

    try {
      const result = await runDiscoveryJob({
        companyId,
        userId: request.user!.userId,
        sources: body.data.sources,
        idempotencyKey: body.data.idempotencyKey || `discover-${companyId}-${request.user!.userId}`,
      });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "DISCOVERY_FAILED", message: err?.message || "Could not start discovery", requestId: request.id },
      });
    }
  });

  // GET /companies/:companyId/discovery/status
  app.get("/:companyId/discovery/status", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const status = await getDiscoveryStatus(companyId);
    return reply.send({ success: true, data: status, requestId: request.id });
  });

  // GET /companies/:companyId/intelligence/report
  app.get("/:companyId/intelligence/report", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const report = await prisma.intelligenceReport.findFirst({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });
    const findings = await prisma.productFinding.findMany({
      where: { companyId },
      take: 50,
      orderBy: { priority: "asc" },
    });
    const facts = await prisma.companyFact.findMany({ where: { companyId }, take: 50 });

    return reply.send({
      success: true,
      data: { report, findings, facts },
      requestId: request.id,
    });
  });

  // PATCH /companies/:companyId/intelligence/findings/:findingId — approve / reject / reprioritize
  app.patch("/:companyId/intelligence/findings/:findingId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, findingId } = request.params as { companyId: string; findingId: string };
    const m = await guardCompanyAccess(companyId, request.user!.userId, reply, request.id);
    if (!m) return;
    if (!["OWNER", "ADMIN", "MANAGER"].includes(m.role)) {
      return reply.status(403).send({
        success: false,
        error: { code: "INSUFFICIENT_ROLE", message: "Only owners/admins can update findings", requestId: request.id },
      });
    }

    const body = z.object({
      status: z.enum(["OPEN", "APPROVED", "REJECTED", "REPRIORITIZED", "CONVERTED"]).optional(),
      priority: z.number().min(1).max(100).optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid finding update", requestId: request.id },
      });
    }

    const finding = await prisma.productFinding.findUnique({ where: { id: findingId } });
    if (!finding || finding.companyId !== companyId) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Finding not found", requestId: request.id },
      });
    }

    const updated = await prisma.productFinding.update({
      where: { id: findingId },
      data: {
        ...(body.data.status ? { status: body.data.status } : {}),
        ...(body.data.priority != null ? { priority: body.data.priority } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: request.user!.userId,
        action: "FINDING_UPDATED",
        resource: findingId,
        result: "SUCCESS",
        metadata: JSON.stringify(body.data),
      },
    }).catch(() => null);

    return reply.send({ success: true, data: { finding: updated }, requestId: request.id });
  });

  // POST /companies/:companyId/intelligence/starting-plan — convert approved findings → tasks
  app.post("/:companyId/intelligence/starting-plan", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const m = await guardCompanyAccess(companyId, request.user!.userId, reply, request.id);
    if (!m) return;
    if (!["OWNER", "ADMIN", "MANAGER"].includes(m.role)) {
      return reply.status(403).send({
        success: false,
        error: { code: "INSUFFICIENT_ROLE", message: "Only owners/admins can approve the starting plan", requestId: request.id },
      });
    }

    const body = z.object({
      findingIds: z.array(z.string()).min(1).max(20),
      activate: z.boolean().optional().default(true),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "findingIds required", requestId: request.id },
      });
    }

    const findings = await prisma.productFinding.findMany({
      where: { companyId },
      take: 100,
    });
    const selected = findings.filter((f: any) => body.data.findingIds.includes(f.id));
    if (!selected.length) {
      return reply.status(400).send({
        success: false,
        error: { code: "NO_FINDINGS", message: "No matching findings for this company", requestId: request.id },
      });
    }

    const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
    const roleMatch = (roleHint?: string) => {
      if (!roleHint) return employees[0];
      const hint = roleHint.toUpperCase();
      return employees.find((e: any) =>
        String(e.role || "").toUpperCase().includes(hint) ||
        (hint === "CTO" && /technology|engineer|cto/i.test(e.role || "")) ||
        (hint === "CMO" && /marketing|cmo/i.test(e.role || "")) ||
        (hint === "COO" && /operating|operations|coo/i.test(e.role || ""))
      ) || employees[0];
    };

    const createdTasks: any[] = [];
    for (const finding of selected) {
      // Idempotent: skip if a task already references this finding
      const existingTasks = await prisma.task.findMany({ where: { companyId }, take: 200 });
      const already = existingTasks.find((t: any) => t.sourceRecommendationId === finding.id);
      if (already) {
        createdTasks.push(already);
        continue;
      }

      const owner = roleMatch(finding.suggestedOwnerRole);
      const task = await prisma.task.create({
        data: {
          companyId,
          assignedEmployeeId: owner?.id,
          title: finding.title,
          description: finding.summary,
          naturalPrompt: `Execute recommendation: ${finding.title}. Expected outcome: ${finding.expectedOutcome || finding.summary}`,
          status: body.data.activate ? "PENDING" : "PENDING",
          priority: finding.priority <= 20 ? "HIGH" : finding.priority <= 50 ? "MEDIUM" : "LOW",
          approvalRequired: finding.kind === "PROPOSED_ACTION" && /deploy|production|email|refund/i.test(`${finding.title} ${finding.summary}`),
          evidence: {
            findingId: finding.id,
            evidence: finding.evidence || [],
            confidence: finding.confidence,
            kind: finding.kind,
          },
          dependencies: finding.dependencies || [],
          requiredIntegrations: [],
          expectedOutcome: finding.expectedOutcome || "",
          sourceRecommendationId: finding.id,
        },
      });

      await prisma.productFinding.update({
        where: { id: finding.id },
        data: { status: "CONVERTED" },
      });

      createdTasks.push(task);
    }

    // Mark report approved + complete onboarding
    const report = await prisma.intelligenceReport.findFirst({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });
    if (report) {
      await prisma.intelligenceReport.update({
        where: { id: report.id },
        data: {
          status: "APPROVED",
          approvedAt: new Date(),
          approvedByUserId: request.user!.userId,
        },
      });
    }

    await prisma.company.update({
      where: { id: companyId },
      data: {
        onboardingCompleted: true,
        onboardingStep: "complete",
      },
    });

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "STARTING_PLAN_APPROVED",
        resource: `${createdTasks.length} tasks queued from intelligence report`,
      },
    }).catch(() => null);

    // Best-effort: compile runtime for company clones so tasks can execute
    try {
      const { getRuntimeEngine } = await import("@clone/ai-runtime");
      const engine = getRuntimeEngine();
      for (const emp of employees) {
        if (emp?.id && typeof engine.compileCloneRuntime === "function") {
          await engine.compileCloneRuntime(emp.id, companyId).catch(() => null);
        }
      }
    } catch (err) {
      console.warn("Runtime compile after starting plan skipped:", (err as any)?.message);
    }

    return reply.send({
      success: true,
      data: { tasks: createdTasks, count: createdTasks.length },
      requestId: request.id,
    });
  });
}
