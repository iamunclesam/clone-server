import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { AIEmployeeOrchestrator } from "@clone/ai-runtime";
import { z } from "zod";

const createTaskSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(5000),
  naturalPrompt: z.string().max(2000).optional(),
  assignedEmployeeId: z.string().optional(),
  teamId: z.string().optional(),
  projectId: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.string().datetime().optional(),
  approvalRequired: z.boolean().optional(),
  maxExecutionTimeMs: z.number().min(5000).max(3600000).optional(),
});

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) { reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } }); return null; }
  return m;
}

export async function tasksRoutes(app: FastifyInstance) {
  const orchestrator = new AIEmployeeOrchestrator();

  /**
   * Runs a task through the assigned Clone and persists status, log and result.
   * Falls back to title + description when no explicit naturalPrompt was given.
   */
  async function runTask(task: any, companyId: string, employeeIdOverride?: string) {
    const employeeId = employeeIdOverride || task.assignedEmployeeId || task.assignedEmployee?.id;
    if (!employeeId) throw new Error("Task has no assigned Clone");

    const employee = await prisma.aIEmployee.findUnique({ where: { id: String(employeeId) }, include: { permissions: true } });
    if (!employee || String(employee.companyId) !== String(companyId)) throw new Error("Assigned Clone not found");
    if (employee.status === "PAUSED") throw new Error(`${employee.name} is paused. Resume the Clone to execute tasks.`);

    // Enforce founder approval gate before executing consequential work
    if (task.approvalRequired && task.status === "WAITING_FOR_APPROVAL") {
      const approvals = await prisma.approvalRequest.findMany({ where: { companyId, taskId: task.id } });
      const hasApproved = approvals.some((a: any) => a.status === "APPROVED");
      if (!hasApproved) {
        throw new Error("Task requires explicit founder approval before execution.");
      }
    }

    const prompt = (task.naturalPrompt && task.naturalPrompt.trim()) || `${task.title}\n\n${task.description || ""}`.trim();

    await prisma.task.update({
      where: { id: task.id },
      data: {
        status: "IN_PROGRESS",
        assignedEmployeeId: String(employeeId),
        startedAt: new Date(),
        completedAt: null,
        error: null,
        runCount: (task.runCount || 0) + 1,
      },
    });
    try { await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "WORKING" } }); } catch { /* ignore */ }

    try {
      const ctx = await orchestrator.executeTask({
        companyId,
        employee: {
          id: employee.id,
          name: employee.name,
          role: employee.role,
          personality: employee.personality || "",
          systemInstructions: employee.systemInstructions || "",
          llmProvider: employee.llmProvider,
          llmModel: employee.llmModel,
          permissions: (employee.permissions || []).map((p: any) => ({ toolName: p.toolName, requiresApproval: p.requiresApproval, writeAccess: p.writeAccess })),
        },
        taskId: task.id,
        naturalPrompt: prompt,
      });

      const status = ctx.currentState === "COMPLETED" ? "COMPLETED" : ctx.currentState === "WAITING_FOR_APPROVAL" ? "WAITING_FOR_APPROVAL" : ctx.currentState === "FAILED" ? "FAILED" : "IN_PROGRESS";
      const lastStep = ctx.steps[ctx.steps.length - 1];
      const now = new Date();

      // Raise an approval request if the Clone escalated a sensitive action
      const approvalStep = ctx.steps.find((s: any) => s.state === "WAITING_FOR_APPROVAL" && s.toolCall);
      if (approvalStep?.toolCall) {
        try {
          await prisma.approvalRequest.create({
            data: {
              companyId,
              employeeId: employee.id,
              taskId: task.id,
              actionName: `Execute ${approvalStep.toolCall.toolName}`,
              toolName: approvalStep.toolCall.toolName,
              proposedParams: JSON.stringify(approvalStep.toolCall.args || {}),
              riskLevel: "HIGH",
              riskReason: approvalStep.details,
            },
          });
        } catch (e) { console.warn("Approval create failed:", e); }
      }

      const updated = await prisma.task.update({
        where: { id: task.id },
        data: {
          status,
          executionLog: ctx.steps,
          tokenUsage: ctx.tokenUsage,
          result: lastStep?.details,
          completedAt: status === "COMPLETED" ? now : null,
          verifiedAt: status === "COMPLETED" ? now : null,
          verificationEvidence:
            status === "COMPLETED"
              ? {
                  verifiedBy: "RuntimeEngine",
                  stepCount: ctx.steps.length,
                  finalState: ctx.currentState,
                  summary: lastStep?.details || "Execution verified",
                  timestamp: now.toISOString(),
                }
              : undefined,
        },
      });

      if (status === "COMPLETED" && lastStep?.details) {
        await prisma.companyFact.upsert({
          where: { companyId_key: { companyId, key: `verified_task_${task.id}` } },
          create: {
            companyId,
            key: `verified_task_${task.id}`,
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(lastStep.details).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            knowledgeDomain: "operations",
            sourceVersion: `task:${task.id}`,
            evidence: [{ sourceDocumentId: task.id, url: "", path: `tasks/${task.id}`, retrievedAt: now, excerpt: String(lastStep.details).slice(0, 240), sourceVersion: `run:${(task.runCount || 0) + 1}` }],
            lastVerifiedAt: now,
          },
          update: {
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(lastStep.details).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            lastVerifiedAt: now,
          },
        }).catch(() => null);
      }

      try {
        await prisma.activityLog.create({
          data: {
            companyId,
            employeeId: employee.id,
            actorName: employee.name,
            action: `TASK_${status}`,
            resource: task.title,
            status,
            evidence: status === "COMPLETED" ? `task:${task.id}:verified` : null,
            details: lastStep?.details,
          },
        });
      } catch { /* ignore */ }

      return updated;
    } catch (err: any) {
      await prisma.task.update({ where: { id: task.id }, data: { status: "FAILED", error: err?.message || "Execution failed" } });
      throw err;
    } finally {
      try { await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "ACTIVE" } }); } catch { /* ignore */ }
    }
  }

  // GET /companies/:companyId/tasks
  app.get("/:companyId/tasks", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    try {
      const { status, priority, employeeId } = request.query as Record<string, string>;
      const tasks = await prisma.task.findMany({
        where: {
          companyId,
          ...(status ? { status: status as any } : {}),
          ...(priority ? { priority: priority as any } : {}),
          ...(employeeId ? { assignedEmployeeId: employeeId } : {}),
        },
        include: {
          assignedEmployee: { select: { id: true, name: true, role: true, avatarUrl: true } },
          project: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return reply.send({ success: true, data: { tasks: tasks || [] }, requestId: request.id });
    } catch (err: any) {
      console.error("Fetch tasks error:", err);
      // Fallback try without project populate if project schema is not linked
      try {
        const { status, priority, employeeId } = request.query as Record<string, string>;
        const tasks = await prisma.task.findMany({
          where: {
            companyId,
            ...(status ? { status: status as any } : {}),
            ...(priority ? { priority: priority as any } : {}),
            ...(employeeId ? { assignedEmployeeId: employeeId } : {}),
          },
          include: {
            assignedEmployee: { select: { id: true, name: true, role: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        return reply.send({ success: true, data: { tasks: tasks || [] }, requestId: request.id });
      } catch (fallbackErr: any) {
        return reply.status(500).send({ success: false, error: { code: "SERVER_ERROR", message: fallbackErr?.message || "Failed to fetch tasks", requestId: request.id } });
      }
    }
  });

  // POST /companies/:companyId/tasks
  app.post("/:companyId/tasks", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const m = await guardCompanyAccess(companyId, request.user!.userId, reply, request.id);
    if (!m) return;

    try {
      const body = createTaskSchema.safeParse(request.body);
      if (!body.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid task fields", requestId: request.id } });

      const task = await prisma.task.create({ data: { companyId, ...body.data, dueDate: body.data.dueDate ? new Date(body.data.dueDate) : undefined } });

      // Auto-execute as soon as a Clone is assigned
      if (task.assignedEmployeeId) {
        runTask(task, companyId).catch((e) => console.warn("Task auto-execute failed:", e?.message));
      }

      try {
        await prisma.activityLog.create({ data: { companyId, actorName: request.user!.email, action: "TASK_CREATED", resource: task.title } });
      } catch { /* ignore activity log fail */ }

      return reply.status(201).send({ success: true, data: { task }, requestId: request.id });
    } catch (err: any) {
      console.error("Create task error:", err);
      return reply.status(500).send({ success: false, error: { code: "SERVER_ERROR", message: err?.message || "Failed to create task", requestId: request.id } });
    }
  });

  // GET /companies/:companyId/tasks/:taskId
  app.get("/:companyId/tasks/:taskId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, taskId } = request.params as { companyId: string; taskId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    try {
      const task = await prisma.task.findFirst({
        where: { id: taskId, companyId },
        include: { assignedEmployee: true },
      });
      if (!task) return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Task not found", requestId: request.id } });
      return reply.send({ success: true, data: { task }, requestId: request.id });
    } catch (err: any) {
      console.error("Fetch task details error:", err);
      return reply.status(500).send({ success: false, error: { code: "SERVER_ERROR", message: err?.message || "Failed to fetch task details", requestId: request.id } });
    }
  });

  // POST /companies/:companyId/tasks/:taskId/cancel
  app.post("/:companyId/tasks/:taskId/cancel", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, taskId } = request.params as { companyId: string; taskId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    try {
      await prisma.task.updateMany({ where: { id: taskId, companyId }, data: { status: "CANCELLED" } });
      return reply.send({ success: true, data: { status: "CANCELLED" }, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: { code: "SERVER_ERROR", message: err?.message || "Failed to cancel task", requestId: request.id } });
    }
  });

  // POST /companies/:companyId/tasks/:taskId/execute
  // Run (or re-run) a task with its assigned Clone, optionally reassigning first.
  app.post("/:companyId/tasks/:taskId/execute", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, taskId } = request.params as { companyId: string; taskId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    const body = z.object({ employeeId: z.string().optional() }).safeParse(request.body || {});
    const employeeId = body.success ? body.data.employeeId : undefined;

    try {
      const task = await prisma.task.findFirst({ where: { id: taskId, companyId } });
      if (!task) return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Task not found", requestId: request.id } });
      if (task.status === "IN_PROGRESS") return reply.status(409).send({ success: false, error: { code: "ALREADY_RUNNING", message: "Task is already being executed", requestId: request.id } });
      if (!employeeId && !task.assignedEmployeeId) return reply.status(400).send({ success: false, error: { code: "NO_ASSIGNEE", message: "Assign a Clone before executing this task", requestId: request.id } });

      const updated = await runTask(task, companyId, employeeId);
      const full = await prisma.task.findFirst({ where: { id: taskId, companyId }, include: { assignedEmployee: true } });
      return reply.send({ success: true, data: { task: full || updated }, requestId: request.id });
    } catch (err: any) {
      console.error("Execute task error:", err);
      return reply.status(400).send({ success: false, error: { code: "EXECUTION_ERROR", message: err?.message || "Failed to execute task", requestId: request.id } });
    }
  });
}
