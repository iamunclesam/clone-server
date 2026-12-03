/**
 * Phase 4 — Compliant AI Email Outreach, Follow-up Scheduling & Suppression Engine
 *
 * Implements:
 *   - Suppression & one-click HMAC-signed unsubscribe management (NEVER sends to suppressed contacts)
 *   - Personalised 3-step outreach sequences grounded in each lead's website audit & buying signals
 *   - Mandatory Human-in-the-Loop approval before initial campaign outreach
 *   - Real Gmail sending + follow-up scheduling + real reply scanning + campaign metrics
 */

import crypto from "crypto";
import { prisma } from "@clone/database";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";
import { executeCampaignAction, generatePersonalizedOutreach } from "../marketing/marketing.service";

function getUnsubscribeSecret(): string {
  return process.env.JWT_SECRET || process.env.SESSION_SECRET || "lloura-unsubscribe-hmac-secret";
}

export function signUnsubscribeToken(companyId: string, email: string): string {
  return crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(`${companyId}:${email.toLowerCase().trim()}`)
    .digest("hex")
    .slice(0, 32);
}

export function buildUnsubscribeLink(companyId: string, email: string): string {
  const apiBase = (process.env.API_URL || "https://clone-server-9h5j.onrender.com").replace(/\/+$/, "");
  const sig = signUnsubscribeToken(companyId, email);
  return `${apiBase}/api/v1/public/unsubscribe?companyId=${encodeURIComponent(companyId)}&email=${encodeURIComponent(email)}&sig=${encodeURIComponent(sig)}`;
}

export async function processPublicUnsubscribe(companyId: string, email: string, sig: string): Promise<boolean> {
  const cleanEmail = String(email || "").toLowerCase().trim();
  if (!companyId || !cleanEmail || !sig) return false;
  const expected = signUnsubscribeToken(companyId, cleanEmail);
  if (sig !== expected) return false;

  await prisma.suppressionEntry.upsert({
    where: { companyId_email: { companyId, email: cleanEmail } },
    create: { companyId, email: cleanEmail, reason: "UNSUBSCRIBED", source: "one_click_unsubscribe" },
    update: { reason: "UNSUBSCRIBED", source: "one_click_unsubscribe" },
  });

  // Mark any matching prospects SKIPPED and stop future follow-ups
  const matching = (await prisma.marketingProspect.findMany({ where: { companyId }, take: 300 })) || [];
  for (const p of matching) {
    if (String(p.email || "").toLowerCase().trim() === cleanEmail) {
      await prisma.marketingProspect
        .update({ where: { id: p.id }, data: { outreachStatus: "SKIPPED", leadStatus: "ARCHIVED", nextFollowUpAt: null } })
        .catch(() => null);
    }
  }
  return true;
}

export async function isEmailSuppressed(companyId: string, email: string): Promise<boolean> {
  if (!email) return false;
  const hit = await prisma.suppressionEntry.findFirst({
    where: { companyId, email: email.toLowerCase().trim() },
  });
  return Boolean(hit);
}

export async function listSuppressionList(companyId: string) {
  return (await prisma.suppressionEntry.findMany({ where: { companyId }, take: 200 })) || [];
}

export async function addManualSuppression(companyId: string, email: string, reason = "MANUAL") {
  const cleanEmail = String(email || "").toLowerCase().trim();
  if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Provide a valid email address.");
  return prisma.suppressionEntry.upsert({
    where: { companyId_email: { companyId, email: cleanEmail } },
    create: { companyId, email: cleanEmail, reason, source: "manual" },
    update: { reason, source: "manual" },
  });
}

export async function removeSuppressionEntry(companyId: string, entryId: string) {
  return prisma.suppressionEntry.delete({ where: { id: entryId } });
}

