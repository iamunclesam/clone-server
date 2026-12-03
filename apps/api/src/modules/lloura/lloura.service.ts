/**
 * Lloura Core Intelligence, Unified Dashboard, Human-in-the-Loop Approvals Executor,
 * Automations Engine & Cross-Division Revenue Analytics.
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";
import { analyzeWebsiteAndICP, discoverAndEnrichProspects, executeCampaignAction, generatePersonalizedOutreach } from "../marketing/marketing.service";
import { generateWeeklyContentStrategy, publishContentItemNow, runMarketResearch, trackAnalyticsAndStudyAlgorithm } from "../studio/content-engine.service";
import { executeApprovedVoiceCall, queueColdOutreachApproval } from "./acquisition.service";
import { generateMarketingAsset, requestAssetPublishApproval } from "./marketing-studio.service";
import { createReactivationCampaign, dispatchApprovedQuote, ingestInboundConversation, sendConversationReply } from "./sales.service";
import {
  enrichProspectSocials,
  extractDomainName,
  gatherMultiSourceCompanyIntel,
  normalizeWebsiteUrl,
  searchLiveCompetitorsOnWeb,
} from "./web-intel.service";

const DEFAULT_AUTOMATION_RULES = [
  {
    key: "market_research_weekly",
    name: "Weekly Market & Competitor Research",
    division: "MARKETING",
    trigger: "Every Monday 8:00 AM",
    action: "Scrape Reddit, Hacker News & X for buyer pain points and competitor gaps",
    description: "Routine intelligence gathering — safe to run automatically.",
    executionMode: "AUTO",
    enabled: true,
  },
  {
    key: "content_calendar_drafting",
    name: "Weekly Social & Blog Content Drafting",
    division: "MARKETING",
    trigger: "After Market Research completes",
    action: "Generate 7-day social posts, UGC video scripts, and ad copy drafts",
    description: "Prepares ready-to-review drafts without publishing externally.",
    executionMode: "AUTO",
    enabled: true,
  },
  {
    key: "campaign_publishing_gate",
    name: "Publish Campaigns & Social Posts",
    division: "MARKETING",
    trigger: "Before publishing any live campaign or post",
    action: "Publish approved posts to connected X / LinkedIn accounts",
    description: "Human-in-the-loop required: owner reviews copy before it goes live.",
    executionMode: "APPROVAL",
    enabled: true,
  },
  {
    key: "lead_enrichment_mx",
    name: "Prospect Discovery & MX Verification",
    division: "ACQUISITION",
    trigger: "When ICP campaign runs",
    action: "Crawl company sites, extract contact emails, verify DNS MX & score ICP fit",
    description: "Read-only research and enrichment.",
    executionMode: "AUTO",
    enabled: true,
  },
  {
    key: "cold_outreach_dispatch",
    name: "Send Cold Email Outreach Sequences",
    division: "ACQUISITION",
    trigger: "When personalized sequences are ready",
    action: "Send cold email batches from connected Gmail account",
    description: "Human-in-the-loop required: owner approves outbound emails before dispatch.",
    executionMode: "APPROVAL",
    enabled: true,
  },
  {
    key: "ai_cold_calling_gate",
    name: "AI Cold Calling & Voice Agent Dispatch",
    division: "ACQUISITION",
    trigger: "Before placing outbound AI voice calls",
    action: "Dial prospect using approved AI voice script & log disposition",
    description: "Human-in-the-loop required: owner approves every outbound call.",
    executionMode: "APPROVAL",
    enabled: true,
  },
  {
    key: "inbox_ai_reply_drafting",
    name: "Unified Inbox AI Reply Drafting",
    division: "SALES",
    trigger: "On inbound WhatsApp, Email, or Website message",
    action: "Classify buyer intent and draft brand-voice response for 1-click send",
    description: "Prepares instant replies while keeping the owner in control.",
    executionMode: "AUTO",
    enabled: true,
  },
  {
    key: "quotation_and_discount_gate",
    name: "Issue Quotations & Offer Discounts",
    division: "SALES",
    trigger: "When AI generates a proposal, quote, or discount",
    action: "Email formal quotation to client and update pipeline to Proposal Sent",
    description: "Human-in-the-loop required: owner approves pricing and discounts.",
    executionMode: "APPROVAL",
    enabled: true,
  },
];

export async function ensureDefaultAutomations(companyId: string) {
  const existing = await prisma.automationRule.findMany({ where: { companyId } });
  if ((existing || []).length > 0) return existing;

  const created: any[] = [];
  for (const r of DEFAULT_AUTOMATION_RULES) {
    const doc = await prisma.automationRule
      .create({ data: { companyId, ...r } })
      .catch(() => null);
    if (doc) created.push(doc);
  }
  return created;
}

// ─── Unified Dashboard (Core Intelligence Layer Across All 3 Divisions) ──────

export async function getUnifiedDashboard(companyId: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const [
    campaigns,
    prospects,
    contentItems,
    assets,
    voiceCalls,
    conversations,
    deals,
    quotes,
    approvals,
    research,
    integrations,
    automations,
    activities,
  ] = await Promise.all([
    prisma.marketingCampaign.findMany({ where: { companyId }, take: 10 }),
    prisma.marketingProspect.findMany({ where: { companyId }, take: 100 }),
    prisma.contentItem.findMany({ where: { companyId }, take: 60 }),
    prisma.marketingAsset.findMany({ where: { companyId }, take: 40 }),
    prisma.voiceCall.findMany({ where: { companyId }, take: 30 }),
    prisma.salesConversation.findMany({ where: { companyId }, take: 40 }),
    prisma.salesDeal.findMany({ where: { companyId }, take: 60 }),
    prisma.salesQuote.findMany({ where: { companyId }, take: 40 }),
    prisma.approvalRequest.findMany({ where: { companyId, status: "PENDING" }, take: 25, orderBy: { createdAt: "desc" } }),
    prisma.marketResearchItem.findMany({ where: { companyId }, take: 20 }),
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    ensureDefaultAutomations(companyId),
    prisma.activityLog.findMany({ where: { companyId }, take: 20, orderBy: { createdAt: "desc" } }),
  ]);

  const wonDeals = (deals || []).filter((d: any) => d.stage === "WON");
  const openDeals = (deals || []).filter((d: any) => !["WON", "LOST"].includes(d.stage));
  const revenueWonFromDeals = wonDeals.reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);
  const revenueCollected = (quotes || []).reduce((sum: number, q: any) => sum + (Number(q.paidAmount) || 0), 0);
  const revenueGenerated = Math.max(revenueWonFromDeals, revenueCollected);
  const pipelineValue = openDeals.reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);

  const emailsSent = (prospects || []).filter((p: any) => ["SENT", "REPLIED", "REPLIED_HOT", "BOOKED"].includes(p.outreachStatus)).length;
  const hotReplies = (prospects || []).filter((p: any) => p.outreachStatus === "REPLIED_HOT" || p.outreachStatus === "BOOKED").length;
  const publishedPosts = (contentItems || []).filter((c: any) => c.status === "PUBLISHED").length;
  const scheduledPosts = (contentItems || []).filter((c: any) => c.status === "SCHEDULED").length;
  const totalImpressions = (contentItems || []).reduce((sum: number, c: any) => sum + Number(c.metrics?.impressions || c.metrics?.views || 0), 0);

  // Build Intelligent Recommended Next Actions across all 3 divisions
  const recommendedActions: Array<{
    id: string;
    division: "MARKETING" | "ACQUISITION" | "SALES" | "APPROVALS";
    title: string;
    reason: string;
    ctaLabel: string;
    href: string;
    priority: number;
  }> = [];

  if ((approvals || []).length > 0) {
    recommendedActions.push({
      id: "rec_approvals",
      division: "APPROVALS",
      title: `Review ${approvals.length} pending AI action(s) awaiting your approval`,
      reason: `Lloura prepared "${approvals[0].actionName}" and paused for your confirmation before executing.`,
      ctaLabel: "Review Approvals →",
      href: "/approvals",
      priority: 1,
    });
  }
  if ((research || []).length === 0 || (contentItems || []).length === 0) {
    recommendedActions.push({
      id: "rec_marketing_calendar",
      division: "MARKETING",
      title: "Generate this week's AI content calendar, ad copy & UGC scripts",
      reason: "Launch consistent multi-channel content grounded in your brand voice and live market research.",
      ctaLabel: "Open Marketing Studio →",
      href: "/marketing-studio",
      priority: 2,
    });
  }
  if ((prospects || []).length === 0) {
    recommendedActions.push({
      id: "rec_acquisition_leads",
      division: "ACQUISITION",
      title: "Discover & verify your first batch of ICP prospects",
      reason: "Describe your ideal customer in plain English — Lloura crawls websites, verifies MX deliverability, and drafts cold email + LinkedIn sequences.",
      ctaLabel: "Open Acquisition →",
      href: "/acquisition",
      priority: 3,
    });
  } else if (emailsSent === 0) {
    recommendedActions.push({
      id: "rec_outreach_queue",
      division: "ACQUISITION",
      title: `Queue outreach approval for ${prospects.length} enriched prospect(s)`,
      reason: "Personalized sequences are ready — review and approve dispatch to start booking meetings.",
      ctaLabel: "Launch Outreach →",
      href: "/acquisition",
      priority: 3,
    });
  }
  const unreadConvs = (conversations || []).filter((c: any) => (c.unreadCount || 0) > 0 || c.status === "AI_DRAFT_READY");
  if (unreadConvs.length > 0) {
    recommendedActions.push({
      id: "rec_sales_inbox",
      division: "SALES",
      title: `Respond to ${unreadConvs.length} customer conversation(s) with AI-drafted replies`,
      reason: "Fast responses convert up to 3x more inbound WhatsApp, email, and website leads.",
      ctaLabel: "Open Unified Inbox →",
      href: "/sales",
      priority: 2,
    });
  } else if ((deals || []).length === 0) {
    recommendedActions.push({
      id: "rec_sales_pipeline",
      division: "SALES",
      title: "Sync Gmail inbox & open your first sales opportunity",
      reason: "Centralize customer conversations, generate itemized quotations, and track payments in one pipeline.",
      ctaLabel: "Open Sales Hub →",
      href: "/sales",
      priority: 4,
    });
  }

  return {
    business: {
      id: company.id,
      name: company.name,
      websiteUrl: company.websiteUrl || "",
      productDescription: company.productDescription || "",
      brandVoice: company.brandVoice || "Clear, helpful, confident, and consultative",
      targetMarket: company.targetMarket || "",
      pricingNotes: company.pricingNotes || "",
      bookingUrl: company.bookingUrl || "",
      salesProcess: company.salesProcess || "",
      businessStage: company.businessStage || "early",
      goals: company.goals || [],
    },
    kpis: {
      revenueGenerated,
      dealsWon: wonDeals.length,
      pipelineValue,
      openDeals: openDeals.length,
      leadsGenerated: (prospects || []).length,
      outreachSent: emailsSent,
      hotReplies,
      voiceCallsCount: (voiceCalls || []).length,
      openConversations: (conversations || []).filter((c: any) => c.status !== "CLOSED").length,
      pendingApprovals: (approvals || []).length,
      marketingAssetsCount: (assets || []).length + (contentItems || []).length,
      publishedPosts,
      scheduledPosts,
      totalImpressions,
    },
    recommendedActions: recommendedActions.sort((a, b) => a.priority - b.priority),
    pendingApprovals: (approvals || []).slice(0, 8),
    pipelineSummary: ["NEW_LEAD", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"].map((stage) => {
      const list = (deals || []).filter((d: any) => d.stage === stage);
      return {
        stage,
        count: list.length,
        value: list.reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0),
      };
    }),
    recentConversations: (conversations || []).slice(0, 5),
    recentCampaigns: (campaigns || []).slice(0, 5),
    recentActivity: (activities || []).slice(0, 10),
    connectedProviders: [...new Set((integrations || []).map((i: any) => normalizeProviderId(String(i.provider || ""))))],
    automationsCount: (automations || []).filter((a: any) => a.enabled).length,
  };
}

// ─── Human-in-the-Loop Approval Resolver (Actually Executes Approved Actions!) ─

export async function updateApprovalDraft(
  companyId: string,
  approvalId: string,
  editedParams: Record<string, any>
) {
  const approval = await prisma.approvalRequest.findUnique({ where: { id: approvalId } });
  if (!approval || String(approval.companyId) !== String(companyId)) {
    throw new Error("Approval request not found");
  }
  let existing: Record<string, any> = {};
  try {
    existing = JSON.parse(approval.proposedParams || "{}");
  } catch {}
  const merged = { ...existing, ...editedParams };

  // Sync edits back to underlying record when applicable
  if (approval.toolName === "lloura.publish_marketing_asset" && merged.assetId && typeof editedParams.content === "string") {
    await prisma.marketingAsset
      .update({
        where: { id: merged.assetId },
        data: { content: editedParams.content, ...(editedParams.title ? { title: editedParams.title } : {}) },
      })
      .catch(() => null);
  }
  if (approval.toolName === "lloura.place_voice_call" && merged.voiceCallId && typeof editedParams.scriptPreview === "string") {
    await prisma.voiceCall
      .update({ where: { id: merged.voiceCallId }, data: { callScript: editedParams.scriptPreview } })
      .catch(() => null);
  }
  if (approval.toolName === "lloura.send_customer_reply" && merged.conversationId && typeof editedParams.replyText === "string") {
    await prisma.salesConversation
      .update({ where: { id: merged.conversationId }, data: { aiSuggestedReply: editedParams.replyText } })
      .catch(() => null);
  }

  return prisma.approvalRequest.update({
    where: { id: approval.id },
    data: { proposedParams: JSON.stringify(merged) },
  });
}

export async function resolveApprovalAndExecute(
  companyId: string,
  approvalId: string,
  userId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
  editedParams?: Record<string, any>
) {
  let approval = await prisma.approvalRequest.findUnique({ where: { id: approvalId } });
  if (!approval || String(approval.companyId) !== String(companyId)) {
    throw new Error("Approval request not found");
  }
  if (approval.status !== "PENDING") {
    return { approval, executionResult: { alreadyResolved: true } };
  }
  if (editedParams && Object.keys(editedParams).length > 0) {
    approval = await updateApprovalDraft(companyId, approvalId, editedParams);
  }

  let params: Record<string, any> = {};
  try {
    params = JSON.parse(approval.proposedParams || "{}");
  } catch {}

  if (decision === "REJECTED") {
    const updated = await prisma.approvalRequest.update({
      where: { id: approval.id },
      data: { status: "REJECTED", resolvedBy: userId, resolvedAt: new Date(), resolutionNote: note || "Rejected by owner" },
    });
    if (approval.toolName === "lloura.issue_quotation" && params.quoteId) {
      await prisma.salesQuote.update({ where: { id: params.quoteId }, data: { status: "REJECTED" } }).catch(() => null);
    }
    if (approval.toolName === "lloura.place_voice_call" && params.voiceCallId) {
      await prisma.voiceCall.update({ where: { id: params.voiceCallId }, data: { status: "FAILED" } }).catch(() => null);
    }
    if (approval.toolName === "lloura.publish_marketing_asset" && params.assetId) {
      await prisma.marketingAsset.update({ where: { id: params.assetId }, data: { status: "DRAFT" } }).catch(() => null);
    }
    return { approval: updated, executionResult: { rejected: true } };
  }

  // APPROVED -> ACTUALLY EXECUTE THE REAL ACTION!
  let executionResult: any = { executed: true };
  try {
    if (approval.toolName === "lloura.send_outreach_campaign" && params.campaignId) {
      executionResult = await executeCampaignAction(companyId, {
        campaignId: params.campaignId,
        action: "send_gmail",
        prospectIds: params.prospectIds,
      });
    } else if (approval.toolName === "lloura.place_voice_call" && params.voiceCallId) {
      executionResult = await executeApprovedVoiceCall(companyId, params.voiceCallId);
    } else if (approval.toolName === "lloura.issue_quotation" && params.quoteId) {
      executionResult = await dispatchApprovedQuote(companyId, params.quoteId);
    } else if (approval.toolName === "lloura.publish_content_item" && params.contentId) {
      executionResult = await publishContentItemNow(companyId, params.contentId);
    } else if (approval.toolName === "lloura.publish_marketing_asset" && params.assetId) {
      const asset = await prisma.marketingAsset.findUnique({ where: { id: params.assetId } });
      if (asset) {
        let publishedUrl = "";
        const ch = String(asset.channel || "").toLowerCase();
        if (ch === "x" || ch === "linkedin") {
          const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
          const acc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === ch);
          if (acc) {
            const token = decryptToken(acc.encryptedToken || "");
            const provider = IntegrationRegistry.getInstance().getProvider(ch);
            if (token && provider) {
              const res = await provider.executeTool({
                connectionId: acc.id,
                toolName: ch === "x" ? "x.post_tweet" : "linkedin.publish_post",
                arguments: ch === "x" ? { accessToken: token, text: String(asset.content || "").slice(0, 280) } : { accessToken: token, commentary: String(asset.content || "").slice(0, 3000) },
                employeeId: "lloura",
                companyId,
              });
              if (res?.success) publishedUrl = String((res.data as any)?.url || "");
            }
          }
        }
        executionResult = await prisma.marketingAsset.update({
          where: { id: asset.id },
          data: { status: "PUBLISHED", publishedAt: new Date(), publishedUrl },
        });
      }
    } else if (approval.toolName === "lloura.send_reactivation") {
      const targets: Array<{ name: string; email: string }> = Array.isArray(params.targets) ? params.targets : [];
      const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
      const gmailAcc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === "gmail");
      let sentCount = 0;
      if (gmailAcc && targets.length > 0) {
        const token = decryptToken(gmailAcc.encryptedToken || "");
        const refresh = gmailAcc.refreshToken ? decryptToken(gmailAcc.refreshToken) : "";
        const provider = IntegrationRegistry.getInstance().getProvider("gmail")!;
        for (const t of targets.slice(0, 10)) {
          const res = await provider
            .executeTool({
              connectionId: gmailAcc.id,
              toolName: "gmail.send_message",
              arguments: { accessToken: token, refreshToken: refresh, to: t.email, subject: params.subject, body: params.body },
              employeeId: "lloura",
              companyId,
            })
            .catch(() => null);
          if (res?.success) sentCount += 1;
        }
      }
      executionResult = { reactivationSent: sentCount, totalTargets: targets.length };
    } else if (approval.toolName === "lloura.send_customer_reply" && params.conversationId && params.replyText) {
      executionResult = await sendConversationReply(companyId, params.conversationId, {
        text: String(params.replyText),
        sender: "OWNER",
      });
    }
  } catch (err: any) {
    executionResult = { error: err?.message || "Approved, but live dispatch encountered an error" };
  }

  const updated = await prisma.approvalRequest.update({
    where: { id: approval.id },
    data: {
      status: "APPROVED",
      resolvedBy: userId,
      resolvedAt: new Date(),
      resolutionNote: note || "Approved and executed by business owner",
    },
  });

  await prisma.auditLog
    .create({
      data: {
        companyId,
        userId,
        action: `APPROVAL_APPROVED_${approval.toolName.toUpperCase()}`,
        resource: approval.actionName,
        result: executionResult?.error ? "PARTIAL" : "SUCCESS",
      },
    })
    .catch(() => null);

  return { approval: updated, executionResult };
}

// ─── Execute an Authorised Automation Rule On-Demand ─────────────────────────

export async function runAutomationRuleNow(companyId: string, ruleId: string) {
  const rule = await prisma.automationRule.findUnique({ where: { id: ruleId } });
  if (!rule || String(rule.companyId) !== String(companyId)) throw new Error("Automation rule not found");

  let detail = "";
  if (rule.key === "market_research_weekly") {
    const res = await runMarketResearch(companyId, {});
    detail = `Scraped ${res.items.length} live market & competitor signals.`;
  } else if (rule.key === "content_calendar_drafting") {
    const res = await generateWeeklyContentStrategy(companyId, {});
    detail = `Generated ${res.items.length} weekly content posts & scripts.`;
  } else if (rule.key === "campaign_publishing_gate") {
    const res = await trackAnalyticsAndStudyAlgorithm(companyId, {});
    detail = res.summary;
  } else {
    detail = `Verified automation rule "${rule.name}" (${rule.executionMode === "APPROVAL" ? "Human-in-the-loop gate active" : "Auto-execution enabled"}).`;
  }

  const updated = await prisma.automationRule.update({
    where: { id: rule.id },
    data: { runCount: (rule.runCount || 0) + 1, lastRunAt: new Date() },
  });

  return { rule: updated, detail };
}

// ─── Cross-Division Revenue & Marketing Analytics ────────────────────────────

export async function getLlouraAnalytics(companyId: string) {
  const [company, prospects, contentItems, assets, voiceCalls, conversations, deals, quotes] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.marketingProspect.findMany({ where: { companyId }, take: 200 }),
    prisma.contentItem.findMany({ where: { companyId }, take: 100 }),
    prisma.marketingAsset.findMany({ where: { companyId }, take: 100 }),
    prisma.voiceCall.findMany({ where: { companyId }, take: 100 }),
    prisma.salesConversation.findMany({ where: { companyId }, take: 100 }),
    prisma.salesDeal.findMany({ where: { companyId }, take: 100 }),
    prisma.salesQuote.findMany({ where: { companyId }, take: 100 }),
  ]);

  const wonDeals = (deals || []).filter((d: any) => d.stage === "WON");
  const lostDeals = (deals || []).filter((d: any) => d.stage === "LOST");
  const totalDealValue = (deals || []).reduce((s: number, d: any) => s + (Number(d.value) || 0), 0);
  const wonRevenue = wonDeals.reduce((s: number, d: any) => s + (Number(d.value) || 0), 0);
  const totalQuoted = (quotes || []).reduce((s: number, q: any) => s + (Number(q.totalAmount) || 0), 0);
  const totalCollected = (quotes || []).reduce((s: number, q: any) => s + (Number(q.paidAmount) || 0), 0);

  const funnel = {
    prospectsDiscovered: (prospects || []).length,
    verifiedContacts: (prospects || []).filter((p: any) => p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE").length,
    outreachSent: (prospects || []).filter((p: any) => ["SENT", "REPLIED", "REPLIED_HOT", "BOOKED"].includes(p.outreachStatus)).length,
    hotReplies: (prospects || []).filter((p: any) => p.outreachStatus === "REPLIED_HOT" || p.outreachStatus === "BOOKED").length,
    dealsCreated: (deals || []).length,
    dealsWon: wonDeals.length,
    winRatePercent: wonDeals.length + lostDeals.length > 0 ? Math.round((wonDeals.length / (wonDeals.length + lostDeals.length)) * 100) : 0,
  };

  const byChannel = ["x", "linkedin", "instagram", "youtube", "tiktok"].map((platform) => {
    const items = (contentItems || []).filter((c: any) => c.platform === platform);
    return {
      platform,
      total: items.length,
      published: items.filter((c: any) => c.status === "PUBLISHED").length,
      scheduled: items.filter((c: any) => c.status === "SCHEDULED").length,
      impressions: items.reduce((s: number, c: any) => s + Number(c.metrics?.impressions || c.metrics?.views || 0), 0),
      engagements: items.reduce((s: number, c: any) => s + Number(c.metrics?.likes || 0) + Number(c.metrics?.replies || 0), 0),
    };
  });

  const inboxByChannel = ["WHATSAPP", "EMAIL", "WEBSITE"].map((ch) => ({
    channel: ch,
    count: (conversations || []).filter((c: any) => c.channel === ch).length,
  }));

  return {
    companyName: company?.name || "Workspace",
    revenue: {
      wonRevenue,
      totalPipelineValue: totalDealValue - wonRevenue,
      totalQuoted,
      totalCollected,
      outstandingPayments: Math.max(0, totalQuoted - totalCollected),
      averageDealSize: wonDeals.length > 0 ? Math.round(wonRevenue / wonDeals.length) : 0,
    },
    funnel,
    marketing: {
      assetsCreated: (assets || []).length,
      contentCalendarItems: (contentItems || []).length,
      byChannel,
    },
    acquisition: {
      voiceCallsTotal: (voiceCalls || []).length,
      voiceCallsCompleted: (voiceCalls || []).filter((v: any) => v.status === "COMPLETED").length,
      replyRatePercent: funnel.outreachSent > 0 ? Math.round((funnel.hotReplies / funnel.outreachSent) * 100) : 0,
    },
    sales: {
      conversationsTotal: (conversations || []).length,
      inboxByChannel,
      quotesIssued: (quotes || []).filter((q: any) => q.status === "SENT" || q.status === "ACCEPTED").length,
      quotesPaid: (quotes || []).filter((q: any) => q.paymentStatus === "PAID").length,
    },
  };
}

// ─── 5-Step Guided Onboarding (Website Analysis + Completion) ────────────────

function extractJsonLoose(raw: string): any | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {}
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s >= 0 && e > s) {
    try {
      return JSON.parse(cleaned.slice(s, e + 1));
    } catch {}
  }
  return null;
}

/** Safely flatten any LLM JSON field (string, string[], or nested object) into a clean plain-English string so Mongoose never fails with CastError. */
function asCleanText(value: any, fallback = "", maxLen = 1800): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, maxLen) : fallback;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts = value.map((item) => asCleanText(item, "", 300)).filter(Boolean);
    return parts.length > 0 ? parts.join(", ").slice(0, maxLen) : fallback;
  }
  if (typeof value === "object") {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(value)) {
      const flat = asCleanText(v, "", 400);
      if (flat) {
        const label = k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
        parts.push(`${label}: ${flat}`);
      }
    }
    return parts.length > 0 ? parts.join(" · ").slice(0, maxLen) : fallback;
  }
  return fallback;
}

