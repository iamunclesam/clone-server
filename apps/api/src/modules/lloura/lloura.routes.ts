import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { generateMarketingAsset, requestAssetPublishApproval } from "./marketing-studio.service";
import {
  executeApprovedVoiceCall,
  generateLinkedInProspecting,
  prepareVoiceColdCall,
  queueColdOutreachApproval,
  scheduleSalesMeeting,
} from "./acquisition.service";
import {
  createReactivationCampaign,
  draftAiConversationReply,
  generateSalesQuote,
  ingestInboundConversation,
  recordQuotePayment,
  sendConversationReply,
  syncGmailIntoUnifiedInbox,
} from "./sales.service";
import {
  ALL_DISCOVERY_PLATFORMS,
  discoverSocialAndWebLeads,
  DiscoveryPlatform,
  importLeadsFromCsv,
  listCompanyLeads,
  updateCompanyLead,
} from "./lead-discovery.service";
import {
  addManualSuppression,
  getOutreachPerformanceSummary,
  listSuppressionList,
  prepareCompliantOutreachCampaign,
  processPublicUnsubscribe,
  removeSuppressionEntry,
  runDueFollowUpEmails,
} from "./outreach.service";
import { getCompanyUsageSummary } from "./provider-adapters.service";
import {
  analyzeOnboardingWebsite,
  askLlouraAssistant,
  autoSetupLaunchOutreach,
  autoSetupStage1Research,
  autoSetupStage2Competitors,
  autoSetupStage3Campaigns,
  autoSetupStage4Customers,
  autoSetupStage5WriteEmails,
  completeLlouraOnboarding,
  ensureDefaultAutomations,
  getLlouraAnalytics,
  getUnifiedDashboard,
  resolveApprovalAndExecute,
  runAutomationRuleNow,
  updateApprovalDraft,
} from "./lloura.service";

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

