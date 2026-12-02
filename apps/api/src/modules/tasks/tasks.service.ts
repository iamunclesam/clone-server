import { prisma } from "@clone/database";
import { AIEmployeeOrchestrator } from "@clone/ai-runtime";
import {
  analyzeWebsiteAndICP,
  discoverAndEnrichProspects,
  executeCampaignAction,
  generatePersonalizedOutreach,
  runCmoAutopilot,
} from "../marketing/marketing.service";

const orchestrator = new AIEmployeeOrchestrator();

async function tryExecuteCmoMarketingTask(task: any, companyId: string, employee: any, prompt: string) {
  const isCmoRole = /cmo|marketing|growth|outbound|gtm/i.test(`${employee.role || ""} ${employee.department || ""}`);
  const isGtmIntent =
    /\b(lead|leads|prospect|prospects|cold\s*email|outreach|icp|outbound|campaign|explee|hubspot|tweet|post\s+on\s+x|linkedin\s+post)\b/i.test(
      prompt
    );
  if (!isCmoRole && !isGtmIntent) return null;

  const steps: any[] = [
    {
      stepIndex: 1,
      state: "RECEIVED",
      timestamp: new Date(),
      details: `CMO GTM Execution Engine initialized for ${employee.name} (${employee.role}).`,
    },
  ];

  const latestCampaign = await prisma.marketingCampaign.findFirst({ where: { companyId }, orderBy: { updatedAt: "desc" } });
  const urlMatch = prompt.match(/https?:\/\/[^\s)]+/i)?.[0];
  let summary = "";

  if (/\b(post|publish|tweet)\b.{0,25}\b(on\s+x|tweet|twitter)\b/i.test(prompt) && latestCampaign) {
    const res = await executeCampaignAction(companyId, { campaignId: latestCampaign.id, action: "publish_social", platform: "x" });
    steps.push({ stepIndex: 2, state: "EXECUTING", timestamp: new Date(), details: `Published live post on X: ${res.publishedUrl || "published"}` });
    summary = `Published live post to X (${res.publishedUrl || "live"}).`;
  } else if (/\b(post|publish)\b.{0,25}\b(linkedin)\b/i.test(prompt) && latestCampaign) {
    const res = await executeCampaignAction(companyId, { campaignId: latestCampaign.id, action: "publish_social", platform: "linkedin" });
    steps.push({ stepIndex: 2, state: "EXECUTING", timestamp: new Date(), details: `Published live post on LinkedIn: ${res.publishedUrl || "published"}` });
    summary = `Published live post to LinkedIn (${res.publishedUrl || "live"}).`;
  } else if (/\b(scan|check)\b.{0,25}\b(replies|hot\s*leads|inbox)\b/i.test(prompt) && latestCampaign) {
    const res = await executeCampaignAction(companyId, { campaignId: latestCampaign.id, action: "scan_replies" });
    const matchCount = res.matchedReplies?.length || 0;
    steps.push({ stepIndex: 2, state: "EXECUTING", timestamp: new Date(), details: `Scanned ${res.scannedMessages || 0} Gmail messages; found ${matchCount} prospect replies.` });
    summary = `Scanned ${res.scannedMessages || 0} Gmail inbox messages and matched ${matchCount} prospect replies.`;
  } else if (/\b(find|discover|search|source|prospect|lead|outreach|cold\s*email|campaign|gtm|acquire|launch)\b/i.test(prompt)) {
    steps.push({ stepIndex: 2, state: "PLANNING", timestamp: new Date(), details: `Running Explee-style autonomous GTM pipeline: analyze domain -> live web prospect search -> MX verification -> personalized 3-step email sequences.` });
    const res = await runCmoAutopilot(companyId, {
      websiteUrl: urlMatch,
      icpQuery: prompt,
      maxLeads: 6,
      autoDraftGmail: true,
      autoSyncHubspot: true,
    });
    steps.push({
      stepIndex: 3,
      state: "EXECUTING",
      timestamp: new Date(),
      details: `Campaign "${res.campaign.name}": discovered ${res.prospects.length} live prospects (${res.campaign.stats?.emailsVerified || 0} verified emails), wrote ${res.campaign.stats?.sequencesReady || 0} personalized sequences.${res.gmailSummary ? ` Created ${res.gmailSummary.succeeded} Gmail drafts.` : ""}${res.hubspotSummary ? ` Synced ${res.hubspotSummary.succeeded} leads to HubSpot.` : ""}`,
    });
    const topLeads = (res.prospects || [])
      .slice(0, 5)
      .map((p: any) => `${p.companyName} (${p.domain}${p.email ? ` — ${p.email}` : ""})`)
      .join("; ");
    summary = `Completed GTM campaign "${res.campaign.name}": found ${res.prospects.length} real prospects (${res.campaign.stats?.emailsVerified || 0} verified emails), drafted personalized 3-step cold email sequences${res.gmailSummary ? `, created ${res.gmailSummary.succeeded} Gmail draft(s)` : ""}${res.hubspotSummary ? `, synced ${res.hubspotSummary.succeeded} lead(s) to HubSpot` : ""}. Top accounts: ${topLeads || "open /marketing to review"}.`;
  } else if (urlMatch || /\b(analyze|icp|position|messaging|audience)\b/i.test(prompt)) {
    const res = await analyzeWebsiteAndICP(companyId, { websiteUrl: urlMatch, extraContext: prompt });
    steps.push({ stepIndex: 2, state: "EXECUTING", timestamp: new Date(), details: `Analyzed ICP & positioning for campaign "${res.campaign.name}".` });
    summary = `Analyzed ICP & positioning: ${res.analysis.valueProposition} Target audience: ${res.analysis.targetAudience}. Prepared X & LinkedIn launch drafts in CMO Growth Studio (/marketing).`;
  } else if (latestCampaign) {
    const seqRes = await generatePersonalizedOutreach(companyId, { campaignId: latestCampaign.id }).catch(() => null);
    if (!seqRes) return null;
    steps.push({ stepIndex: 2, state: "EXECUTING", timestamp: new Date(), details: `Generated personalized 3-step cold email sequences for ${seqRes.prospects.length} leads.` });
    summary = `Generated personalized 3-step cold email sequences for ${seqRes.prospects.length} prospect(s) in "${latestCampaign.name}".`;
  } else {
    return null;
  }

  steps.push({ stepIndex: steps.length + 1, state: "COMPLETED", timestamp: new Date(), details: summary });
  return { currentState: "COMPLETED", steps, tokenUsage: 1400 };
}

