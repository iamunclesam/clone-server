import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import {
  addAndEnrichProspect,
  analyzeWebsiteAndICP,
  discoverAndEnrichProspects,
  executeCampaignAction,
  generatePersonalizedOutreach,
  getMarketingWorkspaceOverview,
  runCmoAutopilot,
} from "./marketing.service";

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

export async function marketingRoutes(app: FastifyInstance) {
  // GET /companies/:companyId/marketing/campaigns — full CMO Growth Studio overview
  app.get("/:companyId/marketing/campaigns", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const overview = await getMarketingWorkspaceOverview(companyId);
    return reply.send({ success: true, data: overview, requestId: request.id });
  });

  // GET /companies/:companyId/marketing/campaigns/:campaignId — single campaign + prospects
  app.get("/:companyId/marketing/campaigns/:campaignId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const campaign = await prisma.marketingCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign || String(campaign.companyId) !== String(companyId)) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Campaign not found", requestId: request.id },
      });
    }
    const prospects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId }, take: 150 });
    return reply.send({ success: true, data: { campaign, prospects }, requestId: request.id });
  });

  // POST /companies/:companyId/marketing/analyze — Step 1: Analyze website domain & extract ICP
  app.post("/:companyId/marketing/analyze", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        websiteUrl: z.string().max(400).optional(),
        extraContext: z.string().max(2000).optional(),
        campaignId: z.string().optional(),
        campaignName: z.string().max(120).optional(),
        bookingUrl: z.string().max(400).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid analyze payload", requestId: request.id },
      });
    }

    try {
      const result = await analyzeWebsiteAndICP(companyId, parsed.data);
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "ANALYZE_FAILED", message: err?.message || "Website analysis failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/marketing/autopilot — Full Explee one-click GTM run
  app.post("/:companyId/marketing/autopilot", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        websiteUrl: z.string().max(400).optional(),
        icpQuery: z.string().max(500).optional(),
        bookingUrl: z.string().max(400).optional(),
        maxLeads: z.number().min(3).max(20).optional(),
        autoDraftGmail: z.boolean().optional(),
        autoSyncHubspot: z.boolean().optional(),
        seedUrls: z.array(z.string()).max(10).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid autopilot payload", requestId: request.id },
      });
    }

    try {
      const result = await runCmoAutopilot(companyId, parsed.data);
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "AUTOPILOT_FAILED", message: err?.message || "Autopilot failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/marketing/campaigns/:campaignId/prospects/discover — Step 2: Plain-English Prospect Search
  app.post("/:companyId/marketing/campaigns/:campaignId/prospects/discover", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        icpQuery: z.string().min(3).max(500),
        maxLeads: z.number().min(3).max(20).optional(),
        seedUrls: z.array(z.string()).max(10).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Provide a plain-English ICP search query (min 3 characters).", requestId: request.id },
      });
    }

    try {
      const result = await discoverAndEnrichProspects(companyId, { campaignId, ...parsed.data });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        error: { code: "PROSPECTING_FAILED", message: err?.message || "Prospect discovery failed", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/marketing/campaigns/:campaignId/prospects — Add & enrich a manual lead
  app.post("/:companyId/marketing/campaigns/:campaignId/prospects", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        websiteUrl: z.string().max(400).optional(),
        email: z.string().max(200).optional(),
        companyName: z.string().max(120).optional(),
        contactName: z.string().max(120).optional(),
        contactRole: z.string().max(120).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid prospect payload", requestId: request.id },
      });
    }

    try {
      const prospect = await addAndEnrichProspect(companyId, campaignId, parsed.data);
      return reply.send({ success: true, data: { prospect }, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "ADD_PROSPECT_FAILED", message: err?.message || "Could not add prospect", requestId: request.id },
      });
    }
  });

  // PATCH /companies/:companyId/marketing/campaigns/:campaignId/prospects/:prospectId — edit lead or sequence
  app.patch("/:companyId/marketing/campaigns/:campaignId/prospects/:prospectId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, prospectId } = request.params as { companyId: string; campaignId: string; prospectId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const existing = await prisma.marketingProspect.findUnique({ where: { id: prospectId } });
    if (!existing || String(existing.companyId) !== String(companyId)) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Prospect not found", requestId: request.id },
      });
    }

    const body = (request.body || {}) as Record<string, any>;
    const patch: Record<string, any> = {};
    if (typeof body.email === "string") {
      patch.email = body.email.trim().toLowerCase();
      patch.emailStatus = patch.email ? "FOUND_ON_SITE" : "NONE";
    }
    if (typeof body.contactName === "string") patch.contactName = body.contactName.trim().slice(0, 120);
    if (typeof body.contactRole === "string") patch.contactRole = body.contactRole.trim().slice(0, 120);
    if (typeof body.outreachStatus === "string") patch.outreachStatus = body.outreachStatus;
    if (Array.isArray(body.emailSequence)) patch.emailSequence = body.emailSequence;

    const updated = await prisma.marketingProspect.update({ where: { id: prospectId }, data: patch });
    return reply.send({ success: true, data: { prospect: updated }, requestId: request.id });
  });

  // DELETE /companies/:companyId/marketing/campaigns/:campaignId/prospects/:prospectId
  app.delete("/:companyId/marketing/campaigns/:campaignId/prospects/:prospectId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, prospectId } = request.params as { companyId: string; campaignId: string; prospectId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const existing = await prisma.marketingProspect.findUnique({ where: { id: prospectId } });
    if (!existing || String(existing.companyId) !== String(companyId)) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Prospect not found", requestId: request.id },
      });
    }
    await prisma.marketingProspect.delete({ where: { id: prospectId } });
    return reply.send({ success: true, data: { deleted: true }, requestId: request.id });
  });

  // POST /companies/:companyId/marketing/campaigns/:campaignId/sequences/generate — Step 3: Write Personalized Sequences
  app.post("/:companyId/marketing/campaigns/:campaignId/sequences/generate", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        prospectIds: z.array(z.string()).optional(),
        bookingUrl: z.string().max(400).optional(),
        senderName: z.string().max(100).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid sequence generation payload", requestId: request.id },
      });
    }

    try {
      const result = await generatePersonalizedOutreach(companyId, { campaignId, ...parsed.data });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "SEQUENCE_FAILED", message: err?.message || "Could not generate outreach sequences", requestId: request.id },
      });
    }
  });

  // POST /companies/:companyId/marketing/campaigns/:campaignId/execute — Step 4: Execute Real GTM Actions
  app.post("/:companyId/marketing/campaigns/:campaignId/execute", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const parsed = z
      .object({
        action: z.enum(["draft_gmail", "send_gmail", "sync_hubspot", "publish_social", "scan_replies"]),
        prospectIds: z.array(z.string()).optional(),
        stepNumber: z.number().min(1).max(3).optional(),
        platform: z.enum(["x", "linkedin"]).optional(),
        content: z.string().max(3000).optional(),
        bookingUrl: z.string().max(400).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid execution action", requestId: request.id },
      });
    }

    try {
      const result = await executeCampaignAction(companyId, { campaignId, ...parsed.data });
      return reply.send({ success: true, data: result, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "EXECUTION_FAILED", message: err?.message || "Execution failed", requestId: request.id },
      });
    }
  });

  // GET /companies/:companyId/marketing/campaigns/:campaignId/export.csv — CSV export
  app.get("/:companyId/marketing/campaigns/:campaignId/export.csv", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, campaignId } = request.params as { companyId: string; campaignId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const prospects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId }, take: 250 });
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Company", "Domain", "Email", "Email Status", "MX Provider", "Fit Score", "Outreach Status", "LinkedIn", "X Handle", "Step 1 Subject", "Step 1 Body"];
    const rows = prospects.map((p: any) => {
      const step1 = Array.isArray(p.emailSequence) ? p.emailSequence[0] : null;
      return [
        p.companyName,
        p.domain,
        p.email,
        p.emailStatus,
        p.mxProvider,
        p.fitScore,
        p.outreachStatus,
        p.linkedinUrl,
        p.xHandle,
        step1?.subject || "",
        step1?.body || "",
      ]
        .map(esc)
        .join(",");
    });
    const csv = [header.join(","), ...rows].join("\n");
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="lloura-cmo-prospects-${campaignId}.csv"`)
      .send(csv);
  });
}