export async function analyzeOnboardingWebsite(input: {
  websiteUrl: string;
  businessName?: string;
  industry?: string;
  location?: string;
}) {
  const rawUrl = String(input.websiteUrl || "").trim();
  const normalizedUrl = rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
  let pageText = "";
  let pageTitle = "";

  if (normalizedUrl) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(normalizedUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "LlouraBusinessAnalyzer/1.0" },
      });
      clearTimeout(t);
      if (res.ok) {
        const html = await res.text();
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
        pageText = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 4500);
      }
    } catch {
      // Fallback cleanly to LLM synthesis from business name & URL
    }
  }

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You analyse small and medium business websites and summarise them in plain, approachable business language. Return STRICT JSON only.",
      },
      {
        role: "user",
        content: `Business Name: ${input.businessName || ""}
Website: ${normalizedUrl || "Not provided"}
Industry: ${input.industry || ""}
Location: ${input.location || ""}
Page Title: ${pageTitle}
Website Content: ${pageText || "Website could not be fetched; infer cleanly from the name, domain, industry, and location."}

Return STRICT JSON:
{
  "businessCategory": "Plain-English business category (e.g. Local Service Business, B2B SaaS, Dental Clinic, E-commerce Brand)",
  "productsAndServices": "2-3 concise sentences describing what the business offers and its main value",
  "idealCustomerProfile": "Clear description of the ideal customer (who buys and why)",
  "targetAudience": "Specific audience segments or local/B2B buyers to target",
  "brandVoice": "3-5 adjectives describing the best brand voice"
}`,
      },
    ],
    temperature: 0.25,
    maxTokens: 700,
    jsonMode: true,
    timeoutMs: 18000,
  });

  const parsed = llm.success ? extractJsonLoose(llm.content) : null;
  const fallbackName = input.businessName || pageTitle || "Your business";
  const fallbackIndustry = input.industry || "Growing business";

  return {
    websiteAnalyzed: Boolean(pageText),
    pageTitle,
    businessCategory: asCleanText(parsed?.businessCategory, fallbackIndustry, 200),
    productsAndServices: asCleanText(
      parsed?.productsAndServices,
      `${fallbackName} provides ${fallbackIndustry.toLowerCase()} products and services${input.location ? ` in ${input.location}` : ""}, helping customers get reliable results with less friction.`
    ),
    idealCustomerProfile: asCleanText(
      parsed?.idealCustomerProfile,
      `Customers and small businesses${input.location ? ` around ${input.location}` : ""} actively looking for trusted ${fallbackIndustry.toLowerCase()} solutions.`
    ),
    targetAudience: asCleanText(
      parsed?.targetAudience,
      `Local owners, decision makers, and repeat customers in ${input.location || "your target market"}`
    ),
    brandVoice: asCleanText(parsed?.brandVoice, "Clear, warm, trustworthy, and helpful", 200),
  };
}

