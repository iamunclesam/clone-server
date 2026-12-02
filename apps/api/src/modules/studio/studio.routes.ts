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
import {
  generateCompanySOP,
  generateWeeklyContentStrategy,
  kickoffPostOnboardingAutonomy,
  publishContentItemNow,
  runMarketResearch,
  trackAnalyticsAndStudyAlgorithm,
} from "./content-engine.service";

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

  // POST /companies/:companyId/studio/kickoff — Full post-onboarding autonomous bootstrap
  app.post("/:companyId/studio/kickoff", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    try {
      const kickoff = await kickoffPostOnboardingAutonomy(companyId);
      const cycle = await runAutonomousCycle(companyId, { maxActions: 2, trigger: "AUTOPILOT" }).catch(() => null);
      return reply.send({ success: true, data: { kickoff, cycle }, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "KICKOFF_FAILED", message: err?.message || "Kickoff failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/research/run — Live Reddit / HN / X Market & Competitor Research
  app.post("/:companyId/studio/research/run", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const { employeeId, focusTopic } = (request.body || {}) as { employeeId?: string; focusTopic?: string };
    try {
      const result = await runMarketResearch(companyId, { employeeId, focusTopic });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "RESEARCH_FAILED", message: err?.message || "Market research failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/content/weekly-strategy — Generate 7-day strategy & scheduled posts/scripts
  app.post("/:companyId/studio/content/weekly-strategy", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const { employeeId, platforms, focusGoal } = (request.body || {}) as {
      employeeId?: string;
      platforms?: string[];
      focusGoal?: string;
    };
    try {
      const result = await generateWeeklyContentStrategy(companyId, { employeeId, platforms, focusGoal });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "CONTENT_STRATEGY_FAILED", message: err?.message || "Could not generate weekly strategy", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/content — Create a content item (e.g. from a Market Research insight)
  app.post("/:companyId/studio/content", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = (request.body || {}) as Record<string, any>;
    const created = await prisma.contentItem.create({
      data: {
        companyId,
        employeeId: body.employeeId || undefined,
        employeeName: body.employeeName || "CMO",
        platform: ["x", "linkedin", "instagram", "youtube", "tiktok"].includes(body.platform) ? body.platform : "x",
        format: body.format || "post",
        status: ["IDEA", "SCRIPTED", "SCHEDULED"].includes(body.status) ? body.status : "SCRIPTED",
        title: String(body.title || "New Content Draft").slice(0, 140),
        hook: String(body.hook || "").slice(0, 260),
        body: String(body.body || body.hook || "").slice(0, 4000),
        cta: String(body.cta || "").slice(0, 240),
        pillar: String(body.pillar || "Market Insight"),
        dayOfWeek: String(body.dayOfWeek || "Next"),
        scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    return reply.send({ success: true, data: { item: created }, requestId: request.id });
  });

  // PATCH /companies/:companyId/studio/content/:contentId — Edit copy, status, or schedule time
  app.patch("/:companyId/studio/content/:contentId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, contentId } = request.params as { companyId: string; contentId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const existing = await prisma.contentItem.findUnique({ where: { id: contentId } });
    if (!existing || String(existing.companyId) !== String(companyId)) {
      return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Content item not found", requestId: request.id } });
    }
    const b = (request.body || {}) as Record<string, any>;
    const patch: Record<string, any> = {};
    if (typeof b.title === "string") patch.title = b.title.slice(0, 140);
    if (typeof b.hook === "string") patch.hook = b.hook.slice(0, 260);
    if (typeof b.body === "string") patch.body = b.body.slice(0, 4000);
    if (typeof b.cta === "string") patch.cta = b.cta.slice(0, 240);
    if (["IDEA", "SCRIPTED", "SCHEDULED", "PUBLISHED"].includes(b.status)) patch.status = b.status;
    if (b.scheduledFor) patch.scheduledFor = new Date(b.scheduledFor);

    const updated = await prisma.contentItem.update({ where: { id: contentId }, data: patch });
    return reply.send({ success: true, data: { item: updated }, requestId: request.id });
  });

  // DELETE /companies/:companyId/studio/content/:contentId
  app.delete("/:companyId/studio/content/:contentId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, contentId } = request.params as { companyId: string; contentId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    await prisma.contentItem.delete({ where: { id: contentId } });
    return reply.send({ success: true, data: { deleted: true }, requestId: request.id });
  });

  // POST /companies/:companyId/studio/content/:contentId/publish — Publish scheduled post live now
  app.post("/:companyId/studio/content/:contentId/publish", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, contentId } = request.params as { companyId: string; contentId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    try {
      const item = await publishContentItemNow(companyId, contentId);
      return reply.send({ success: true, data: { item }, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "PUBLISH_FAILED", message: err?.message || "Could not publish post", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/analytics/study — Sync live social metrics & study algorithm
  app.post("/:companyId/studio/analytics/study", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const { employeeId } = (request.body || {}) as { employeeId?: string };
    try {
      const result = await trackAnalyticsAndStudyAlgorithm(companyId, { employeeId });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "ANALYTICS_STUDY_FAILED", message: err?.message || "Algorithm study failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/studio/sops/generate — Create a new Company SOP owned by a clone
  app.post("/:companyId/studio/sops/generate", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const { employeeId, title, category, triggerSchedule } = (request.body || {}) as {
      employeeId?: string;
      title?: string;
      category?: string;
      triggerSchedule?: string;
    };
    try {
      const sop = await generateCompanySOP(companyId, { employeeId, title, category, triggerSchedule });
      return reply.send({ success: true, data: { sop }, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "SOP_FAILED", message: err?.message || "Could not generate SOP", requestId: request.id },
      });
    }
  });
}
