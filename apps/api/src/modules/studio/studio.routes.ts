import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import {
  executeStudioAction,
  getStudioOverview,
  planNextProductActions,
  runAutonomousCycle,
} from "./studio.service";

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

export async function studioRoutes(app: FastifyInstance) {
  // GET /companies/:companyId/studio/overview — Dynamic role-adaptive Studio state
  app.get("/:companyId/studio/overview", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const { employeeId } = (request.query || {}) as { employeeId?: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    try {
      const overview = await getStudioOverview(companyId, employeeId);
      return reply.send({ success: true, data: overview, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "STUDIO_LOAD_FAILED", message: err?.message || "Could not load studio", requestId: request.id },
      });
    }
  });

  // PATCH /companies/:companyId/studio/autonomy — Set OFF / COPILOT / AUTOPILOT & cadence
  app.patch("/:companyId/studio/autonomy", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        autonomyMode: z.enum(["OFF", "COPILOT", "AUTOPILOT"]).optional(),
        autonomyIntervalMinutes: z.number().min(5).max(1440).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid autonomy configuration", requestId: request.id },
      });
    }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...(parsed.data.autonomyMode ? { autonomyMode: parsed.data.autonomyMode } : {}),
        ...(parsed.data.autonomyIntervalMinutes ? { autonomyIntervalMinutes: parsed.data.autonomyIntervalMinutes } : {}),
      },
    });

    return reply.send({
      success: true,
      data: {
        autonomyMode: updated?.autonomyMode || "COPILOT",
        autonomyIntervalMinutes: updated?.autonomyIntervalMinutes || 30,
        lastAutonomyRunAt: updated?.lastAutonomyRunAt || null,
      },
      requestId: request.id,
    });
  });

  // POST /companies/:companyId/studio/plan — Ask Lloura's Product Brain what your product needs next
  app.post("/:companyId/studio/plan", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const { employeeId } = (request.body || {}) as { employeeId?: string };
    try {
      const actions = await planNextProductActions(companyId, employeeId);
      return reply.send({ success: true, data: { actions }, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "PLAN_FAILED", message: err?.message || "Could not plan next actions", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/cycle — Run an immediate autonomous execution cycle
  app.post("/:companyId/studio/cycle", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        maxActions: z.number().min(1).max(4).optional(),
        employeeId: z.string().optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid autonomous cycle payload", requestId: request.id },
      });
    }

    try {
      const result = await runAutonomousCycle(companyId, {
        maxActions: parsed.data.maxActions || 2,
        employeeId: parsed.data.employeeId,
        trigger: "MANUAL_CYCLE",
      });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "CYCLE_FAILED", message: err?.message || "Autonomous cycle failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/execute — Execute any playbook or custom directive for any clone
  app.post("/:companyId/studio/execute", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        employeeId: z.string().min(1),
        actionType: z.string().min(1).max(80),
        title: z.string().max(160).optional(),
        whyNow: z.string().max(400).optional(),
        params: z.record(z.any()).optional(),
        trigger: z.enum(["AUTOPILOT", "MANUAL_CYCLE", "PLAYBOOK", "CUSTOM_DIRECTIVE"]).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "employeeId and actionType are required", requestId: request.id },
      });
    }

    try {
      const execution = await executeStudioAction(companyId, parsed.data);
      return reply.send({ success: true, data: { execution }, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "EXECUTE_FAILED", message: err?.message || "Execution failed", requestId: request.id },
      });
    }
  });
}