export async function llouraRoutes(app: FastifyInstance) {
  // ─── CORE INTELLIGENCE & UNIFIED DASHBOARD ─────────────────────────────────
  app.get("/:companyId/lloura/dashboard", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await getUnifiedDashboard(companyId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.patch("/:companyId/lloura/brain", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as Record<string, any>;
    const patch: Record<string, any> = {};
    for (const key of ["brandVoice", "targetMarket", "pricingNotes", "bookingUrl", "salesProcess", "productDescription", "websiteUrl"]) {
      if (typeof body[key] === "string") patch[key] = body[key].trim().slice(0, 3000);
    }
    const company = await prisma.company.update({ where: { id: companyId }, data: patch });
    return reply.send({ success: true, data: { company }, requestId: request.id });
  });

  // ─── DIVISION 1: MARKETING STUDIO ASSETS ───────────────────────────────────
  app.get("/:companyId/lloura/marketing/assets", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const [assets, contentItems, campaigns] = await Promise.all([
      prisma.marketingAsset.findMany({ where: { companyId }, take: 50 }),
      prisma.contentItem.findMany({ where: { companyId }, take: 60 }),
      prisma.marketingCampaign.findMany({ where: { companyId }, take: 15 }),
    ]);
    return reply.send({ success: true, data: { assets, contentItems, campaigns }, requestId: request.id });
  });

  app.post("/:companyId/lloura/marketing/assets/generate", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        assetType: z.enum(["SOCIAL_POST", "BLOG", "AD_COPY", "IMAGE_GRAPHIC", "UGC_VIDEO", "VIDEO_AD", "REPURPOSED_BUNDLE"]),
        topic: z.string().min(3).max(2000),
        channel: z.string().max(40).optional(),
        targetAudience: z.string().max(300).optional(),
        sourceContent: z.string().max(8000).optional(),
        format: z.enum(["landscape", "square"]).optional(),
        campaignId: z.string().optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Provide assetType and topic (min 3 chars)", requestId: request.id } });
    }
    const asset = await generateMarketingAsset(companyId, parsed.data);
    return reply.send({ success: true, data: { asset }, requestId: request.id });
  });

  app.post("/:companyId/lloura/marketing/assets/:assetId/request-publish", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, assetId } = request.params as { companyId: string; assetId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const res = await requestAssetPublishApproval(companyId, assetId);
    return reply.send({ success: true, data: res, requestId: request.id });
  });

  app.delete("/:companyId/lloura/marketing/assets/:assetId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, assetId } = request.params as { companyId: string; assetId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    await prisma.marketingAsset.delete({ where: { id: assetId } });
    return reply.send({ success: true, data: { deleted: true }, requestId: request.id });
  });

  // ─── SOCIAL MEDIA & WEB LEAD DISCOVERY ENGINE (PHASES 2-4) ─────────────────
  app.get("/:companyId/lloura/leads", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const qs = (request.query || {}) as Record<string, string>;
    const data = await listCompanyLeads(companyId, {
      q: qs.q,
      platform: qs.platform,
      emailStatus: qs.emailStatus,
      leadStatus: qs.leadStatus,
      tag: qs.tag,
      listName: qs.listName,
      minScore: qs.minScore ? Number(qs.minScore) : undefined,
      savedOnly: qs.savedOnly === "true",
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/leads/discover", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        query: z.string().min(3).max(600),
        platforms: z.array(z.enum(["web", "linkedin", "instagram", "facebook", "x", "tiktok", "youtube"])).optional(),
        location: z.string().max(120).optional(),
        maxLeads: z.number().min(3).max(50).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Describe your ideal customers (at least 3 characters).", requestId: request.id },
      });
    }
    const data = await discoverSocialAndWebLeads(companyId, {
      query: parsed.data.query,
      platforms: (parsed.data.platforms as DiscoveryPlatform[]) || ALL_DISCOVERY_PLATFORMS,
      location: parsed.data.location,
      maxLeads: parsed.data.maxLeads,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/leads/import-csv", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { csvText?: string; listName?: string };
    if (!body.csvText?.trim()) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Provide CSV text with header row and leads.", requestId: request.id },
      });
    }
    try {
      const data = await importLeadsFromCsv(companyId, body.csvText, body.listName || "Imported CSV");
      return reply.send({ success: true, data, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "CSV_IMPORT_FAILED", message: err?.message || "Could not import CSV", requestId: request.id },
      });
    }
  });

  app.patch("/:companyId/lloura/leads/:leadId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, leadId } = request.params as { companyId: string; leadId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as Record<string, any>;
    const data = await updateCompanyLead(companyId, leadId, {
      saved: typeof b.saved === "boolean" ? b.saved : undefined,
      notes: typeof b.notes === "string" ? b.notes : undefined,
      contactName: typeof b.contactName === "string" ? b.contactName : undefined,
      contactRole: typeof b.contactRole === "string" ? b.contactRole : undefined,
      email: typeof b.email === "string" ? b.email : undefined,
      phone: typeof b.phone === "string" ? b.phone : undefined,
      location: typeof b.location === "string" ? b.location : undefined,
      leadStatus: b.leadStatus,
      tags: Array.isArray(b.tags) ? b.tags : undefined,
      listNames: Array.isArray(b.listNames) ? b.listNames : undefined,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/leads/outreach", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { leadIds?: string[]; senderName?: string; campaignName?: string };
    if (!Array.isArray(body.leadIds) || body.leadIds.length === 0) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Select at least one lead to launch outreach.", requestId: request.id },
      });
    }
    try {
      const data = await prepareCompliantOutreachCampaign(companyId, {
        leadIds: body.leadIds,
        senderName: body.senderName,
        campaignName: body.campaignName,
      });
      return reply.send({ success: true, data, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: { code: "OUTREACH_FAILED", message: err?.message || "Could not prepare outreach", requestId: request.id },
      });
    }
  });

  // Saved Searches (Phase 3)
  app.get("/:companyId/lloura/saved-searches", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const searches = await prisma.savedSearch.findMany({ where: { companyId }, take: 30 });
    return reply.send({ success: true, data: { searches }, requestId: request.id });
  });

  app.post("/:companyId/lloura/saved-searches", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as { name?: string; query?: string; location?: string; platforms?: string[]; structuredFilters?: any; lastResultCount?: number };
    if (!b.query?.trim()) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Query is required", requestId: request.id } });
    }
    const search = await prisma.savedSearch.create({
      data: {
        companyId,
        name: (b.name || b.query).trim().slice(0, 100),
        query: b.query.trim(),
        location: (b.location || "").trim(),
        platforms: Array.isArray(b.platforms) ? b.platforms : ALL_DISCOVERY_PLATFORMS,
        structuredFilters: b.structuredFilters || {},
        lastResultCount: Number(b.lastResultCount || 0),
        lastRunAt: new Date(),
      },
    });
    return reply.send({ success: true, data: { search }, requestId: request.id });
  });

  app.delete("/:companyId/lloura/saved-searches/:searchId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, searchId } = request.params as { companyId: string; searchId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    await prisma.savedSearch.delete({ where: { id: searchId } });
    return reply.send({ success: true, data: { deleted: true }, requestId: request.id });
  });

  // Phase 4: Outreach Performance, Scheduled Follow-ups & Suppression List
  app.get("/:companyId/lloura/outreach/summary", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await getOutreachPerformanceSummary(companyId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/outreach/follow-ups/run", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    try {
      const data = await runDueFollowUpEmails(companyId);
      return reply.send({ success: true, data, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { code: "FOLLOWUP_FAILED", message: err?.message || "Could not send follow-ups", requestId: request.id } });
    }
  });

  app.get("/:companyId/lloura/outreach/suppression", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const entries = await listSuppressionList(companyId);
    return reply.send({ success: true, data: { entries }, requestId: request.id });
  });

  app.post("/:companyId/lloura/outreach/suppression", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as { email?: string; reason?: string };
    try {
      const entry = await addManualSuppression(companyId, b.email || "", b.reason || "MANUAL");
      return reply.send({ success: true, data: { entry }, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: err?.message || "Invalid email", requestId: request.id } });
    }
  });

  app.delete("/:companyId/lloura/outreach/suppression/:entryId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, entryId } = request.params as { companyId: string; entryId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    await removeSuppressionEntry(companyId, entryId);
    return reply.send({ success: true, data: { deleted: true }, requestId: request.id });
  });

  // External API Usage & Quota Monitoring
  app.get("/:companyId/lloura/usage", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await getCompanyUsageSummary(companyId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── DIVISION 2: ACQUISITION (LinkedIn, AI Voice Calls, Approval-Gated Outreach, Meetings)
  app.get("/:companyId/lloura/acquisition/calls", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const calls = await prisma.voiceCall.findMany({ where: { companyId }, take: 50 });
    return reply.send({ success: true, data: { calls }, requestId: request.id });
  });

  app.post("/:companyId/lloura/acquisition/linkedin-sequence", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const { prospectId } = (request.body || {}) as { prospectId?: string };
    if (!prospectId) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "prospectId required", requestId: request.id } });
    const data = await generateLinkedInProspecting(companyId, prospectId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/acquisition/calls/prepare", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        prospectId: z.string().optional(),
        campaignId: z.string().optional(),
        companyName: z.string().min(1).max(120),
        contactName: z.string().max(120).optional(),
        phoneNumber: z.string().min(4).max(40),
        objective: z.string().max(300).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Company name and phone number are required", requestId: request.id } });
    }
    const data = await prepareVoiceColdCall(companyId, parsed.data);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/acquisition/calls/:callId/execute", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, callId } = request.params as { companyId: string; callId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const call = await executeApprovedVoiceCall(companyId, callId);
    return reply.send({ success: true, data: { call }, requestId: request.id });
  });

  app.post("/:companyId/lloura/acquisition/outreach/request-approval", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const { campaignId, prospectIds } = (request.body || {}) as { campaignId?: string; prospectIds?: string[] };
    if (!campaignId) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "campaignId required", requestId: request.id } });
    const data = await queueColdOutreachApproval(companyId, { campaignId, prospectIds });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/acquisition/meetings", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        title: z.string().min(2).max(140),
        contactName: z.string().min(1).max(120),
        contactEmail: z.string().max(180).optional(),
        companyName: z.string().max(120).optional(),
        startTime: z.string(),
        durationMinutes: z.number().min(10).max(180).optional(),
        dealId: z.string().optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid meeting details", requestId: request.id } });
    const data = await scheduleSalesMeeting(companyId, parsed.data);
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── DIVISION 3: SALES & CONVERSION (Inbox, Pipeline, Quotes, Payments, Reactivation)
  app.get("/:companyId/lloura/sales/overview", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const [conversations, deals, quotes] = await Promise.all([
      prisma.salesConversation.findMany({ where: { companyId }, take: 60 }),
      prisma.salesDeal.findMany({ where: { companyId }, take: 80 }),
      prisma.salesQuote.findMany({ where: { companyId }, take: 50 }),
    ]);
    return reply.send({ success: true, data: { conversations, deals, quotes }, requestId: request.id });
  });

  app.post("/:companyId/lloura/sales/inbox/inbound", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        channel: z.enum(["WHATSAPP", "EMAIL", "WEBSITE"]),
        contactName: z.string().min(1).max(120),
        contactEmail: z.string().max(180).optional(),
        contactPhone: z.string().max(40).optional(),
        companyName: z.string().max(120).optional(),
        message: z.string().min(1).max(3000),
        segment: z.enum(["NEW", "QUALIFIED", "HOT", "CUSTOMER", "DORMANT"]).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid message", requestId: request.id } });
    const conversation = await ingestInboundConversation(companyId, parsed.data);
    return reply.send({ success: true, data: { conversation }, requestId: request.id });
  });

  app.post("/:companyId/lloura/sales/inbox/sync-gmail", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    try {
      const data = await syncGmailIntoUnifiedInbox(companyId);
      return reply.send({ success: true, data, requestId: request.id });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { code: "GMAIL_SYNC_FAILED", message: err?.message || "Sync failed", requestId: request.id } });
    }
  });

  app.post("/:companyId/lloura/sales/inbox/:conversationId/draft-ai", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, conversationId } = request.params as { companyId: string; conversationId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const conversation = await draftAiConversationReply(companyId, conversationId);
    return reply.send({ success: true, data: { conversation }, requestId: request.id });
  });

  app.post("/:companyId/lloura/sales/inbox/:conversationId/reply", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, conversationId } = request.params as { companyId: string; conversationId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const { text, sender, subject } = (request.body || {}) as { text?: string; sender?: "OWNER" | "AI"; subject?: string };
    if (!text?.trim()) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Reply text required", requestId: request.id } });
    const data = await sendConversationReply(companyId, conversationId, { text, sender, subject });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.patch("/:companyId/lloura/sales/inbox/:conversationId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, conversationId } = request.params as { companyId: string; conversationId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as Record<string, any>;
    const patch: Record<string, any> = {};
    if (["NEW", "QUALIFIED", "HOT", "CUSTOMER", "DORMANT"].includes(b.segment)) patch.segment = b.segment;
    if (["OPEN", "AI_DRAFT_READY", "WAITING_CUSTOMER", "CLOSED"].includes(b.status)) patch.status = b.status;
    const conversation = await prisma.salesConversation.update({ where: { id: conversationId }, data: patch });
    return reply.send({ success: true, data: { conversation }, requestId: request.id });
  });

  // Deals CRUD
  app.post("/:companyId/lloura/sales/deals", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        title: z.string().min(2).max(160),
        contactName: z.string().max(120).optional(),
        contactEmail: z.string().max(180).optional(),
        contactPhone: z.string().max(40).optional(),
        companyName: z.string().max(120).optional(),
        stage: z.enum(["NEW_LEAD", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"]).optional(),
        value: z.number().min(0).optional(),
        currency: z.string().max(8).optional(),
        source: z.string().max(80).optional(),
        nextStep: z.string().max(240).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Deal title is required", requestId: request.id } });
    const stageProb: Record<string, number> = { NEW_LEAD: 20, QUALIFIED: 40, PROPOSAL_SENT: 60, NEGOTIATION: 80, WON: 100, LOST: 0 };
    const stage = parsed.data.stage || "NEW_LEAD";
    const deal = await prisma.salesDeal.create({
      data: {
        companyId,
        ...parsed.data,
        stage,
        probability: stageProb[stage] ?? 25,
        ...(stage === "WON" ? { wonAt: new Date() } : {}),
      },
    });
    return reply.send({ success: true, data: { deal }, requestId: request.id });
  });

  app.patch("/:companyId/lloura/sales/deals/:dealId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, dealId } = request.params as { companyId: string; dealId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as Record<string, any>;
    const stageProb: Record<string, number> = { NEW_LEAD: 20, QUALIFIED: 40, PROPOSAL_SENT: 60, NEGOTIATION: 80, WON: 100, LOST: 0 };
    const patch: Record<string, any> = {};
    if (typeof b.title === "string") patch.title = b.title;
    if (typeof b.value === "number") patch.value = b.value;
    if (typeof b.nextStep === "string") patch.nextStep = b.nextStep;
    if (["NEW_LEAD", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"].includes(b.stage)) {
      patch.stage = b.stage;
      patch.probability = stageProb[b.stage];
      if (b.stage === "WON") patch.wonAt = new Date();
    }
    const deal = await prisma.salesDeal.update({ where: { id: dealId }, data: patch });
    return reply.send({ success: true, data: { deal }, requestId: request.id });
  });

  // Proposals & Quotations + Payment Tracking
  app.post("/:companyId/lloura/sales/quotes", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        dealId: z.string().optional(),
        clientName: z.string().min(1).max(120),
        clientEmail: z.string().max(180).optional(),
        clientCompany: z.string().max(120).optional(),
        title: z.string().max(160).optional(),
        scopeNotes: z.string().min(3).max(2000),
        discountPercent: z.number().min(0).max(80).optional(),
        taxPercent: z.number().min(0).max(30).optional(),
        currency: z.string().max(8).optional(),
        lineItems: z.array(z.object({ description: z.string(), qty: z.number(), unitPrice: z.number() })).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Client name and scope are required", requestId: request.id } });
    const data = await generateSalesQuote(companyId, parsed.data);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.patch("/:companyId/lloura/sales/quotes/:quoteId/payment", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, quoteId } = request.params as { companyId: string; quoteId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        paymentStatus: z.enum(["UNPAID", "PARTIAL", "PAID", "OVERDUE"]),
        paidAmount: z.number().min(0).optional(),
        paymentReference: z.string().max(160).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid payment update", requestId: request.id } });
    const quote = await recordQuotePayment(companyId, quoteId, parsed.data);
    return reply.send({ success: true, data: { quote }, requestId: request.id });
  });

  app.post("/:companyId/lloura/sales/reactivation", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const { segment, offerNotes } = (request.body || {}) as { segment?: string; offerNotes?: string };
    const data = await createReactivationCampaign(companyId, { segment, offerNotes });
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── EXPLEE-STYLE AUTONOMOUS WEBSITE-TO-OUTREACH PIPELINE (STAGES 1-6) ─────
  app.post("/:companyId/lloura/auto-setup/stage-1-research", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { websiteUrl?: string; country?: string; businessName?: string };
    if (!body.websiteUrl?.trim()) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Please enter your website URL", requestId: request.id } });
    }
    const data = await autoSetupStage1Research(companyId, {
      websiteUrl: body.websiteUrl.trim(),
      country: body.country,
      businessName: body.businessName,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/auto-setup/stage-2-competitors", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await autoSetupStage2Competitors(companyId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/auto-setup/stage-3-campaigns", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { customSegmentPrompt?: string };
    const data = await autoSetupStage3Campaigns(companyId, body);
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/auto-setup/stage-4-customers", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { campaignId?: string; segmentName?: string; icpQuery?: string; maxLeads?: number };
    const data = await autoSetupStage4Customers(companyId, {
      campaignId: body.campaignId,
      segmentName: body.segmentName,
      icpQuery: body.icpQuery || "Growing SMB companies",
      maxLeads: body.maxLeads,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/auto-setup/stage-5-emails", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { campaignId?: string; senderName?: string };
    if (!body.campaignId) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "campaignId is required", requestId: request.id } });
    }
    const data = await autoSetupStage5WriteEmails(companyId, {
      campaignId: body.campaignId,
      senderName: body.senderName,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/auto-setup/launch", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { campaignId?: string; prospectIds?: string[] };
    if (!body.campaignId) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "campaignId is required", requestId: request.id } });
    }
    const data = await autoSetupLaunchOutreach(companyId, {
      campaignId: body.campaignId,
      prospectIds: body.prospectIds,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── 5-STEP GUIDED ONBOARDING & ASK LLOURA ─────────────────────────────────
  app.post("/:companyId/lloura/onboarding/analyze-website", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { websiteUrl?: string; businessName?: string; industry?: string; location?: string };
    const data = await analyzeOnboardingWebsite({
      websiteUrl: body.websiteUrl || "",
      businessName: body.businessName,
      industry: body.industry,
      location: body.location,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/onboarding/complete", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as Record<string, any>;
    if (!body.businessName || String(body.businessName).trim().length < 1) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Business name is required", requestId: request.id } });
    }
    const data = await completeLlouraOnboarding(companyId, {
      businessName: String(body.businessName),
      websiteUrl: body.websiteUrl,
      location: body.location,
      industry: body.industry,
      businessCategory: body.businessCategory,
      productsAndServices: body.productsAndServices,
      idealCustomerProfile: body.idealCustomerProfile,
      targetAudience: body.targetAudience,
      goals: body.goals,
      connectedChannels: body.connectedChannels,
      approvalPreferences: body.approvalPreferences,
    });
    return reply.send({ success: true, data, requestId: request.id });
  });

  app.post("/:companyId/lloura/ask", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const body = (request.body || {}) as { prompt?: string; pageContext?: string };
    if (!body.prompt?.trim()) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Please enter a request", requestId: request.id } });
    }
    const data = await askLlouraAssistant(companyId, body.prompt.trim(), body.pageContext);
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── HUMAN-IN-THE-LOOP APPROVALS EDIT & RESOLVER ───────────────────────────
  app.patch("/:companyId/lloura/approvals/:approvalId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, approvalId } = request.params as { companyId: string; approvalId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const editedParams = ((request.body || {}) as { editedParams?: Record<string, any> }).editedParams || (request.body as Record<string, any>) || {};
    const approval = await updateApprovalDraft(companyId, approvalId, editedParams);
    return reply.send({ success: true, data: { approval }, requestId: request.id });
  });

  app.post("/:companyId/lloura/approvals/:approvalId/resolve", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, approvalId } = request.params as { companyId: string; approvalId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const parsed = z
      .object({
        decision: z.enum(["APPROVED", "REJECTED"]),
        note: z.string().max(400).optional(),
        editedParams: z.record(z.any()).optional(),
      })
      .safeParse(request.body || {});
    if (!parsed.success) return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "decision must be APPROVED or REJECTED", requestId: request.id } });
    const data = await resolveApprovalAndExecute(
      companyId,
      approvalId,
      request.user!.userId,
      parsed.data.decision,
      parsed.data.note,
      parsed.data.editedParams
    );
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── AUTOMATIONS & AUTHORISED RULES ────────────────────────────────────────
  app.get("/:companyId/lloura/automations", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const rules = await ensureDefaultAutomations(companyId);
    return reply.send({ success: true, data: { rules }, requestId: request.id });
  });

  app.patch("/:companyId/lloura/automations/:ruleId", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, ruleId } = request.params as { companyId: string; ruleId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const b = (request.body || {}) as Record<string, any>;
    const patch: Record<string, any> = {};
    if (typeof b.enabled === "boolean") patch.enabled = b.enabled;
    if (["AUTO", "APPROVAL"].includes(b.executionMode)) patch.executionMode = b.executionMode;
    const rule = await prisma.automationRule.update({ where: { id: ruleId }, data: patch });
    return reply.send({ success: true, data: { rule }, requestId: request.id });
  });

  app.post("/:companyId/lloura/automations/:ruleId/run", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, ruleId } = request.params as { companyId: string; ruleId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await runAutomationRuleNow(companyId, ruleId);
    return reply.send({ success: true, data, requestId: request.id });
  });

  // ─── CROSS-DIVISION ANALYTICS & REVENUE REPORTING ──────────────────────────
  app.get("/:companyId/lloura/analytics", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;
    const data = await getLlouraAnalytics(companyId);
    return reply.send({ success: true, data, requestId: request.id });
  });
}

/** Public compliant one-click unsubscribe route (HMAC-signed, no login required) */
export async function llouraPublicRoutes(app: FastifyInstance) {
  app.get("/unsubscribe", async (request, reply) => {
    const qs = (request.query || {}) as { companyId?: string; email?: string; sig?: string };
    const ok = await processPublicUnsubscribe(qs.companyId || "", qs.email || "", qs.sig || "");
    reply.type("text/html; charset=utf-8").send(
      ok
        ? `<!doctype html><html><body style="font-family:system-ui,sans-serif;max-width:480px;margin:80px auto;padding:24px;color:#111"><h2>You have been unsubscribed</h2><p><strong>${String(qs.email || "").replace(/</g, "")}</strong> has been added to the suppression list and will not receive further outreach emails.</p></body></html>`
        : `<!doctype html><html><body style="font-family:system-ui,sans-serif;max-width:480px;margin:80px auto;padding:24px;color:#111"><h2>Invalid unsubscribe link</h2><p>This unsubscribe link is invalid or expired.</p></body></html>`
    );
  });
}