/** Create personalised 3-step email campaign from selected leads and queue for Human Approval */
export async function prepareCompliantOutreachCampaign(
  companyId: string,
  input: { leadIds: string[]; senderName?: string; bookingUrl?: string; campaignName?: string }
) {
  const [company, allLeads, suppressed] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.marketingProspect.findMany({ where: { companyId }, take: 300 }),
    listSuppressionList(companyId),
  ]);
  if (!company) throw new Error("Company not found");

  const suppressedSet = new Set(suppressed.map((s: any) => String(s.email || "").toLowerCase().trim()));
  const chosen = (allLeads || []).filter((l: any) => input.leadIds.includes(l.id));
  if (chosen.length === 0) throw new Error("Select at least one lead.");

  const eligible = chosen.filter((l: any) => l.email && !suppressedSet.has(String(l.email).toLowerCase().trim()));
  const skippedSuppressed = chosen.filter((l: any) => l.email && suppressedSet.has(String(l.email).toLowerCase().trim())).length;
  const skippedNoEmail = chosen.filter((l: any) => !l.email).length;

  if (eligible.length === 0) {
    throw new Error(
      skippedSuppressed > 0
        ? "All selected leads with emails are on your suppression/unsubscribe list."
        : "None of the selected leads have a publicly listed or verified email address."
    );
  }

  const campaignId = String(eligible[0].campaignId);
  await generatePersonalizedOutreach(companyId, {
    campaignId,
    prospectIds: eligible.map((l: any) => l.id),
    senderName: input.senderName || company.name,
    bookingUrl: input.bookingUrl || company.bookingUrl || undefined,
  });

  // Append compliant one-click unsubscribe footer to generated steps
  const refreshed = (await prisma.marketingProspect.findMany({ where: { companyId, campaignId }, take: 300 })) || [];
  const eligibleIds = new Set(eligible.map((e: any) => e.id));
  const previews: Array<{ company: string; email: string; subject: string }> = [];

  for (const p of refreshed) {
    if (!eligibleIds.has(p.id) || !Array.isArray(p.emailSequence) || p.emailSequence.length === 0) continue;
    const unsubUrl = buildUnsubscribeLink(companyId, p.email);
    const updatedSeq = p.emailSequence.map((step: any) => {
      const bodyStr = String(step.body || "");
      if (bodyStr.includes("/public/unsubscribe")) return step;
      return {
        ...step,
        body: `${bodyStr.trim()}\n\n---\nDon't want emails like this? Unsubscribe in one click: ${unsubUrl}`,
      };
    });
    await prisma.marketingProspect.update({ where: { id: p.id }, data: { emailSequence: updatedSeq } }).catch(() => null);
    previews.push({ company: p.companyName, email: p.email, subject: updatedSeq[0]?.subject || "" });
  }

  const approval = await prisma.approvalRequest.create({
    data: {
      companyId,
      actionName: `Send Outreach Campaign${input.campaignName ? ` "${input.campaignName}"` : ""} (${previews.length} leads)`,
      toolName: "lloura.send_outreach_campaign",
      proposedParams: JSON.stringify({
        campaignId,
        prospectIds: eligible.map((e: any) => e.id),
        recipientCount: previews.length,
        previews: previews.slice(0, 6),
        includesUnsubscribeLink: true,
      }),
      riskLevel: "HIGH",
      riskReason: "Human approval required before sending initial outreach emails. Suppressed contacts were automatically excluded.",
      status: "PENDING",
    },
  });

  return {
    approval,
    campaignId,
    recipientCount: previews.length,
    skippedNoEmail,
    skippedSuppressed,
  };
}