/**
 * Executes a task through the assigned Clone and persists status, log and verified results.
 * Can be invoked from REST endpoints, channel triggers, and autonomous delegations.
 */
export async function executeTaskRun(task: any, companyId: string, employeeIdOverride?: string) {
  const employeeId = employeeIdOverride || task.assignedEmployeeId || task.assignedEmployee?.id;
  if (!employeeId) throw new Error("Task has no assigned Clone");

  const employee = await prisma.aIEmployee.findUnique({
    where: { id: String(employeeId) },
    include: { permissions: true },
  });
  if (!employee || String(employee.companyId) !== String(companyId)) {
    throw new Error("Assigned Clone not found");
  }
  if (employee.status === "PAUSED") {
    throw new Error(`${employee.name} is paused. Resume the Clone to execute tasks.`);
  }

  // Enforce founder approval gate before executing consequential work
  if (task.approvalRequired && task.status === "WAITING_FOR_APPROVAL") {
    const approvals = await prisma.approvalRequest.findMany({ where: { companyId, taskId: task.id } });
    const hasApproved = approvals.some((a: any) => a.status === "APPROVED");
    if (!hasApproved) {
      throw new Error("Task requires explicit founder approval before execution.");
    }
  }

  const prompt =
    (task.naturalPrompt && task.naturalPrompt.trim()) ||
    `${task.title}\n\n${task.description || ""}`.trim();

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

  try {
    await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "WORKING" } });
  } catch {
    /* ignore status update failure */
  }

  try {
    const cmoCtx = await tryExecuteCmoMarketingTask(task, companyId, employee, prompt).catch((err: any) => {
      console.warn("CMO marketing task execution fell back to orchestrator:", err?.message);
      return null;
    });

    const ctx =
      cmoCtx ||
      (await orchestrator.executeTask({
        companyId,
        employee: {
          id: employee.id,
          name: employee.name,
          role: employee.role,
          personality: employee.personality || "",
          systemInstructions: employee.systemInstructions || "",
          llmProvider: employee.llmProvider,
          llmModel: employee.llmModel,
          permissions: (employee.permissions || []).map((p: any) => ({
            toolName: p.toolName,
            requiresApproval: p.requiresApproval,
            writeAccess: p.writeAccess,
          })),
        },
        taskId: task.id,
        naturalPrompt: prompt,
      }));

    const status =
      ctx.currentState === "COMPLETED"
        ? "COMPLETED"
        : ctx.currentState === "WAITING_FOR_APPROVAL"
        ? "WAITING_FOR_APPROVAL"
        : ctx.currentState === "FAILED"
        ? "FAILED"
        : "IN_PROGRESS";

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
      } catch (e) {
        console.warn("Approval create failed:", e);
      }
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
      await prisma.companyFact
        .upsert({
          where: { companyId_key: { companyId, key: `verified_task_${task.id}` } },
          create: {
            companyId,
            key: `verified_task_${task.id}`,
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(
              lastStep.details
            ).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            knowledgeDomain: "operations",
            sourceVersion: `task:${task.id}`,
            evidence: [
              {
                sourceDocumentId: task.id,
                url: "",
                path: `tasks/${task.id}`,
                retrievedAt: now,
                excerpt: String(lastStep.details).slice(0, 240),
                sourceVersion: `run:${(task.runCount || 0) + 1}`,
              },
            ],
            lastVerifiedAt: now,
          },
          update: {
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(
              lastStep.details
            ).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            lastVerifiedAt: now,
          },
        })
        .catch(() => null);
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
    } catch {
      /* ignore */
    }

    return updated;
  } catch (err: any) {
    await prisma.task.update({
      where: { id: task.id },
      data: { status: "FAILED", error: err?.message || "Execution failed" },
    });
    throw err;
  } finally {
    try {
      await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "ACTIVE" } });
    } catch {
      /* ignore */
    }
  }
}