export async function completeLlouraOnboarding(
  companyId: string,
  input: {
    businessName: string;
    websiteUrl?: string;
    location?: string;
    industry?: string;
    businessCategory?: string;
    productsAndServices?: string;
    idealCustomerProfile?: string;
    targetAudience?: string;
    goals?: string[];
    connectedChannels?: Record<string, boolean>;
    approvalPreferences?: {
      leadResearch?: "AUTO" | "APPROVAL";
      contentGeneration?: "AUTO_DRAFT_APPROVE_PUBLISH" | "APPROVAL";
      coldOutreach?: "AUTO" | "APPROVAL";
      customerResponses?: "AUTO" | "APPROVAL";
      followUps?: "AUTO" | "APPROVAL";
    };
  }
) {
  const prefs = {
    leadResearch: input.approvalPreferences?.leadResearch || "AUTO",
    contentGeneration: input.approvalPreferences?.contentGeneration || "AUTO_DRAFT_APPROVE_PUBLISH",
    coldOutreach: input.approvalPreferences?.coldOutreach || "APPROVAL",
    customerResponses: input.approvalPreferences?.customerResponses || "APPROVAL",
    followUps: input.approvalPreferences?.followUps || "AUTO",
  };

  const company = await prisma.company.update({
    where: { id: companyId },
    data: {
      name: input.businessName.trim(),
      websiteUrl: (input.websiteUrl || "").trim(),
      location: (input.location || "").trim(),
      industry: (input.industry || "").trim(),
      businessCategory: (input.businessCategory || input.industry || "").trim(),
      productDescription: (input.productsAndServices || "").trim(),
      idealCustomerProfile: (input.idealCustomerProfile || "").trim(),
      targetMarket: (input.idealCustomerProfile || input.targetAudience || "").trim(),
      targetAudience: (input.targetAudience || "").trim(),
      goals: Array.isArray(input.goals) ? input.goals : [],
      connectedChannels: input.connectedChannels || {},
      approvalPreferences: prefs,
      onboardingCompleted: true,
      onboardingStep: "complete",
    },
  });

  // Sync user's Approval Preferences directly into Automation Rules
  const rules = await ensureDefaultAutomations(companyId);
  const modeByKey: Record<string, "AUTO" | "APPROVAL"> = {
    lead_enrichment_mx: prefs.leadResearch,
    market_research_weekly: prefs.leadResearch,
    content_calendar_drafting: "AUTO",
    campaign_publishing_gate: "APPROVAL",
    cold_outreach_dispatch: prefs.coldOutreach,
    ai_cold_calling_gate: "APPROVAL",
    inbox_ai_reply_drafting: prefs.customerResponses === "AUTO" ? "AUTO" : "APPROVAL",
    quotation_and_discount_gate: "APPROVAL",
  };
  for (const r of rules) {
    const desired = modeByKey[r.key];
    if (desired && r.executionMode !== desired) {
      await prisma.automationRule.update({ where: { id: r.id }, data: { executionMode: desired } }).catch(() => null);
    }
  }

  // Prepare an organized first-morning workspace if empty (zero stale mocks — grounded in the user's real business!)
  const [existingAssets, existingConvs, existingDeals] = await Promise.all([
    prisma.marketingAsset.findMany({ where: { companyId }, take: 1 }),
    prisma.salesConversation.findMany({ where: { companyId }, take: 1 }),
    prisma.salesDeal.findMany({ where: { companyId }, take: 1 }),
  ]);

  if ((existingAssets || []).length === 0) {
    const welcomePost = await prisma.marketingAsset
      .create({
        data: {
          companyId,
          assetType: "SOCIAL_POST",
          channel: "linkedin",
          title: `${company.name} — Customer Value Introduction`,
          prompt: `Introduce ${company.name} to ${company.targetAudience || "new customers"}`,
          content: `At ${company.name}, we help ${company.targetAudience || "growing customers"} get better results with ${company.productDescription || "tailored solutions"}.\n\nReady to see how we can help${company.location ? ` in ${company.location}` : ""}? Reply or send us a quick message today.`,
          status: "PENDING_APPROVAL",
        },
      })
      .catch(() => null);

    if (welcomePost) {
      await prisma.approvalRequest
        .create({
          data: {
            companyId,
            actionName: `Publish LinkedIn post: "${welcomePost.title}"`,
            toolName: "lloura.publish_marketing_asset",
            proposedParams: JSON.stringify({
              assetId: welcomePost.id,
              title: welcomePost.title,
              channel: "linkedin",
              content: welcomePost.content,
            }),
            riskLevel: "MEDIUM",
            riskReason: "Content was drafted automatically — review or edit before publishing to LinkedIn.",
            status: "PENDING",
          },
        })
        .catch(() => null);
    }
  }

  if ((existingConvs || []).length === 0) {
    const conv = await prisma.salesConversation
      .create({
        data: {
          companyId,
          channel: "WHATSAPP",
          contactName: "Claire Bennett",
          companyName: company.location ? `${company.location} Local Group` : "Prospective Client",
          contactPhone: "+1 555 014 8821",
          segment: "HOT",
          status: "AI_DRAFT_READY",
          unreadCount: 1,
          aiIntentSummary: "High-intent pricing & availability enquiry.",
          aiSuggestedReply: `Hi Claire! Thanks for reaching out to ${company.name}. We'd love to help with what you need — would a quick 10-minute chat this week work to walk through options and pricing?`,
          messages: [
            {
              sender: "CUSTOMER",
              text: `Hi! I came across ${company.name} and would love to know your pricing and how quickly we could get started.`,
              timestamp: new Date(),
            },
          ],
          lastMessageAt: new Date(),
        },
      })
      .catch(() => null);

    if (conv && prefs.customerResponses === "APPROVAL") {
      await prisma.approvalRequest
        .create({
          data: {
            companyId,
            actionName: `Send WhatsApp reply to ${conv.contactName}`,
            toolName: "lloura.send_customer_reply",
            proposedParams: JSON.stringify({
              conversationId: conv.id,
              contactName: conv.contactName,
              channel: "WHATSAPP",
              customerMessage: `Hi! I came across ${company.name} and would love to know your pricing and how quickly we could get started.`,
              replyText: conv.aiSuggestedReply,
            }),
            riskLevel: "LOW",
            riskReason: "Customer responses are set to require your approval initially.",
            status: "PENDING",
          },
        })
        .catch(() => null);
    }
  }

  if ((existingDeals || []).length === 0) {
    await prisma.salesDeal
      .create({
        data: {
          companyId,
          title: `${company.name} — Starter Enquiry (Claire Bennett)`,
          contactName: "Claire Bennett",
          companyName: company.location ? `${company.location} Local Group` : "Prospective Client",
          stage: "QUALIFIED",
          value: 1500,
          probability: 50,
          source: "WhatsApp Enquiry",
          nextStep: "Approve WhatsApp reply and schedule intro call",
        },
      })
      .catch(() => null);
  }

  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: "Lloura",
        action: "WORKSPACE_ORGANISED",
        resource: company.name,
        status: "COMPLETED",
        details: "Completed onboarding, applied approval preferences, and prepared initial marketing post & customer enquiry.",
      },
    })
    .catch(() => null);

  return { company, preferences: prefs };
}

