import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { executeTaskRun } from "./tasks.service";
import { z } from "zod";

export { executeTaskRun };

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
  const runTask = executeTaskRun;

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
