import { FastifyInstance } from "fastify";
import { prisma, ChannelModel, ChannelMessageModel, AIEmployeeModel, TaskModel } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { executeTaskRun } from "../tasks/tasks.service";
import { z } from "zod";
import { buildCloneSystemPrompt, groundLLMResponse } from "@clone/ai-runtime/src/runtime/llm-client";

// ── Shared LLM caller for clone channel replies ────────────────────────────────
// channels.routes.ts has its own lightweight callMistral because it runs inside
// the API process (not the ai-runtime process). It uses the same model fallback
// chain as the runtime LLM client.
async function callMistral(
  clone: any,
  messages: Array<{ role: string; content: string }>,
  maxTokens = 220
): Promise<string> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return "";

  const models = [...new Set([clone.llmModel || "mistral-small-latest", "mistral-small-latest", "open-mistral-7b"])];
  for (const model of models) {
    try {
      const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: maxTokens }),
      });
      if (res.ok) {
        const data: any = await res.json();
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    } catch { /* try next model */ }
  }
  return "";
}

/**
 * Build the channel-scoped system prompt for a clone.
 *
 * Uses buildCloneSystemPrompt (which embeds the shared GROUNDING_RULES) and
 * appends channel-specific context so the clone knows where it is.
 * The grounding rules are always included — they cannot be omitted here.
 */
function channelSystemPrompt(clone: any, channelType?: string): string {
  const channelScope = channelType === "CROSS_TEAM"
    ? "You are in a Cross-Team Coordination Channel collaborating with teammates across departments."
    : "You are in your Team Channel chatting with your direct team members.";

  // buildCloneSystemPrompt already contains GROUNDING_RULES (7 rules).
  // We append channel-specific behavioural instructions on top.
  return `${buildCloneSystemPrompt(clone)}

Channel Context: ${channelScope}

CHANNEL BEHAVIOUR:
- Speak naturally like a real coworker in Slack/Teams (1–3 sentences max).
- Do NOT output unprompted status-update blocks, meeting agendas, or motivational quips.
- Do NOT sign your message with your own name — the UI already shows who you are.
- Only respond to what was actually asked. Do not volunteer information you do not have.`;
}

function discernMessageType(content: string): "DISCUSSION" | "TASK_REQUEST" | "DELEGATION" | "DECISION" | "STATUS_UPDATE" {
  const lc = content.toLowerCase();
  if (lc.includes("decided") || lc.includes("decision:") || lc.includes("we agreed") || lc.includes("approved")) {
    return "DECISION";
  }
  if (lc.includes("status update") || lc.includes("progress report") || lc.includes("here's an update") || lc.includes("update:")) {
    return "STATUS_UPDATE";
  }
  if (lc.includes("delegate") || lc.includes("assigning to") || lc.includes("reassign")) {
    return "DELEGATION";
  }
  if (
    lc.includes("please") || lc.includes("can you") || lc.includes("need you to") ||
    lc.includes("task #") || lc.includes("find ") || lc.includes("review ") ||
    lc.includes("create ") || lc.includes("fix ") || lc.includes("build ") ||
    lc.includes("handle ") || lc.includes("todo")
  ) {
    return "TASK_REQUEST";
  }
  return "DISCUSSION";
}