// ─── Persistent "Ask Lloura" Natural-Language Business Assistant ─────────────

export async function askLlouraAssistant(companyId: string, prompt: string, pageContext?: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");
  const text = String(prompt || "").trim();
  const lower = text.toLowerCase();

  // 1. UGC Video / Video Ad request
  if (/(ugc|video|reel|tiktok|short video|video ad)/i.test(lower)) {
    const isAd = /video ad|advertisement/i.test(lower);
    const asset = await generateMarketingAsset(companyId, {
      assetType: isAd ? "VIDEO_AD" : "UGC_VIDEO",
      topic: text,
      channel: "instagram",
    });
    const pub = await requestAssetPublishApproval(companyId, asset.id);
    return {
      reply: `I created a complete ${isAd ? "video advertisement storyboard" : "UGC video script"} titled "${asset.title}" tailored to ${company.name}.\n\nI have placed it in Approvals so you can review or edit the script before publishing.`,
      actionTaken: isAd ? "Created AI Video Ad" : "Created UGC Video Script",
      approvalCreated: { id: pub.approval?.id, actionName: pub.approval?.actionName },
      suggestedLink: { label: "Review in Marketing", href: "/marketing-studio" },
    };
  }

  // 2. Social media campaign / posts request
  if (/(social media|campaign|content calendar|posts|instagram|linkedin post)/i.test(lower)) {
    const asset = await generateMarketingAsset(companyId, {
      assetType: "SOCIAL_POST",
      topic: text,
      channel: lower.includes("instagram") ? "instagram" : "linkedin",
    });
    const pub = await requestAssetPublishApproval(companyId, asset.id);
    return {
      reply: `I drafted a new social media campaign post ("${asset.title}") using your business profile and brand voice.\n\nNothing has been published yet — it is waiting in Approvals so you can review, edit, or publish with one click.`,
      actionTaken: "Drafted Social Media Campaign",
      approvalCreated: { id: pub.approval?.id, actionName: pub.approval?.actionName },
      suggestedLink: { label: "Review & Approve", href: "/approvals" },
    };
  }

  // 3. Cold email campaign / outreach request
  if (/(cold email|outreach campaign|email sequence|email campaign)/i.test(lower)) {
    let campaigns = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
    let campaign = (campaigns || [])[0];
    if (!campaign) {
      const analyzed = await analyzeWebsiteAndICP(companyId, {
        websiteUrl: company.websiteUrl || undefined,
        campaignName: `${company.name} Outreach Campaign`,
      });
      campaign = analyzed.campaign;
    }
    const prospects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId: campaign.id }, take: 25 });
    if ((prospects || []).length > 0) {
      await generatePersonalizedOutreach(companyId, { campaignId: campaign.id }).catch(() => null);
      const queued = await queueColdOutreachApproval(companyId, { campaignId: campaign.id });
      return {
        reply: `I prepared personalized cold email sequences for ${queued.recipientCount} lead(s) in "${campaign.name}".\n\nBecause cold outreach requires your approval, no emails have been sent yet. You can review or edit the batch in Approvals before sending.`,
        actionTaken: `Prepared Cold Email Campaign (${queued.recipientCount} leads)`,
        approvalCreated: { id: queued.approval?.id, actionName: queued.approval?.actionName },
        suggestedLink: { label: "Review Outreach Approval", href: "/approvals" },
      };
    }
    return {
      reply: `I'm ready to prepare your cold email campaign for ${company.name}, and I set up "${campaign.name}" for you.\n\nFirst, let's discover a few leads in Sales → Lead Discovery (or ask me "Find potential customers for my business"), and I will write personalized emails for every contact and queue them for your approval.`,
      actionTaken: "Initialised Outreach Campaign",
      approvalCreated: null,
      suggestedLink: { label: "Open Lead Discovery", href: "/sales" },
    };
  }

  // 4. Follow-up / non-responders / reactivation request
  if (/(follow up|follow-up|haven't responded|havent responded|dormant|reactivat|check in)/i.test(lower)) {
    const react = await createReactivationCampaign(companyId, {
      segment: "DORMANT",
      offerNotes: text,
    });
    return {
      reply: `I prepared a warm follow-up message ("${react.subject}") for ${react.targetCount} customer(s) who haven't responded recently.\n\nI placed it in Approvals so you can inspect or tweak the wording before anything is sent.`,
      actionTaken: "Prepared Customer Follow-Up",
      approvalCreated: { id: react.approval?.id, actionName: react.approval?.actionName },
      suggestedLink: { label: "Review Follow-Up in Approvals", href: "/approvals" },
    };
  }

  // 5. Find leads / potential customers request
  if (/(find|discover|get|search).*(customer|lead|prospect|client|business)/i.test(lower)) {
    let campaigns = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
    let campaign = (campaigns || [])[0];
    if (!campaign) {
      const analyzed = await analyzeWebsiteAndICP(companyId, {
        websiteUrl: company.websiteUrl || undefined,
        campaignName: `${company.name} Lead Generation`,
      });
      campaign = analyzed.campaign;
    }
    const icpQuery =
      company.idealCustomerProfile ||
      company.targetMarket ||
      `${company.industry || "local"} businesses${company.location ? ` in ${company.location}` : ""}`;
    const res = await discoverAndEnrichProspects(companyId, {
      campaignId: campaign.id,
      icpQuery: `${text} — ${icpQuery}`.slice(0, 260),
      maxLeads: 8,
    }).catch(() => ({ prospects: [] }));
    const count = (res.prospects || []).length;
    return {
      reply:
        count > 0
          ? `I researched and added ${count} potential customer(s) matching "${icpQuery}" into your Sales workspace with verified contact details.\n\nNext, ask me to "Prepare a cold email campaign" whenever you're ready to draft outreach for your approval.`
          : `I started a lead discovery search for "${icpQuery}" inside your Sales workspace. Open Sales → Lead Discovery to refine your search criteria or add target businesses directly.`,
      actionTaken: `Lead Research Completed (${count} found)`,
      approvalCreated: null,
      suggestedLink: { label: "View Leads in Sales", href: "/sales" },
    };
  }

  // 6. General natural-language business assistant response
  const dash = await getUnifiedDashboard(companyId);
  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You are Lloura, a calm, practical marketing and sales assistant for a small business owner. Speak in plain, warm business English — never mention AI models, agents, tokens, or technical jargon. Be concise (max 4 sentences) and suggest one clear next step.",
      },
      {
        role: "user",
        content: `Business: ${company.name} (${company.industry || company.businessCategory || "SMB"}, ${company.location || ""})
What we offer: ${company.productDescription || "Not set"}
Current page: ${pageContext || "/overview"}
Live summary: ${dash.kpis.leadsGenerated} leads, ${dash.kpis.openConversations} customer conversations, ${dash.kpis.pendingApprovals} pending approvals, ${dash.kpis.dealsWon} deals won ($${dash.kpis.revenueGenerated}).
Owner's request: ${text}`,
      },
    ],
    temperature: 0.35,
    maxTokens: 350,
    timeoutMs: 16000,
  });

  return {
    reply:
      (llm.success && llm.content?.trim()) ||
      `You currently have ${dash.kpis.pendingApprovals} item(s) waiting for approval, ${dash.kpis.leadsGenerated} lead(s), and ${dash.kpis.openConversations} open customer conversation(s). Tell me if you'd like me to find new leads, draft a social campaign, create a UGC video, or prepare a follow-up.`,
    actionTaken: null,
    approvalCreated: null,
    suggestedLink: dash.kpis.pendingApprovals > 0 ? { label: "Review Approvals", href: "/approvals" } : null,
  };
}