/** Send due follow-up steps (Step 2 / Step 3) safely via connected Gmail, respecting suppression & replies */
export async function runDueFollowUpEmails(companyId: string) {
  const [allLeads, suppressed, accounts] = await Promise.all([
    prisma.marketingProspect.findMany({ where: { companyId }, take: 300 }),
    listSuppressionList(companyId),
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
  ]);

  const gmailAcc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === "gmail");
  if (!gmailAcc) throw new Error("Connect Gmail in Settings → Connected Channels to send follow-ups.");

  const accessToken = decryptToken(gmailAcc.encryptedToken || "");
  const refreshToken = gmailAcc.refreshToken ? decryptToken(gmailAcc.refreshToken) : "";
  const provider = IntegrationRegistry.getInstance().getProvider("gmail")!;
  const suppressedSet = new Set(suppressed.map((s: any) => String(s.email || "").toLowerCase().trim()));
  const now = Date.now();

  let sentCount = 0;
  let skippedCount = 0;

  for (const p of allLeads || []) {
    if (p.outreachStatus !== "SENT" || !p.email) continue;
    if (suppressedSet.has(String(p.email).toLowerCase().trim())) {
      skippedCount += 1;
      continue;
    }
    const nextStepIdx = Number(p.currentSequenceStep || 1);
    const seq: any[] = Array.isArray(p.emailSequence) ? p.emailSequence : [];
    const step = seq[nextStepIdx];
    if (!step) continue;
    if (p.nextFollowUpAt && new Date(p.nextFollowUpAt).getTime() > now) continue;

    const res = await provider
      .executeTool({
        connectionId: gmailAcc.id,
        toolName: "gmail.send_message",
        arguments: { accessToken, refreshToken, to: p.email, subject: step.subject, body: step.body },
        employeeId: "lloura",
        companyId,
      })
      .catch(() => null);

    if (res?.success) {
      sentCount += 1;
      const hasMore = seq.length > nextStepIdx + 1;
      await prisma.marketingProspect.update({
        where: { id: p.id },
        data: {
          currentSequenceStep: nextStepIdx + 1,
          nextFollowUpAt: hasMore ? new Date(Date.now() + 4 * 24 * 60 * 60 * 1000) : null,
        },
      });
    }
  }

  return { sentCount, skippedCount };
}

/** Real outreach campaign performance dashboard (zero fake numbers) */
export async function getOutreachPerformanceSummary(companyId: string) {
  const [campaigns, leads, suppressed] = await Promise.all([
    prisma.marketingCampaign.findMany({ where: { companyId }, take: 20 }),
    prisma.marketingProspect.findMany({ where: { companyId }, take: 300 }),
    listSuppressionList(companyId),
  ]);

  const list = leads || [];
  const totalLeads = list.length;
  const verifiedEmails = list.filter((l: any) => l.emailStatus === "VERIFIED" || l.emailStatus === "VERIFIED_MX").length;
  const sequencesReady = list.filter((l: any) => Array.isArray(l.emailSequence) && l.emailSequence.length > 0).length;
  const sent = list.filter((l: any) => ["SENT", "REPLIED", "REPLIED_HOT", "BOOKED"].includes(l.outreachStatus)).length;
  const replied = list.filter((l: any) => ["REPLIED", "REPLIED_HOT", "BOOKED"].includes(l.outreachStatus)).length;
  const booked = list.filter((l: any) => l.outreachStatus === "BOOKED").length;
  const dueFollowUps = list.filter(
    (l: any) => l.outreachStatus === "SENT" && Array.isArray(l.emailSequence) && l.emailSequence.length > Number(l.currentSequenceStep || 1)
  ).length;

  return {
    campaigns: campaigns || [],
    metrics: {
      totalLeads,
      verifiedEmails,
      sequencesReady,
      emailsSent: sent,
      repliesReceived: replied,
      replyRatePercent: sent > 0 ? Math.round((replied / sent) * 100) : 0,
      meetingsBooked: booked,
      dueFollowUps,
      suppressedCount: suppressed.length,
    },
    suppressed: suppressed.slice(0, 50),
  };
}

export async function scanCampaignRepliesNow(companyId: string, campaignId: string) {
  return executeCampaignAction(companyId, { campaignId, action: "scan_replies" });
}
