/**
 * Lloura Core Intelligence, Unified Dashboard, Human-in-the-Loop Approvals Executor,
 * Automations Engine & Cross-Division Revenue Analytics.
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";
import { executeCampaignAction } from "../marketing/marketing.service";
import { generateWeeklyContentStrategy, publishContentItemNow, runMarketResearch, trackAnalyticsAndStudyAlgorithm } from "../studio/content-engine.service";
import { executeApprovedVoiceCall } from "./acquisition.service";
import { dispatchApprovedQuote } from "./sales.service";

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

export async function resolveApprovalAndExecute(
  companyId: string,
  approvalId: string,
  userId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string
) {
  const approval = await prisma.approvalRequest.findUnique({ where: { id: approvalId } });
  if (!approval || String(approval.companyId) !== String(companyId)) {
    throw new Error("Approval request not found");
  }
  if (approval.status !== "PENDING") {
    return { approval, executionResult: { alreadyResolved: true } };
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