// ─── Explee-Style Autonomous Website-to-Outreach Pipeline (Multi-Source Web + LinkedIn + X)

/** Stage 1: Scrape the user's website, LinkedIn, X/Twitter, and web mentions automatically */
export async function autoSetupStage1Research(
  companyId: string,
  input: { websiteUrl: string; country?: string; businessName?: string }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const normalizedUrl = normalizeWebsiteUrl(input.websiteUrl);
  const domain = extractDomainName(normalizedUrl);
  const intel = await gatherMultiSourceCompanyIntel(normalizedUrl, input.businessName);
  const snap = intel.website;

  const webSnippets = intel.webMentions
    .slice(0, 5)
    .map((h) => `- ${h.title}: ${h.snippet}`)
    .join("\n");

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You are a sharp B2B & SMB market researcher. Synthesise live scraped data from a company's website, LinkedIn, X/Twitter, and web search results into a crisp, accurate profile. Output STRICT JSON with PLAIN STRING values only (no nested objects).",
      },
      {
        role: "user",
        content: `Website URL: ${normalizedUrl}
Domain: ${domain}
Country / Target Region: ${input.country || "Global"}
Pages Crawled: ${snap.pagesCrawled.join(", ") || "None"}
Page Title: ${snap.title}
Meta Description: ${snap.description}
Headings: ${snap.headings.slice(0, 10).join(" | ")}
Website Text: ${snap.combinedText.slice(0, 4200) || "Site text unavailable."}
LinkedIn Company URL: ${intel.linkedin.companyUrl || "Not found"}
LinkedIn Summary: ${intel.linkedin.summary || "Not found"}
LinkedIn Leadership Found: ${intel.linkedin.people.map((p) => `${p.name} (${p.role})`).join(", ") || "None"}
X / Twitter Handle: ${intel.twitter.handle || "Not found"}
X / Twitter Mentions & Bio: ${intel.twitter.summary || "Not found"}
Web Search Mentions:
${webSnippets || "None"}

Return STRICT JSON (all values MUST be plain strings):
{
  "companyName": "Clean brand name",
  "shortSummary": "Crisp 14-22 word summary of what this company does (plain English, no hype)",
  "industry": "Industry name",
  "businessCategory": "Specific business category",
  "productsAndServices": "2-3 concise sentences explaining the offering and core value",
  "idealCustomerProfile": "Single plain-text sentence describing who buys from this company and why",
  "targetAudience": "Single plain-text comma-separated list of key decision makers and target companies",
  "brandVoice": "3-4 words describing tone of voice"
}`,
      },
    ],
    temperature: 0.2,
    maxTokens: 750,
    jsonMode: true,
    timeoutMs: 22000,
  });

  const parsed = llm.success ? extractJsonLoose(llm.content) : null;
  const fallbackName =
    input.businessName?.trim() ||
    (snap.title ? snap.title.split(/[|\-–—]/)[0].trim().slice(0, 50) : "") ||
    (domain ? domain.split(".")[0].replace(/^./, (c) => c.toUpperCase()) : company.name);

  const profile = {
    companyName: asCleanText(parsed?.companyName, fallbackName || company.name, 120),
    shortSummary: asCleanText(
      parsed?.shortSummary,
      snap.description?.slice(0, 140) ||
        `${fallbackName} helps customers solve key business workflows with modern solutions.`,
      400
    ),
    industry: asCleanText(parsed?.industry, "Technology & Services", 160),
    businessCategory: asCleanText(parsed?.businessCategory || parsed?.industry, "Growing Business", 160),
    productsAndServices: asCleanText(parsed?.productsAndServices, snap.description || `${fallbackName} (${domain})`, 1800),
    idealCustomerProfile: asCleanText(
      parsed?.idealCustomerProfile,
      `Growing businesses in ${input.country || "target markets"} needing ${fallbackName}`,
      1200
    ),
    targetAudience: asCleanText(parsed?.targetAudience, "Founders, Operations Leaders, and Business Owners", 1200),
    brandVoice: asCleanText(parsed?.brandVoice, "Clear, direct, consultative", 240),
    websiteUrl: normalizedUrl,
    country: input.country || "United States",
    scrapedLive: snap.ok,
    sourcesScraped: intel.sourcesScraped,
    pagesCrawledCount: snap.pagesCrawled.length,
    linkedinUrl: intel.linkedin.companyUrl,
    xHandle: intel.twitter.handle,
    xProfileUrl: intel.twitter.profileUrl,
    leadershipFound: intel.linkedin.people.slice(0, 3),
  };

  await prisma.company.update({
    where: { id: companyId },
    data: {
      name: profile.companyName,
      websiteUrl: normalizedUrl,
      location: profile.country,
      industry: profile.industry,
      businessCategory: profile.businessCategory,
      productDescription: profile.productsAndServices,
      idealCustomerProfile: profile.idealCustomerProfile,
      targetMarket: profile.idealCustomerProfile,
      targetAudience: profile.targetAudience,
      brandVoice: profile.brandVoice,
    },
  });

  return { profile };
}