async function findTargetEmployeeForRequest(
  companyId: string,
  channelDoc: any,
  content: string,
  explicitMentions: string[]
): Promise<any> {
  if (explicitMentions.length > 0) {
    const emp = await prisma.aIEmployee.findUnique({
      where: { id: explicitMentions[0] },
      include: { permissions: true },
    });
    if (emp) return emp;
  }

  const isTeamChannel = channelDoc?.type === "TEAM";
  const channelTeamId = channelDoc?.teamId ? channelDoc.teamId.toString() : null;

  if (isTeamChannel && channelTeamId) {
    const teamClone = await prisma.aIEmployee.findFirst({
      where: { companyId, teamId: channelTeamId, status: { not: "PAUSED" } },
      include: { permissions: true },
    });
    if (teamClone) return teamClone;
  }

  const lc = content.toLowerCase();
  const allEmployees = await prisma.aIEmployee.findMany({
    where: { companyId, status: { not: "PAUSED" } },
    include: { permissions: true },
  });
  if (allEmployees.length === 0) return null;

  // Keyword role matching
  if (/\b(code|pr|repo|commit|bug|deploy|test|build|github|vercel|sentry|linear|software|dev|fix|refactor)\b/.test(lc)) {
    const dev = allEmployees.find((e: any) => /cto|devops|engineer|developer|tech/i.test(e.role));
    if (dev) return dev;
  }
  if (/\b(marketing|design|canva|social|post|campaign|tweet|youtube|video|content|growth|figma)\b/.test(lc)) {
    const mkt = allEmployees.find((e: any) => /cmo|marketing|growth|content|design/i.test(e.role));
    if (mkt) return mkt;
  }
  if (/\b(stripe|finance|sales|cash|revenue|money|burn|runway|invoice|payout|cfo|balance)\b/.test(lc)) {
    const fin = allEmployees.find((e: any) => /cfo|finance|accounting/i.test(e.role));
    if (fin) return fin;
  }
  if (/\b(calendar|meeting|schedule|drive|file|notion|ops|admin|operations|coo|briefing|inbox)\b/.test(lc)) {
    const ops = allEmployees.find((e: any) => /coo|operations|staff|admin/i.test(e.role));
    if (ops) return ops;
  }

  return allEmployees[0];
}

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

const createChannelSchema = z.object({
  name: z.string().min(2).max(50),
  type: z.enum(["TEAM", "DIRECT", "CROSS_TEAM"]),
  teamId: z.string().optional(),
  topic: z.string().max(200).optional(),
  memberIds: z.array(z.string()).optional(),
});

const sendMessageSchema = z.object({
  // For HUMAN messages: senderId is omitted (or ignored). Identity comes from senderType + humanSenderName.
  // For CLONE messages: senderId is the AIEmployee ObjectId string.
  senderId: z.string().optional(),
  senderType: z.enum(["HUMAN", "CLONE", "SYSTEM"]).default("CLONE"),
  humanSenderName: z.string().optional(),   // required when senderType === "HUMAN"
  content: z.string().min(1),
  messageType: z.enum(["DISCUSSION", "TASK_REQUEST", "DELEGATION", "DECISION", "STATUS_UPDATE"]).optional(),
  mentions: z.array(z.string()).optional(),
  parentMessageId: z.string().optional(),
  createTaskIfRequested: z.boolean().optional(),
});

