import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import {
  cancelDiscoveryRun,
  getDiscoveryStatus,
  runDiscoveryJob,
  searchCompanyKnowledge,
} from "./discovery.service";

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

    const body = z
      .object({
        sources: z.array(z.string()).optional(),
        idempotencyKey: z.string().max(120).optional(),
        awaitCompletion: z.boolean().optional(),
        force: z.boolean().optional(),
      })
      .safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid discovery request", requestId: request.id },
      });
    }

    try {
      const force = Boolean(body.data.force);
      const idempotencyKey = force
        ? body.data.idempotencyKey || `rerun-${companyId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        : body.data.idempotencyKey || `discover-${companyId}-${request.user!.userId}`;

      const result = await runDiscoveryJob({
        companyId,
        userId: request.user!.userId,
        sources: body.data.sources,
        idempotencyKey,
        awaitCompletion: body.data.awaitCompletion,
        force,
      });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "DISCOVERY_FAILED", message: err?.message || "Could not start discovery", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/discovery/runs/:runId/cancel — cancel an active discovery run
  app.post("/:companyId/discovery/runs/:runId/cancel", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, runId } = request.params as { companyId: string; runId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    try {
      const run = await cancelDiscoveryRun(companyId, runId, request.user!.userId);
      return reply.send({ success: true, data: { run }, requestId: request.id });
    } catch (err: any) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: err?.message || "Discovery run not found", requestId: request.id },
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

  // GET /companies/:companyId/knowledge/search — company-isolated & role-scoped knowledge retrieval
  app.get("/:companyId/knowledge/search", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const queryParams = (request.query || {}) as {
      q?: string;
      employeeId?: string;
      role?: string;
      limit?: string;
    };

    const results = await searchCompanyKnowledge({
      companyId,
      query: String(queryParams.q || ""),
      employeeId: queryParams.employeeId,
      role: queryParams.role,
      limit: Math.min(50, Math.max(1, Number(queryParams.limit) || 10)),
    });

    return reply.send({ success: true, data: results, requestId: request.id });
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
    const documents = await prisma.sourceDocument.findMany({ where: { companyId }, take: 30, orderBy: { createdAt: "desc" } });

    return reply.send({
      success: true,
      data: {
        report,
        findings,
        facts,
        sources: documents.map((d: any) => ({
          id: d.id,
          provider: d.provider,
          title: d.title,
          url: d.url,
          path: d.path,
          sourceVersion: d.sourceVersion,
          retrievedAt: d.retrievedAt || d.createdAt,
        })),
      },
      requestId: request.id,
    });
  });

  // PATCH /companies/:companyId/intelligence/findings/:findingId — approve / reject / reprioritize / customize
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

    const body = z
      .object({
        status: z.enum(["OPEN", "APPROVED", "REJECTED", "REPRIORITIZED", "CONVERTED"]).optional(),
        priority: z.number().min(1).max(100).optional(),
        title: z.string().min(1).max(200).optional(),
        summary: z.string().min(1).max(2000).optional(),
        suggestedOwnerRole: z.string().max(100).optional(),
        expectedOutcome: z.string().max(500).optional(),
        dependencies: z.array(z.string()).optional(),
        requiredIntegrations: z.array(z.string()).optional(),
        approvalRequired: z.boolean().optional(),
      })
      .safeParse(request.body || {});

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
        ...(body.data.title ? { title: body.data.title } : {}),
        ...(body.data.summary ? { summary: body.data.summary } : {}),
        ...(body.data.suggestedOwnerRole ? { suggestedOwnerRole: body.data.suggestedOwnerRole } : {}),
        ...(body.data.expectedOutcome !== undefined ? { expectedOutcome: body.data.expectedOutcome } : {}),
        ...(body.data.dependencies ? { dependencies: body.data.dependencies } : {}),
        ...(body.data.requiredIntegrations ? { requiredIntegrations: body.data.requiredIntegrations } : {}),
        ...(body.data.approvalRequired !== undefined ? { approvalRequired: body.data.approvalRequired } : {}),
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

  // POST /companies/:companyId/intelligence/starting-plan — convert approved findings → tasks & queue in RuntimeEngine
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

    const body = z
      .object({
        findingIds: z.array(z.string()).max(30).optional(),
        customTasks: z
          .array(
            z.object({
              title: z.string().min(1).max(200),
              description: z.string().max(2000).optional(),
              expectedOutcome: z.string().max(500).optional(),
              suggestedOwnerRole: z.string().max(100).optional(),
              assignedEmployeeId: z.string().optional(),
              ownerType: z.enum(["CLONE", "HUMAN"]).optional(),
              humanOwnerName: z.string().max(120).optional(),
              dependencies: z.array(z.string()).optional(),
              requiredIntegrations: z.array(z.string()).optional(),
              requiredPermissions: z.array(z.string()).optional(),
              approvalRequired: z.boolean().optional(),
              priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
            })
          )
          .max(20)
          .optional(),
        activate: z.boolean().optional().default(true),
      })
      .safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid starting plan payload", requestId: request.id },
      });
    }

    const allFindings = await prisma.productFinding.findMany({
      where: { companyId },
      take: 100,
      orderBy: { priority: "asc" },
    });

    let selected: any[] = [];
    if (body.data.findingIds && body.data.findingIds.length > 0) {
      selected = allFindings.filter((f: any) => body.data.findingIds!.includes(f.id));
    } else {
      selected = allFindings.filter((f: any) => f.status === "APPROVED" || f.status === "REPRIORITIZED");
      if (selected.length === 0) {
        selected = allFindings.filter((f: any) => f.status !== "REJECTED").slice(0, 5);
      }
    }

    const customTasks = body.data.customTasks || [];
    if (selected.length === 0 && customTasks.length === 0) {
      return reply.status(400).send({
        success: false,
        error: { code: "NO_FINDINGS", message: "Select at least one recommendation or custom task for the starting plan", requestId: request.id },
      });
    }

    const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
    const roleMatch = (roleHint?: string, explicitId?: string) => {
      if (explicitId) {
        const found = employees.find((e: any) => e.id === explicitId);
        if (found) return found;
      }
      if (!roleHint) return employees[0] || null;
      const hint = roleHint.toUpperCase();
      return (
        employees.find(
          (e: any) =>
            String(e.role || "").toUpperCase().includes(hint) ||
            (hint === "CTO" && /technology|engineer|cto|dev/i.test(e.role || "")) ||
            (hint === "CMO" && /marketing|cmo|growth/i.test(e.role || "")) ||
            (hint === "COO" && /operating|operations|coo|ops/i.test(e.role || "")) ||
            (hint === "CFO" && /finance|cfo/i.test(e.role || ""))
        ) ||
        employees[0] ||
        null
      );
    };

    const existingTasks = await prisma.task.findMany({ where: { companyId }, take: 200 });
    const createdTasks: any[] = [];
    const queuedExecutions: any[] = [];
    const createdApprovals: any[] = [];

    // 1. Convert selected findings into tasks
    for (const finding of selected) {
      const already = existingTasks.find((t: any) => t.sourceRecommendationId === finding.id);
      if (already) {
        createdTasks.push(already);
        continue;
      }

      const owner = roleMatch(finding.suggestedOwnerRole);
      const isConsequential =
        Boolean(finding.approvalRequired) ||
        (finding.kind === "PROPOSED_ACTION" && /deploy|production|email|refund|payment|delete|publish/i.test(`${finding.title} ${finding.summary}`));

      const requiredPerms = Array.isArray(finding.requiredPermissions) && finding.requiredPermissions.length > 0
        ? finding.requiredPermissions
        : isConsequential
        ? ["WRITE", "APPROVAL_REQUIRED"]
        : ["READ"];

      const taskStatus = isConsequential ? "WAITING_FOR_APPROVAL" : body.data.activate ? "PENDING" : "PLANNED";
      const now = new Date();

      const task = await prisma.task.create({
        data: {
          companyId,
          assignedEmployeeId: owner?.id || undefined,
          ownerType: owner ? "CLONE" : "HUMAN",
          humanOwnerName: owner ? undefined : request.user!.email || "Founder",
          title: finding.title,
          description: finding.summary,
          naturalPrompt: `Execute recommendation: ${finding.title}. Expected outcome: ${finding.expectedOutcome || finding.summary}`,
          status: taskStatus,
          priority: finding.priority <= 20 ? "HIGH" : finding.priority <= 50 ? "MEDIUM" : "LOW",
          approvalRequired: isConsequential,
          evidence: {
            findingId: finding.id,
            evidence: finding.evidence || [],
            confidence: finding.confidence,
            kind: finding.kind,
            lastVerifiedAt: finding.lastVerifiedAt || now,
          },
          dependencies: finding.dependencies || [],
          requiredIntegrations: finding.requiredIntegrations || [],
          requiredPermissions: requiredPerms,
          expectedOutcome: finding.expectedOutcome || "Verified completion with integration or knowledge evidence",
          sourceRecommendationId: finding.id,
          executionLog: [
            {
              stepIndex: 0,
              state: isConsequential ? "WAITING_FOR_APPROVAL" : "QUEUED",
              timestamp: now,
              details: isConsequential
                ? "Task requires explicit founder approval before execution."
                : `Queued in Runtime Engine for ${owner?.name || "Founder"} (${owner?.role || "Human"}).`,
            },
          ],
        },
      });

      await prisma.productFinding.update({
        where: { id: finding.id },
        data: { status: "CONVERTED" },
      });

      if (isConsequential && owner?.id) {
        const approval = await prisma.approvalRequest.create({
          data: {
            companyId,
            employeeId: owner.id,
            taskId: task.id,
            actionName: `Execute task: ${task.title}`,
            toolName: finding.requiredIntegrations?.[0] ? `${finding.requiredIntegrations[0]}.execute` : "runtime.task_execution",
            proposedParams: JSON.stringify({
              taskId: task.id,
              title: task.title,
              expectedOutcome: task.expectedOutcome,
              requiredPermissions: requiredPerms,
            }),
            riskLevel: "HIGH",
            riskReason: "Starting plan task involves write/execute or external side effects requiring human approval.",
            status: "PENDING",
          },
        });
        createdApprovals.push(approval);
      } else if (body.data.activate && owner?.id) {
        const exec = await prisma.runtimeExecution.create({
          data: {
            companyId,
            cloneId: owner.id,
            triggerSource: "starting_plan",
            status: "QUEUED",
            goal: task.title,
            context: {
              taskId: task.id,
              expectedOutcome: task.expectedOutcome,
              evidence: task.evidence,
              requiredIntegrations: task.requiredIntegrations,
              requiredPermissions: task.requiredPermissions,
            },
            steps: [
              {
                index: 0,
                state: "QUEUED",
                action: "starting_plan.queued",
                timestamp: now,
              },
            ],
            startedAt: now,
          },
        });
        await prisma.task.update({
          where: { id: task.id },
          data: { runtimeExecutionId: exec.id },
        });
        task.runtimeExecutionId = exec.id;
        queuedExecutions.push(exec);
      }

      createdTasks.push(task);
    }

    // 2. Convert any custom tasks supplied by founder
    for (const ct of customTasks) {
      const already = existingTasks.find((t: any) => t.title === ct.title && !t.sourceRecommendationId);
      if (already) {
        createdTasks.push(already);
        continue;
      }

      const isHuman = ct.ownerType === "HUMAN";
      const owner = isHuman ? null : roleMatch(ct.suggestedOwnerRole, ct.assignedEmployeeId);
      const isConsequential = Boolean(ct.approvalRequired);
      const now = new Date();

      const task = await prisma.task.create({
        data: {
          companyId,
          assignedEmployeeId: owner?.id || undefined,
          ownerType: isHuman || !owner ? "HUMAN" : "CLONE",
          humanOwnerName: isHuman || !owner ? ct.humanOwnerName || request.user!.email || "Founder" : undefined,
          title: ct.title,
          description: ct.description || ct.title,
          naturalPrompt: `Execute starting plan task: ${ct.title}. Expected outcome: ${ct.expectedOutcome || ct.description || ct.title}`,
          status: isConsequential ? "WAITING_FOR_APPROVAL" : body.data.activate ? "IN_PROGRESS" : "PLANNED",
          priority: ct.priority || "MEDIUM",
          approvalRequired: isConsequential,
          evidence: {
            source: "founder_starting_plan",
            createdAt: now,
          },
          dependencies: ct.dependencies || [],
          requiredIntegrations: ct.requiredIntegrations || [],
          requiredPermissions: ct.requiredPermissions || (isConsequential ? ["WRITE", "APPROVAL_REQUIRED"] : ["READ"]),
          expectedOutcome: ct.expectedOutcome || "Verified task completion",
          executionLog: [
            {
              stepIndex: 0,
              state: isConsequential ? "WAITING_FOR_APPROVAL" : "QUEUED",
              timestamp: now,
              details: `Created in starting plan for ${owner?.name || ct.humanOwnerName || "Founder"}.`,
            },
          ],
        },
      });

      if (body.data.activate && !isConsequential && owner?.id) {
        const exec = await prisma.runtimeExecution.create({
          data: {
            companyId,
            cloneId: owner.id,
            triggerSource: "starting_plan",
            status: "QUEUED",
            goal: task.title,
            context: { taskId: task.id, expectedOutcome: task.expectedOutcome },
            steps: [{ index: 0, state: "QUEUED", action: "starting_plan.queued", timestamp: now }],
            startedAt: now,
          },
        });
        await prisma.task.update({
          where: { id: task.id },
          data: { runtimeExecutionId: exec.id },
        });
        task.runtimeExecutionId = exec.id;
        queuedExecutions.push(exec);
      } else if (isConsequential && owner?.id) {
        const approval = await prisma.approvalRequest.create({
          data: {
            companyId,
            employeeId: owner.id,
            taskId: task.id,
            actionName: task.title,
            toolName: `${(ct.requiredIntegrations || ["runtime"])[0]}.execute_action`,
            proposedParams: JSON.stringify({
              taskId: task.id,
              expectedOutcome: task.expectedOutcome,
              dependencies: task.dependencies,
            }),
            riskLevel: "HIGH",
            riskReason: "Consequential action in starting plan requires explicit founder approval.",
            status: "PENDING",
          },
        });
        createdApprovals.push(approval);
      }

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

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: request.user!.userId,
        action: "STARTING_PLAN_APPROVED",
        resource: `tasks:${createdTasks.length}`,
        result: "SUCCESS",
        metadata: JSON.stringify({
          taskIds: createdTasks.map((t) => t.id),
          queuedExecutionCount: queuedExecutions.length,
          pendingApprovalCount: createdApprovals.length,
        }),
      },
    }).catch(() => null);

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "STARTING_PLAN_APPROVED",
        resource: `${createdTasks.length} tasks queued from starting plan`,
        status: "COMPLETED",
        details: `Approved ${createdTasks.length} starting tasks (${queuedExecutions.length} queued in Runtime Engine, ${createdApprovals.length} awaiting human approval).`,
      },
    }).catch(() => null);

    // Compile runtime state for company clones so tasks can execute through RuntimeEngine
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
      data: {
        tasks: createdTasks,
        count: createdTasks.length,
        queuedExecutions,
        pendingApprovals: createdApprovals,
      },
      requestId: request.id,
    });
  });
}
