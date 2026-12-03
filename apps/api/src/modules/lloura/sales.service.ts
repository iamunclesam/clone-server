/**
 * Lloura Division 3 — Sales & Conversion Service
 *
 * Covers:
 *   - Unified Inbox (WhatsApp, Email/Gmail, Website Chat) + AI Co-Pilot Replies
 *   - Lead Segmentation & Customer Reactivation Campaigns (Approval-Gated)
 *   - Sales Pipeline & Deal Management
 *   - AI Proposal & Quotation Generator (Approval-Gated for issuing & discounts)
 *   - Payment Tracking & Revenue Recognition
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";

function extractJson(raw: string): any | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {}
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function getConnectedToken(companyId: string, providerId: string) {
  const norm = normalizeProviderId(providerId);
  const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
  const acc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === norm);
  if (!acc) return null;
  const accessToken = decryptToken(acc.encryptedToken || "");
  const refreshToken = acc.refreshToken ? decryptToken(acc.refreshToken) : "";
  if (!accessToken) return null;
  return { acc, accessToken, refreshToken };
}

// ─── 1. Unified Inbox (WhatsApp, Email, Website Chat) + AI Co-Pilot ──────────

export async function draftAiConversationReply(companyId: string, conversationId: string) {
  const [company, conv] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.salesConversation.findUnique({ where: { id: conversationId } }),
  ]);
  if (!company) throw new Error("Company not found");
  if (!conv || String(conv.companyId) !== String(companyId)) throw new Error("Conversation not found");

  const msgs: any[] = Array.isArray(conv.messages) ? conv.messages : [];
  const transcript = msgs
    .slice(-8)
    .map((m) => `${m.sender}: ${m.text}`)
    .join("\n");

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: `You are Lloura, the AI Sales & Customer Support Assistant for ${company.name}.
Brand Voice: ${company.brandVoice || "Warm, clear, helpful, consultative"}.
Product/Service: ${company.productDescription || "N/A"}.
Pricing/Offer Notes: ${company.pricingNotes || "Do not promise unapproved discounts; offer to prepare a tailored quotation."}
Booking URL: ${company.bookingUrl || "(offer to schedule a quick call)"}
Sales Process: ${company.salesProcess || "Qualify needs -> Answer clearly -> Propose next step or booking link."}

Never invent discounts or unavailable features. Output STRICT JSON:
{"suggestedReply":"Ready-to-send crisp reply matching channel tone","intentSummary":"5-10 word summary of customer intent","recommendedSegment":"NEW"|"QUALIFIED"|"HOT"|"CUSTOMER"|"DORMANT"}`,
      },
      {
        role: "user",
        content: `Channel: ${conv.channel}\nContact: ${conv.contactName} (${conv.companyName || conv.contactEmail || conv.contactPhone})\nConversation:\n${transcript || "(New inquiry)"}`,
      },
    ],
    temperature: 0.3,
    maxTokens: 700,
    jsonMode: true,
    timeoutMs: 20000,
  });

  const parsed = llm.success ? extractJson(llm.content) : null;
  const aiSuggestedReply =
    parsed?.suggestedReply ||
    `Hi ${conv.contactName}, thanks for reaching out to ${company.name}! Happy to help — could you share a bit more about what you're looking to achieve so I can recommend the best option?${company.bookingUrl ? ` You can also grab a quick slot here: ${company.bookingUrl}` : ""}`;
  const aiIntentSummary = parsed?.intentSummary || "Inbound customer inquiry";
  const segment = ["NEW", "QUALIFIED", "HOT", "CUSTOMER", "DORMANT"].includes(parsed?.recommendedSegment)
    ? parsed.recommendedSegment
    : conv.segment;

  const updated = await prisma.salesConversation.update({
    where: { id: conv.id },
    data: { aiSuggestedReply, aiIntentSummary, segment, status: "AI_DRAFT_READY" },
  });
  return updated;
}

export async function ingestInboundConversation(
  companyId: string,
  input: {
    channel: "WHATSAPP" | "EMAIL" | "WEBSITE";
    contactName: string;
    contactEmail?: string;
    contactPhone?: string;
    companyName?: string;
    message: string;
    segment?: "NEW" | "QUALIFIED" | "HOT" | "CUSTOMER" | "DORMANT";
  }
) {
  const existing =
    (input.contactEmail
      ? await prisma.salesConversation.findFirst({ where: { companyId, channel: input.channel, contactEmail: input.contactEmail.toLowerCase() } })
      : null) ||
    (input.contactPhone
      ? await prisma.salesConversation.findFirst({ where: { companyId, channel: input.channel, contactPhone: input.contactPhone } })
      : null);

  const msgEntry = {
    id: `m_${Date.now()}`,
    sender: "CUSTOMER",
    text: input.message.trim(),
    timestamp: new Date().toISOString(),
  };

  let conv: any;
  if (existing) {
    const msgs = Array.isArray(existing.messages) ? [...existing.messages, msgEntry] : [msgEntry];
    conv = await prisma.salesConversation.update({
      where: { id: existing.id },
      data: {
        messages: msgs,
        unreadCount: (existing.unreadCount || 0) + 1,
        status: "OPEN",
        lastMessageAt: new Date(),
      },
    });
  } else {
    conv = await prisma.salesConversation.create({
      data: {
        companyId,
        channel: input.channel,
        contactName: input.contactName.trim(),
        contactEmail: (input.contactEmail || "").trim().toLowerCase(),
        contactPhone: (input.contactPhone || "").trim(),
        companyName: (input.companyName || "").trim(),
        segment: input.segment || "NEW",
        status: "OPEN",
        unreadCount: 1,
        messages: [msgEntry],
        lastMessageAt: new Date(),
      },
    });
  }

  // Automatically prepare an AI-drafted reply (Human-in-the-loop: drafted immediately, owner approves/sends)
  return draftAiConversationReply(companyId, conv.id).catch(() => conv);
}

export async function syncGmailIntoUnifiedInbox(companyId: string) {
  const gmailConn = await getConnectedToken(companyId, "gmail");
  if (!gmailConn) throw new Error("Gmail is not connected. Connect Gmail in Integrations to sync email conversations.");

  const provider = IntegrationRegistry.getInstance().getProvider("gmail")!;
  const res = await provider.executeTool({
    connectionId: gmailConn.acc.id,
    toolName: "gmail.read_message",
    arguments: { accessToken: gmailConn.accessToken, refreshToken: gmailConn.refreshToken, query: "in:inbox", maxResults: 8 },
    employeeId: "lloura",
    companyId,
  });
  if (!res?.success) throw new Error(res?.error || "Failed to read Gmail inbox");

  const messages: Array<{ id: string; from: string; subject: string; snippet: string; date: string }> =
    (res.data as any)?.messages || [];
  let synced = 0;

  for (const m of messages.slice(0, 6)) {
    const emailMatch = String(m.from || "").match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = emailMatch ? emailMatch[0].toLowerCase() : "";
    if (!email || /noreply|no-reply|notifications@|mailer-daemon/i.test(email)) continue;

    const namePart = String(m.from || "").replace(/<[^>]+>/g, "").replace(/"/g, "").trim() || email.split("@")[0];
    const existing = await prisma.salesConversation.findFirst({ where: { companyId, channel: "EMAIL", contactEmail: email } });
    if (existing) continue;

    await ingestInboundConversation(companyId, {
      channel: "EMAIL",
      contactName: namePart,
      contactEmail: email,
      companyName: email.split("@")[1]?.split(".")[0] || "",
      message: `[Subject: ${m.subject}]\n${m.snippet}`,
    });
    synced += 1;
  }

  return { synced, scanned: messages.length };
}

export async function sendConversationReply(
  companyId: string,
  conversationId: string,
  input: { text: string; sender?: "OWNER" | "AI"; subject?: string }
) {
  const conv = await prisma.salesConversation.findUnique({ where: { id: conversationId } });
  if (!conv || String(conv.companyId) !== String(companyId)) throw new Error("Conversation not found");

  let deliveryStatus = "LOGGED";
  let externalId = "";

  // Live Email delivery via Gmail when channel is EMAIL
  if (conv.channel === "EMAIL" && conv.contactEmail) {
    const gmailConn = await getConnectedToken(companyId, "gmail");
    if (gmailConn) {
      const provider = IntegrationRegistry.getInstance().getProvider("gmail")!;
      const res = await provider.executeTool({
        connectionId: gmailConn.acc.id,
        toolName: "gmail.send_message",
        arguments: {
          accessToken: gmailConn.accessToken,
          refreshToken: gmailConn.refreshToken,
          to: conv.contactEmail,
          subject: input.subject || `Re: Following up with ${conv.contactName}`,
          body: input.text,
        },
        employeeId: "lloura",
        companyId,
      });
      if (res?.success) {
        deliveryStatus = "SENT_GMAIL";
        externalId = String((res.data as any)?.messageId || "");
      }
    }
  }

  // Live WhatsApp Cloud API delivery when configured
  if (conv.channel === "WHATSAPP" && conv.contactPhone) {
    const waToken = (process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
    const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
    if (waToken && waPhoneId) {
      try {
        const waRes = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(waPhoneId)}/messages`, {
          method: "POST",
          headers: { Authorization: `Bearer ${waToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: conv.contactPhone.replace(/[^0-9]/g, ""),
            type: "text",
            text: { body: input.text },
          }),
        });
        if (waRes.ok) {
          const data: any = await waRes.json();
          deliveryStatus = "SENT_WHATSAPP";
          externalId = String(data?.messages?.[0]?.id || "");
        }
      } catch {}
    }
  }

  const msgs = Array.isArray(conv.messages) ? [...conv.messages] : [];
  msgs.push({
    id: `m_${Date.now()}`,
    sender: input.sender || "OWNER",
    text: input.text.trim(),
    timestamp: new Date().toISOString(),
    deliveryStatus,
    channelMessageId: externalId || undefined,
  });

  const updated = await prisma.salesConversation.update({
    where: { id: conv.id },
    data: {
      messages: msgs,
      status: "WAITING_CUSTOMER",
      unreadCount: 0,
      aiSuggestedReply: "",
      lastMessageAt: new Date(),
    },
  });

  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: input.sender === "AI" ? "Lloura AI" : "Business Owner",
        action: `INBOX_REPLY_${conv.channel}`,
        resource: conv.contactName,
        status: "COMPLETED",
        details: `Replied via ${conv.channel} (${deliveryStatus}): "${input.text.slice(0, 120)}"`,
      },
    })
    .catch(() => null);

  return { conversation: updated, deliveryStatus };
}

// ─── 2. Proposal & Quotation Generator (Human-in-the-Loop Gated!) ────────────

export async function generateSalesQuote(
  companyId: string,
  input: {
    dealId?: string;
    clientName: string;
    clientEmail?: string;
    clientCompany?: string;
    title?: string;
    scopeNotes: string;
    discountPercent?: number;
    taxPercent?: number;
    currency?: string;
    lineItems?: Array<{ description: string; qty: number; unitPrice: number }>;
  }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  let lineItems = Array.isArray(input.lineItems) && input.lineItems.length > 0 ? input.lineItems : [];
  let executiveSummary = "";
  let terms = "Net 14 days. Valid for 30 days from issue date.";
  let title = input.title || `Proposal for ${input.clientCompany || input.clientName}`;

  if (lineItems.length === 0) {
    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        { role: "system", content: "You draft clear, itemized B2B/SMB proposals & quotations. Output STRICT JSON." },
        {
          role: "user",
          content: `Seller: ${company.name} — ${company.productDescription || ""}
Pricing Guidance: ${company.pricingNotes || "Standard SMB SaaS / services pricing"}
Client: ${input.clientName} (${input.clientCompany || "SMB Client"})
Scope / Request: ${input.scopeNotes}

Return STRICT JSON:
{
  "title": "Crisp proposal title",
  "executiveSummary": "2-3 sentence summary of deliverables and expected ROI",
  "lineItems": [{"description":"Item description","qty":1,"unitPrice":1500}],
  "terms": "Clear payment & delivery terms"
}`,
        },
      ],
      temperature: 0.25,
      maxTokens: 1000,
      jsonMode: true,
      timeoutMs: 22000,
    });
    const parsed = llm.success ? extractJson(llm.content) : null;
    if (parsed?.title) title = String(parsed.title).slice(0, 140);
    if (parsed?.executiveSummary) executiveSummary = String(parsed.executiveSummary);
    if (parsed?.terms) terms = String(parsed.terms);
    if (Array.isArray(parsed?.lineItems) && parsed.lineItems.length > 0) {
      lineItems = parsed.lineItems.map((li: any) => ({
        description: String(li.description || "Service Item"),
        qty: Math.max(1, Number(li.qty) || 1),
        unitPrice: Math.max(0, Number(li.unitPrice) || 500),
      }));
    } else {
      lineItems = [{ description: input.scopeNotes.slice(0, 120) || `${company.name} Implementation`, qty: 1, unitPrice: 1500 }];
    }
  }

  const normalizedItems = lineItems.map((li) => ({
    description: li.description,
    qty: Number(li.qty) || 1,
    unitPrice: Number(li.unitPrice) || 0,
    total: Number(((Number(li.qty) || 1) * (Number(li.unitPrice) || 0)).toFixed(2)),
  }));

  const subtotal = Number(normalizedItems.reduce((sum, i) => sum + i.total, 0).toFixed(2));
  const discountPercent = Math.max(0, Math.min(80, Number(input.discountPercent) || 0));
  const discountAmount = Number(((subtotal * discountPercent) / 100).toFixed(2));
  const taxPercent = Math.max(0, Math.min(30, Number(input.taxPercent) || 0));
  const taxable = Math.max(0, subtotal - discountAmount);
  const totalAmount = Number((taxable + (taxable * taxPercent) / 100).toFixed(2));

  const quoteNumber = `Q-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const quote = await prisma.salesQuote.create({
    data: {
      companyId,
      dealId: input.dealId || undefined,
      quoteNumber,
      clientName: input.clientName,
      clientEmail: (input.clientEmail || "").trim().toLowerCase(),
      clientCompany: input.clientCompany || "",
      title,
      executiveSummary: executiveSummary || `Tailored proposal prepared by ${company.name} for ${input.clientCompany || input.clientName}.`,
      lineItems: normalizedItems,
      subtotal,
      discountPercent,
      discountAmount,
      taxPercent,
      totalAmount,
      currency: input.currency || "USD",
      terms,
      validUntil,
      status: "WAITING_APPROVAL",
      paymentStatus: "UNPAID",
    },
  });

  // Human-in-the-loop: Issuing quotations & offering discounts ALWAYS require owner approval!
  const approval = await prisma.approvalRequest.create({
    data: {
      companyId,
      actionName: `Issue Quotation ${quoteNumber} (${quote.currency} ${totalAmount.toLocaleString()}${discountPercent > 0 ? ` · ${discountPercent}% discount` : ""})`,
      toolName: "lloura.issue_quotation",
      proposedParams: JSON.stringify({
        quoteId: quote.id,
        quoteNumber,
        clientName: quote.clientName,
        clientEmail: quote.clientEmail,
        subtotal,
        discountPercent,
        totalAmount,
        currency: quote.currency,
      }),
      riskLevel: discountPercent > 0 ? "HIGH" : "MEDIUM",
      riskReason:
        discountPercent > 0
          ? `Human-in-the-loop policy: issuing quotation ${quoteNumber} with a ${discountPercent}% discount requires explicit owner approval.`
          : `Human-in-the-loop policy: issuing formal quotation ${quoteNumber} (${quote.currency} ${totalAmount.toLocaleString()}) requires owner approval.`,
      status: "PENDING",
    },
  });

  const updated = await prisma.salesQuote.update({
    where: { id: quote.id },
    data: { approvalRequestId: approval.id },
  });

  return { quote: updated, approval };
}

export async function dispatchApprovedQuote(companyId: string, quoteId: string) {
  const [company, quote] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.salesQuote.findUnique({ where: { id: quoteId } }),
  ]);
  if (!company) throw new Error("Company not found");
  if (!quote || String(quote.companyId) !== String(companyId)) throw new Error("Quotation not found");

  let emailed = false;
  if (quote.clientEmail) {
    const gmailConn = await getConnectedToken(companyId, "gmail");
    if (gmailConn) {
      const provider = IntegrationRegistry.getInstance().getProvider("gmail")!;
      const lines = (Array.isArray(quote.lineItems) ? quote.lineItems : [])
        .map((li: any) => `- ${li.description} (x${li.qty}): ${quote.currency} ${Number(li.total || 0).toLocaleString()}`)
        .join("\n");
      const body = [
        `Hi ${quote.clientName},`,
        "",
        `Please find your approved proposal & quotation (${quote.quoteNumber}) from ${company.name}:`,
        "",
        quote.executiveSummary || "",
        "",
        lines,
        "",
        quote.discountPercent > 0 ? `Discount (${quote.discountPercent}%): -${quote.currency} ${quote.discountAmount}` : "",
        `Total: ${quote.currency} ${Number(quote.totalAmount || 0).toLocaleString()}`,
        `Terms: ${quote.terms}`,
        "",
        `Reply to confirm and we will get started right away.`,
        `Best,\n${company.name}`,
      ]
        .filter((l) => l !== undefined)
        .join("\n");

      const res = await provider
        .executeTool({
          connectionId: gmailConn.acc.id,
          toolName: "gmail.send_message",
          arguments: {
            accessToken: gmailConn.accessToken,
            refreshToken: gmailConn.refreshToken,
            to: quote.clientEmail,
            subject: `Proposal & Quotation ${quote.quoteNumber}: ${quote.title}`,
            body,
          },
          employeeId: "lloura",
          companyId,
        })
        .catch(() => null);
      if (res?.success) emailed = true;
    }
  }

  const updated = await prisma.salesQuote.update({
    where: { id: quote.id },
    data: { status: "SENT", sentAt: new Date() },
  });

  if (quote.dealId) {
    await prisma.salesDeal
      .update({
        where: { id: quote.dealId },
        data: { stage: "PROPOSAL_SENT", value: quote.totalAmount, probability: 60, nextStep: `Follow up on quotation ${quote.quoteNumber}` },
      })
      .catch(() => null);
  }

  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: "Lloura Sales",
        action: "QUOTATION_ISSUED",
        resource: `${quote.quoteNumber} — ${quote.clientName}`,
        status: "COMPLETED",
        details: `Issued quotation ${quote.quoteNumber} (${quote.currency} ${quote.totalAmount})${emailed ? ` and emailed to ${quote.clientEmail}` : ""}.`,
      },
    })
    .catch(() => null);

  return { quote: updated, emailed };
}

export async function recordQuotePayment(
  companyId: string,
  quoteId: string,
  input: { paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE"; paidAmount?: number; paymentReference?: string }
) {
  const quote = await prisma.salesQuote.findUnique({ where: { id: quoteId } });
  if (!quote || String(quote.companyId) !== String(companyId)) throw new Error("Quotation not found");

  const paidAmount =
    input.paymentStatus === "PAID"
      ? quote.totalAmount
      : input.paidAmount !== undefined
      ? Number(input.paidAmount)
      : quote.paidAmount || 0;

  const updated = await prisma.salesQuote.update({
    where: { id: quote.id },
    data: {
      paymentStatus: input.paymentStatus,
      paidAmount,
      paidAt: input.paymentStatus === "PAID" || input.paymentStatus === "PARTIAL" ? new Date() : undefined,
      paymentReference: input.paymentReference || quote.paymentReference || "",
      status: input.paymentStatus === "PAID" ? "ACCEPTED" : quote.status,
    },
  });

  if (quote.dealId) {
    await prisma.salesDeal
      .update({
        where: { id: quote.dealId },
        data: {
          paymentStatus: input.paymentStatus,
          paidAmount,
          ...(input.paymentStatus === "PAID" ? { stage: "WON", probability: 100, wonAt: new Date() } : {}),
        },
      })
      .catch(() => null);
  }

  return updated;
}

// ─── 3. Customer Reactivation Campaign (Approval-Gated!) ─────────────────────

export async function createReactivationCampaign(
  companyId: string,
  input: { segment?: string; offerNotes?: string }
) {
  const [company, conversations, deals] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.salesConversation.findMany({ where: { companyId }, take: 50 }),
    prisma.salesDeal.findMany({ where: { companyId }, take: 50 }),
  ]);
  if (!company) throw new Error("Company not found");

  const dormantTargets: Array<{ name: string; email: string; channel: string; context: string }> = [];
  for (const c of conversations || []) {
    if (c.segment === "DORMANT" || c.status === "WAITING_CUSTOMER" || c.status === "CLOSED") {
      if (c.contactEmail) dormantTargets.push({ name: c.contactName, email: c.contactEmail, channel: c.channel, context: c.aiIntentSummary || "Previous conversation" });
    }
  }
  for (const d of deals || []) {
    if ((d.stage === "LOST" || d.stage === "NEW_LEAD") && d.contactEmail && !dormantTargets.some((t) => t.email === d.contactEmail)) {
      dormantTargets.push({ name: d.contactName || d.companyName, email: d.contactEmail, channel: "EMAIL", context: `Previous deal: ${d.title}` });
    }
  }

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      { role: "system", content: "Write a warm, concise, zero-spam customer reactivation email for dormant SMB leads/customers. Output STRICT JSON: {\"subject\":\"string\",\"body\":\"string\"}." },
      {
        role: "user",
        content: `Company: ${company.name} — ${company.productDescription || ""}\nBrand Voice: ${company.brandVoice || "Helpful, warm"}\nSpecial Hook / Offer: ${input.offerNotes || "Checking in with our latest updates and offering a quick personalized walkthrough."}\nBooking URL: ${company.bookingUrl || ""}`,
      },
    ],
    temperature: 0.35,
    maxTokens: 600,
    jsonMode: true,
    timeoutMs: 18000,
  });

  const parsed = llm.success ? extractJson(llm.content) : null;
  const subject = parsed?.subject || `Quick check-in from ${company.name}`;
  const body =
    parsed?.body ||
    `Hi there,\n\nWe connected earlier about ${company.name} and wanted to share a few improvements we've launched recently. ${input.offerNotes || "Would love to reconnect if timing is better now."}\n\nBest,\n${company.name}`;

  const approval = await prisma.approvalRequest.create({
    data: {
      companyId,
      actionName: `Send Customer Reactivation Campaign (${dormantTargets.length} dormant contacts)`,
      toolName: "lloura.send_reactivation",
      proposedParams: JSON.stringify({
        targets: dormantTargets.slice(0, 15),
        subject,
        body,
        offerNotes: input.offerNotes || "",
      }),
      riskLevel: "HIGH",
      riskReason: "Human-in-the-loop policy: customer reactivation campaigns and special offers require owner approval before dispatch.",
      status: "PENDING",
    },
  });

  return { approval, targetCount: dormantTargets.length, subject, body };
}