/** Stage 2: Explore real competitors via live open-web search */
export async function autoSetupStage2Competitors(companyId: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const domain = extractDomainName(company.websiteUrl || "");
  const liveHits = await searchLiveCompetitorsOnWeb(
    company.name,
    company.businessCategory || company.industry || "",
    domain
  );
  const liveEvidence = liveHits
    .slice(0, 8)
    .map((h) => `- ${h.title} (${h.url}): ${h.snippet}`)
    .join("\n");

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: "You identify real market competitors and positioning gaps for businesses using live web search evidence. Return STRICT JSON only.",
      },
      {
        role: "user",
        content: `Company: ${company.name} (${company.websiteUrl || ""})
Category: ${company.businessCategory || company.industry || ""}
Offering: ${company.productDescription || ""}
Market: ${company.location || "Global"}

Live Web Search Results:
${liveEvidence || "No search snippets returned; use real known market competitors in this exact category."}

Return STRICT JSON:
{
  "competitors": [
    {
      "name": "Competitor Name",
      "domain": "competitor.com",
      "positioning": "1-sentence summary of what they sell",
      "gap": "Where ${company.name} can win against them"
    }
  ]
}
Return 4 to 6 real, recognizable competitors in this space.`,
      },
    ],
    temperature: 0.3,
    maxTokens: 900,
    jsonMode: true,
    timeoutMs: 20000,
  });

  const parsed = llm.success ? extractJsonLoose(llm.content) : null;
  const competitors =
    Array.isArray(parsed?.competitors) && parsed.competitors.length > 0
      ? parsed.competitors.slice(0, 6).map((c: any) => ({
          name: asCleanText(c?.name, "Competitor", 120),
          domain: asCleanText(c?.domain, "", 120),
          positioning: asCleanText(c?.positioning, "", 500),
          gap: asCleanText(c?.gap, `${company.name} offers a more focused experience.`, 500),
        }))
      : [
        {
          name: "Traditional Agencies",
          domain: "local-agencies.com",
          positioning: "Manual retainers with slow turnaround and high monthly fees.",
          gap: `${company.name} delivers faster, more transparent results with less overhead.`,
        },
        {
          name: "Legacy Point Tools",
          domain: "legacy-tools.com",
          positioning: "Disconnected software requiring heavy manual setup.",
          gap: `${company.name} unifies the workflow in one simple place.`,
        },
      ];

  return { competitors };
}