export async function channelsRoutes(app: FastifyInstance) {
  // GET /companies/:companyId/channels — list channels for workspace
  app.get("/:companyId/channels", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    let channels = await ChannelModel.find({ companyId })
      .populate("teamId", "name")
      .populate("members", "name role avatarUrl status")
      .sort({ updatedAt: -1 });

    // Auto-create default channels if none exist yet
    if (channels.length === 0) {
      const defaultTeamChannel = await ChannelModel.create({
        companyId,
        name: "general-team",
        type: "TEAM",
        topic: "Shared communication channel for team clones",
      });
      const defaultCrossTeamChannel = await ChannelModel.create({
        companyId,
        name: "cross-team-general",
        type: "CROSS_TEAM",
        topic: "Cross-department coordination and inter-clone dependencies",
      });
      channels = [defaultTeamChannel, defaultCrossTeamChannel];
    }

    return reply.send({ success: true, data: { channels }, requestId: request.id });
  });

  // POST /companies/:companyId/channels — create a channel
  app.post("/:companyId/channels", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = createChannelSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid channel payload", requestId: request.id } });
    }

    const channel = await ChannelModel.create({ companyId, ...body.data });
    return reply.status(201).send({ success: true, data: { channel }, requestId: request.id });
  });

  // GET /companies/:companyId/channels/:channelId/messages — fetch channel messages
  app.get("/:companyId/channels/:channelId/messages", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, channelId } = request.params as { companyId: string; channelId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const messages = await ChannelMessageModel.find({ companyId, channelId })
      .populate("senderId", "name role avatarUrl status llmModel llmProvider")
      .populate("mentions", "name role avatarUrl")
      .populate("taskId", "title status priority assignedEmployeeId")
      .sort({ createdAt: 1 });

    return reply.send({ success: true, data: { messages }, requestId: request.id });
  });

  // POST /companies/:companyId/channels/:channelId/messages — send message
  app.post("/:companyId/channels/:channelId/messages", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, channelId } = request.params as { companyId: string; channelId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = sendMessageSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid message payload", requestId: request.id } });
    }

    const { senderType, humanSenderName, content, parentMessageId, createTaskIfRequested } = body.data;
    const senderId = body.data.senderId;
    let mentions = body.data.mentions || [];

    // ── Validate sender identity ─────────────────────────────────────────────
    // CLONE messages must have a valid senderId. HUMAN messages must not use a
    // clone's ID as their identity — we rely on humanSenderName + senderType.
    if (senderType === "CLONE" && !senderId) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "senderId is required for CLONE messages", requestId: request.id },
      });
    }

    // ── Extract @mentions from content if not explicitly provided ─────────────
    if (mentions.length === 0) {
      const allEmployees = await AIEmployeeModel.find({ companyId });
      for (const emp of allEmployees) {
        if (content.toLowerCase().includes(`@${emp.name.toLowerCase()}`)) {
          mentions.push(emp._id.toString());
        }
      }
    }

    // ── Discern message type ──────────────────────────────────────────────────
    let messageType = body.data.messageType || discernMessageType(content);
    let taskId: any = null;

    const channelDoc = await ChannelModel.findById(channelId);

    // ── Auto-create a linked Task if the message is a task/delegation request ─
    const isTaskOrDelegation =
      createTaskIfRequested ||
      messageType === "TASK_REQUEST" ||
      messageType === "DELEGATION";

    let createdTaskRecord: any = null;

    if (isTaskOrDelegation) {
      messageType = "TASK_REQUEST";
      const targetEmployee = await findTargetEmployeeForRequest(companyId, channelDoc, content, mentions);
      if (targetEmployee) {
        const targetEmployeeId = String(targetEmployee.id || targetEmployee._id);
        if (!mentions.includes(targetEmployeeId)) {
          mentions.push(targetEmployeeId);
        }
        const requesterLabel = senderType === "HUMAN"
          ? `Human (${humanSenderName || "user"})`
          : `Clone ${senderId}`;

        // Create Task with valid Prisma TaskStatus enum (PLANNED)
        createdTaskRecord = await prisma.task.create({
          data: {
            companyId,
            title: content.length > 60 ? content.substring(0, 57) + "..." : content,
            description: `Requested via channel by ${requesterLabel}`,
            naturalPrompt: content,
            assignedEmployeeId: targetEmployeeId,
            status: "PLANNED",
            priority: "MEDIUM",
            approvalRequired: false,
          },
        });
        taskId = createdTaskRecord.id;
      }
    }

    // ── Persist the incoming message ──────────────────────────────────────────
    const messageDoc: Record<string, any> = {
      companyId,
      channelId,
      senderType,
      content,
      messageType,
      mentions,
      taskId,
      parentMessageId: parentMessageId || null,
    };
    // Only attach senderId for CLONE / SYSTEM messages — keeps HUMAN rows clean.
    if (senderType !== "HUMAN" && senderId) {
      messageDoc.senderId = senderId;
    }
    if (senderType === "HUMAN" && humanSenderName) {
      messageDoc.humanSenderName = humanSenderName;
    }

    const message = await ChannelMessageModel.create(messageDoc);

    // Touch channel updatedAt
    await ChannelModel.findByIdAndUpdate(channelId, { updatedAt: new Date() });

    const populatedMessage = await ChannelMessageModel.findById(message._id)
      .populate("senderId", "name role avatarUrl status llmModel llmProvider")
      .populate("mentions", "name role avatarUrl")
      .populate("taskId", "title status priority assignedEmployeeId");

    // ── Build LLM history context ─────────────────────────────────────────────
    // Use the new senderType field; fall back to legacy [Name]: heuristic for
    // old messages that predate the schema change.
    const recentMessages = await ChannelMessageModel.find({ companyId, channelId })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("senderId", "name role");

    const historyContext = recentMessages
      .reverse()
      .map((m: any) => {
        const rawContent = typeof m.content === "string" ? m.content : "";
        // Prefer structured senderType; fall back to legacy string heuristic
        const isHumanMsg =
          m.senderType === "HUMAN" ||
          (!m.senderType && rawContent.startsWith("[") && rawContent.includes("]: "));
        const legacyHumanName = (!m.senderType && isHumanMsg)
          ? rawContent.match(/^\[([^\]]+)\]/)?.[1]
          : null;
        const displayName = isHumanMsg
          ? `${m.humanSenderName || legacyHumanName || "Human"} (Human)`
          : ((m.senderId as any)?.name || "Clone");
        // Strip legacy [Name]: prefix from content for history
        const cleanText = legacyHumanName
          ? rawContent.replace(/^\[[^\]]+\]:\s/, "")
          : rawContent;
        return `${displayName}: ${cleanText}`;
      })
      .join("\n");

    // ── Determine the display name of the person who sent this message ─────────
    const humanDisplayName = senderType === "HUMAN"
      ? (humanSenderName || "Human")
      : null;
    const cloneSenderName = senderType === "CLONE"
      ? ((populatedMessage?.senderId as any)?.name || "Teammate")
      : null;
    const senderDisplayName = humanDisplayName || cloneSenderName || "Teammate";

    // ════════════════════════════════════════════════════════════════════════════
    // AI AUTO-REPLY & TASK EXECUTION LOGIC
    // ════════════════════════════════════════════════════════════════════════════

    if (createdTaskRecord) {
      // ── Task Execution Path: Clone acknowledges creation and immediately executes the task ────
      const targetEmpId = createdTaskRecord.assignedEmployeeId;
      setTimeout(async () => {
        try {
          const emp = await prisma.aIEmployee.findUnique({ where: { id: targetEmpId } });
          const cloneName = emp?.name || "Teammate";

          // Initial acknowledgment in channel
          await ChannelMessageModel.create({
            companyId,
            channelId,
            senderId: targetEmpId,
            senderType: "CLONE",
            content: `I'm on it. Created Task "${createdTaskRecord.title}". Starting execution now...`,
            messageType: "STATUS_UPDATE",
            mentions: [],
            taskId: createdTaskRecord.id,
            parentMessageId: message._id,
          });

          // Autonomous execution trigger
          executeTaskRun(createdTaskRecord, companyId)
            .then(async (finishedTask: any) => {
              const summary =
                finishedTask.result ||
                (finishedTask.verificationEvidence as any)?.summary ||
                "Completed all steps and verified outcome.";
              const finalStatus = finishedTask.status;

              let replyText = "";
              if (finalStatus === "COMPLETED") {
                replyText = `Task Completed: ${summary}`;
              } else if (finalStatus === "WAITING_FOR_APPROVAL") {
                replyText = `Action required: Task "${createdTaskRecord.title}" requires founder sign-off before proceeding. Review in the Tasks or Approvals tab.`;
              } else if (finalStatus === "FAILED") {
                replyText = `Task execution encountered an issue: ${finishedTask.error || "Execution failed"}.`;
              }

              if (replyText) {
                await ChannelMessageModel.create({
                  companyId,
                  channelId,
                  senderId: targetEmpId,
                  senderType: "CLONE",
                  content: replyText,
                  messageType: finalStatus === "COMPLETED" ? "STATUS_UPDATE" : "DECISION",
                  mentions: [],
                  taskId: createdTaskRecord.id,
                  parentMessageId: message._id,
                });
              }
            })
            .catch(async (err: any) => {
              await ChannelMessageModel.create({
                companyId,
                channelId,
                senderId: targetEmpId,
                senderType: "CLONE",
                content: `Execution error for Task "${createdTaskRecord.title}": ${err?.message || "Internal error"}`,
                messageType: "STATUS_UPDATE",
                mentions: [],
                taskId: createdTaskRecord.id,
                parentMessageId: message._id,
              });
            });
        } catch (err) {
          console.error("[channels] Task auto-execute channel reply error:", err);
        }
      }, 500);
    } else if (mentions.length > 0) {
      // ── Path A: explicit @mention → only the FIRST mentioned clone replies ────
      const mentionedEmployeeId = mentions[0];
      const targetEmployee = await AIEmployeeModel.findById(mentionedEmployeeId);

      if (targetEmployee) {
        const isTeamChannel = channelDoc?.type === "TEAM";
        const cloneTeamId = targetEmployee.teamId ? targetEmployee.teamId.toString() : null;
        const channelTeamId = channelDoc?.teamId ? channelDoc.teamId.toString() : null;
        const isMemberOfTeam = !isTeamChannel || !channelTeamId || cloneTeamId === channelTeamId;

        setTimeout(async () => {
          try {
            let finalReply: string;

            if (!isMemberOfTeam) {
              finalReply = `I'm on a different team. Catch me in the cross-team channel for cross-department requests!`;
            } else {
              const systemPrompt = channelSystemPrompt(targetEmployee, channelDoc?.type);
              const userMsg =
                `Channel history:\n${historyContext}\n\n` +
                `${senderDisplayName} said to you (@${targetEmployee.name}): "${content}"\n\n` +
                `Reply directly to ${senderDisplayName} as ${targetEmployee.name} (${targetEmployee.role}). ` +
                `Be natural, direct, and brief (1-3 sentences). Do NOT repeat your name.`;

              const aiReply = await callMistral(
                targetEmployee,
                [{ role: "system", content: systemPrompt }, { role: "user", content: userMsg }]
              );
              const grounded = groundLLMResponse(aiReply || "", {
                executedTools: [],
                hasRealData: false,
                conversationHistory: [{ sender: senderDisplayName, content }],
                mode: "channel_reply",
              });
              finalReply = grounded.sanitised || `Got it — what do you need from me?`;
            }

            await ChannelMessageModel.create({
              companyId,
              channelId,
              senderId: targetEmployee._id,
              senderType: "CLONE",
              content: finalReply,
              messageType: "DISCUSSION",
              mentions: [],
              taskId: null,
              parentMessageId: message._id,
            });
          } catch (err) {
            console.error("[channels] LLM mention-reply error:", err);
          }
        }, 800);
      }
    } else if (senderType === "HUMAN") {
      // ── Path B: human message with no explicit mention ────────────────────────
      const isTeamChannel = channelDoc?.type === "TEAM";
      const channelTeamId = channelDoc?.teamId ? channelDoc.teamId.toString() : null;

      const queryFilter: any = { companyId, status: { $ne: "PAUSED" } };
      if (isTeamChannel && channelTeamId) queryFilter.teamId = channelTeamId;

      let respondingClone = await AIEmployeeModel.findOne(queryFilter);
      if (!respondingClone && !isTeamChannel) {
        respondingClone = await AIEmployeeModel.findOne({ companyId, status: { $ne: "PAUSED" } });
      }

      if (respondingClone) {
        setTimeout(async () => {
          try {
            const systemPrompt = channelSystemPrompt(respondingClone, channelDoc?.type);
            const userMsg =
              `Channel history:\n${historyContext}\n\n` +
              `${senderDisplayName} said: "${content}"\n\n` +
              `Reply directly as ${respondingClone.name} (${respondingClone.role}). Be natural and brief (1-3 sentences).`;

            const aiReply = await callMistral(
              respondingClone,
              [{ role: "system", content: systemPrompt }, { role: "user", content: userMsg }]
            );

            const grounded = groundLLMResponse(aiReply || "", {
              executedTools: [],
              hasRealData: false,
              conversationHistory: [{ sender: senderDisplayName, content }],
              mode: "channel_reply",
            });

            if (grounded.sanitised) {
              await ChannelMessageModel.create({
                companyId,
                channelId,
                senderId: respondingClone._id,
                senderType: "CLONE",
                content: grounded.sanitised,
                messageType: "DISCUSSION",
                mentions: [],
                parentMessageId: message._id,
              });
            }
          } catch (err) {
            console.error("[channels] LLM human-reply error:", err);
          }
        }, 900);
      }
    }
    // ── Path C: clone-to-clone message — no auto-reply (avoid echo chambers) ──

    return reply.status(201).send({ success: true, data: { message: populatedMessage }, requestId: request.id });
  });
}