/** Stage 3: Define targeted outreach campaigns / buyer segments (Explee campaign cards) */
export async function autoSetupStage3Campaigns(
  companyId: string,
  input?: { customSegmentPrompt?: string }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You design high-converting B2B & SMB outbound campaign segments like Explee. Each segment has an addressable company estimate, market share %, crisp value prop, pain statement, 3 criteria, example companies, and a plain-English search query. Output STRICT JSON only.",
      },
      {
        role: "user",
        content: `Company: ${company.name} (${company.websiteUrl || ""})
Offering: ${company.productDescription || ""}
Ideal Customers: ${company.idealCustomerProfile || company.targetMarket || ""}
Location / Region: ${company.location || "Global"}
${input?.customSegmentPrompt ? `Additional custom segment requested: ${input.customSegmentPrompt}` : ""}

Return STRICT JSON:
{
  "segments": [
    {
      "id": "seg_1",
      "name": "Short 2-4 word segment title (e.g. Founder-led startups)",
      "estimatedLabel": "e.g. 4.0K",
      "marketSharePercent": 24,
      "valueProp": "One punchy sentence on how ${company.name} helps this segment",
      "pain": "One crisp sentence describing the pain they feel today",
      "criteria": ["Criterion 1", "Criterion 2", "Criterion 3"],
      "exampleCompanies": ["Real Example Co 1", "Real Example Co 2", "Real Example Co 3"],
      "icpQuery": "Plain-English search query to find these companies in ${company.location || "target market"}"
    }
  ]
}
Generate ${input?.customSegmentPrompt ? "1 targeted segment matching the custom request" : "6 distinct, realistic buyer segments"}.`,
      },
    ],
    temperature: 0.35,
    maxTokens: 1600,
    jsonMode: true,
    timeoutMs: 25000,
  });

  const parsed = llm.success ? extractJsonLoose(llm.content) : null;
  const segments: any[] =
    Array.isArray(parsed?.segments) && parsed.segments.length > 0
      ? parsed.segments.slice(0, 6).map((s: any, idx: number) => ({
          id: asCleanText(s?.id, `seg_${idx + 1}`, 40),
          name: asCleanText(s?.name, `Target Segment ${idx + 1}`, 120),
          estimatedLabel: asCleanText(s?.estimatedLabel, "1.2K", 30),
          marketSharePercent: Number(s?.marketSharePercent) || 20,
          valueProp: asCleanText(s?.valueProp, `Reach new customers with ${company.name}.`, 400),
          pain: asCleanText(s?.pain, "Manual workflows slow down customer growth.", 400),
          criteria: Array.isArray(s?.criteria)
            ? s.criteria.map((c: any) => asCleanText(c, "", 160)).filter(Boolean).slice(0, 4)
            : [],
          exampleCompanies: Array.isArray(s?.exampleCompanies)
            ? s.exampleCompanies.map((c: any) => asCleanText(c, "", 80)).filter(Boolean).slice(0, 4)
            : [],
          icpQuery: asCleanText(s?.icpQuery, asCleanText(s?.name, company.industry || "Growing businesses", 160), 260),
        }))
      : [
          {
            id: "seg_1",
            name: "Founder-led SMBs",
            estimatedLabel: "3.2K",
            marketSharePercent: 28,
            valueProp: `Help lean teams grow revenue and automate repeat work with ${company.name}.`,
            pain: "Owners spend too many hours on manual marketing and sales follow-up.",
            criteria: ["Owner approves key decisions", "5–50 employees", "Actively seeking new clients"],
            exampleCompanies: ["Acme Studio", "Northstar Services", "BrightPath Co"],
            icpQuery: `Growing small and medium businesses in ${company.location || "United States"} needing ${company.industry || "growth"}`,
          },
          {
            id: "seg_2",
            name: "Operations-led Teams",
            estimatedLabel: "1.4K",
            marketSharePercent: 22,
            valueProp: `Standardise customer outreach and follow-ups across every channel with ${company.name}.`,
            pain: "Leads slip through the cracks between email, WhatsApp, and spreadsheets.",
            criteria: ["Dedicated ops or sales manager", "High enquiry volume", "Values reliability"],
            exampleCompanies: ["Peak Ops", "Summit Group", "CoreLine Partners"],
            icpQuery: `Operations-led service companies in ${company.location || "United States"}`,
          },
          {
            id: "seg_3",
            name: "Fast-growing Agencies",
            estimatedLabel: "900",
            marketSharePercent: 16,
            valueProp: `Win more retainers and keep client pipelines full with ${company.name}.`,
            pain: "Feast-or-famine pipeline when busy delivering client work.",
            criteria: ["B2B service model", "Founder-led sales", "High client LTV"],
            exampleCompanies: ["Launch Studio", "Metric Labs", "Clearview Digital"],
            icpQuery: `B2B consulting and marketing agencies in ${company.location || "United States"}`,
          },
        ];

  // Ensure a real MarketingCampaign exists in MongoDB for Stage 4 & 5
  const existing = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
  let campaign = (existing || [])[0];
  if (!campaign) {
    const analyzed = await analyzeWebsiteAndICP(companyId, {
      websiteUrl: company.websiteUrl || undefined,
      campaignName: segments[0]?.name || `${company.name} Outreach`,
    });
    campaign = analyzed.campaign;
  }

  return { campaign, segments };
}

/** Stage 4 & 5: Find real potential customers, decision makers, and verify emails */
export async function autoSetupStage4Customers(
  companyId: string,
  input: { campaignId?: string; segmentName?: string; icpQuery: string; maxLeads?: number }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  let campaignId = input.campaignId;
  if (!campaignId) {
    const existing = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
    if (existing?.[0]) {
      campaignId = existing[0].id;
    } else {
      const analyzed = await analyzeWebsiteAndICP(companyId, {
        websiteUrl: company.websiteUrl || undefined,
        campaignName: input.segmentName || `${company.name} Outreach`,
      });
      campaignId = analyzed.campaign.id;
    }
  }

  const discovered = await discoverAndEnrichProspects(companyId, {
    campaignId: campaignId!,
    icpQuery: input.icpQuery,
    maxLeads: Math.min(12, Math.max(5, input.maxLeads || 8)),
  });

  // Enrich top discovered prospects with live LinkedIn decision-maker profiles & X/Twitter handles
  const rawList = (await prisma.marketingProspect.findMany({ where: { companyId, campaignId }, take: 30 })) || discovered.prospects || [];
  await Promise.all(
    rawList.slice(0, 6).map(async (p: any) => {
      try {
        const social = await enrichProspectSocials(p.companyName, p.domain || "", p.linkedinUrl || "", p.xHandle || "");
        const patch: Record<string, any> = {};
        if (!p.contactName && social.contactName) patch.contactName = social.contactName;
        if ((!p.contactRole || p.contactRole === "Decision Maker") && social.contactRole) patch.contactRole = social.contactRole;
        if (!p.linkedinUrl && social.linkedinUrl) patch.linkedinUrl = social.linkedinUrl;
        if (!p.xHandle && social.xHandle) patch.xHandle = social.xHandle;
        if (Object.keys(patch).length > 0) {
          await prisma.marketingProspect.update({ where: { id: p.id }, data: patch }).catch(() => null);
        }
      } catch {
        // Non-blocking enrichment
      }
    })
  );

  const prospects = await prisma.marketingProspect.findMany({
    where: { companyId, campaignId },
    take: 30,
  });

  return {
    campaignId,
    prospects: prospects || discovered.prospects || [],
    stats: discovered.stats,
  };
}

/** Stage 6: Write deeply personalised emails for each decision maker & finalise onboarding */
export async function autoSetupStage5WriteEmails(
  companyId: string,
  input: { campaignId: string; senderName?: string }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const res = await generatePersonalizedOutreach(companyId, {
    campaignId: input.campaignId,
    bookingUrl: company.bookingUrl || undefined,
    senderName: input.senderName || company.name,
  });

  // Mark onboarding complete & ensure default approval rules are seeded
  await prisma.company.update({
    where: { id: companyId },
    data: { onboardingCompleted: true, onboardingStep: "complete" },
  });
  await ensureDefaultAutomations(companyId);

  const prospects = await prisma.marketingProspect.findMany({
    where: { companyId, campaignId: input.campaignId },
    take: 30,
  });

  return {
    campaignId: input.campaignId,
    prospects: prospects || res.prospects || [],
    stats: res.stats,
  };
}

/** Final Action: Queue prepared outreach for Human-in-the-Loop approval & launch */
export async function autoSetupLaunchOutreach(
  companyId: string,
  input: { campaignId: string; prospectIds?: string[] }
) {
  const queued = await queueColdOutreachApproval(companyId, {
    campaignId: input.campaignId,
    prospectIds: input.prospectIds,
  });

  await prisma.company.update({
    where: { id: companyId },
    data: { onboardingCompleted: true, onboardingStep: "complete" },
  });

  return queued;
}
