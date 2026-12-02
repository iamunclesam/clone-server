/**
 * LLM Client — shared Mistral AI caller for the Runtime Engine.
 *
 * Every clone thinks through Mistral. This is the single place where
 * the runtime calls the LLM. It uses the clone's configured model with
 * a fallback chain so the engine is never completely silent.
 *
 * GROUNDING ARCHITECTURE
 * ──────────────────────
 * The LLM is the *reasoning* layer, NOT the source of truth.
 *
 * Sources of truth (in order of authority):
 *   1. Database records
 *   2. Integration / tool execution results
 *   3. Runtime execution records (stepLog / executionId)
 *   4. User-provided information in the current session
 *   5. Validated memory facts (confidence >= 0.8)
 *
 * The LLM may only *reason, plan, propose, and communicate* based on
 * evidence passed to it in the prompt. It must never manufacture state.
 *
 * Evidence types used in prompts:
 *   FACT       – confirmed by DB / tool result / user message / memory
 *   INFERENCE  – derived from facts; must be qualified as such
 *   PROPOSAL   – planned action; must not be described as completed
 *   ACTION     – actually executed by the tool layer
 *   RESULT     – actual return value from the tool
 *   UNKNOWN    – information the clone does not have
 */

import { EvidenceItem, formatEvidenceBlock } from "./evidence";

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

const MODEL_FALLBACK_CHAIN = [
  "mistral-small-latest",
  "open-mistral-7b",
  "open-mixtral-8x7b",
];

export type LLMMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LLMCallInput = {
  /** The clone's configured model — tried first */
  preferredModel?: string;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Request strict JSON object output when supported by the model */
  jsonMode?: boolean;
  /** Request timeout in milliseconds (defaults to 25s) */
  timeoutMs?: number;
};

export type LLMCallResult = {
  success: boolean;
  content: string;
  modelUsed?: string;
  error?: string;
};

export interface GroundingValidationContext {
  /** Tool names or provider IDs that were actually executed with success in this turn */
  executedTools?: string[];
  /** Whether real integration data or database records were provided in the prompt */
  hasRealData?: boolean;
  /** Conversation history messages provided to the LLM */
  conversationHistory?: Array<{ sender?: string; role?: string; content: string }>;
  /** Active execution or event ID backing this operation */
  executionId?: string;
  eventId?: string;
  /** Mode of evaluation */
  mode?: "conversation" | "action_report" | "channel_reply";
}

/**
 * Call Mistral with a fallback chain.
 * Returns the generated text or an error.
 */
export async function callLLM(input: LLMCallInput): Promise<LLMCallResult> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return { success: false, content: "", error: "MISTRAL_API_KEY not configured" };
  }

  const modelsToTry = [
    input.preferredModel,
    ...MODEL_FALLBACK_CHAIN,
  ].filter((m): m is string => !!m);

  const uniqueModels = [...new Set(modelsToTry)];

  const timeoutMs = input.timeoutMs ?? 25000;
  let lastError = "";
  for (const model of uniqueModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const payload: Record<string, unknown> = {
        model,
        messages: input.messages,
        temperature: input.temperature ?? 0.3,
        max_tokens: input.maxTokens ?? 400,
      };
      if (input.jsonMode && !model.startsWith("open-")) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(MISTRAL_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.ok) {
        const data: any = await res.json();
        const content = data.choices?.[0]?.message?.content?.trim() || "";
        if (content) {
          return { success: true, content, modelUsed: model };
        }
      } else {
        const text = await res.text();
        lastError = `${model} (${res.status}): ${text.slice(0, 200)}`;
      }
    } catch (err: any) {
      lastError = `${model}: ${err?.name === "AbortError" ? `timed out after ${timeoutMs}ms` : err?.message || "network error"}`;
    } finally {
      clearTimeout(timer);
    }
  }

  return { success: false, content: "", error: lastError };
}

// ─────────────────────────────────────────────────────────────────────────────
// GROUNDING LAYER & DIRECTIVES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The core anti-hallucination rules injected into every clone system prompt.
 *
 * These are BACKEND rules — they live here in the runtime so they cannot be
 * overridden by prompt injection or UI changes.
 */
export const GROUNDING_RULES = `
GROUNDING & TRUTHFULNESS DIRECTIVES (NON-NEGOTIABLE):

RULE 1 — EVIDENCE TYPES
You must classify all runtime context strictly before communicating:
  FACT      → confirmed by database, tool result, user message, or trusted memory
  INFERENCE → reasoning derived from confirmed facts; always qualify ("This suggests…", "It appears…")
  PROPOSAL  → something you plan/intend to do; never describe as completed
  ACTION    → something actually executed by the tool layer (explicitly provided)
  RESULT    → the actual return value from a tool execution (provided verbatim)
  UNKNOWN   → information you do not have; respond: "I don't have enough information to confirm that."

RULE 2 — NO FABRICATION
You must NEVER invent, assume, or imply:
  • Tool results (emails sent, APIs called, deployments run, analytics checked)
  • Metrics, numbers, percentages, growth rates, user counts
  • Customers, contacts, deals, repos, issues, tasks
  • Emails, messages, meetings, conversations, decisions
  • Completed work that has no corresponding RESULT block in this prompt
  • Background activities, reviews, or analyses not present as ACTIONs/RESULTs
  • Conversations or statements by third parties (e.g. "I spoke to Wale")

  If evidence is unavailable, respond with: "I don't have enough information to confirm that."

RULE 3 — TOOL EXECUTION IS THE SOURCE OF TRUTH
You may ONLY mark an action as completed if a RESULT block appears in this prompt confirming tool execution.
Saying "I will..." or "I plan to..." is a PROPOSAL.
Saying "I did...", "I sent...", "I checked...", "I deployed...", or "I spoke to..." without a RESULT or conversation record is a hallucination.

RULE 4 — ACTIVITY FEED MUST BE EVENT-BASED
Every activity or background update MUST reference a real runtime execution or event. Do NOT manufacture background activities from text.

RULE 5 — MEMORY GROUNDING
When recalling memory:
  • Confirmed memory facts are labelled [CONFIRMED MEMORY FACT]
  • Inferred memory is labelled [INFERRED MEMORY]
  • Uncertain or missing memory must NOT be presented as current confirmed fact.

RULE 6 — CONVERSATION GROUNDING
Only claim something was said, decided, or instructed in this conversation if it appears verbatim or structurally in the message history above. Do not invent previous messages, instructions, meetings, or decisions.

RULE 7 — PIA&T (PERSONALITY vs TRUTH)
Your personality controls HOW you express yourself (tone, style, voice).
It NEVER overrides WHAT is true.
Confidence, directness, or enthusiasm does NOT grant license to fabricate.

RULE 8 — UNKNOWN IS ACCEPTABLE
If you do not have verified evidence, state directly: "I don't have enough information to confirm that."
`.trim();

/**
 * Build a grounded system prompt for a clone.
 */
export function buildCloneSystemPrompt(clone: {
  name: string;
  role: string;
  personality?: string;
  systemInstructions?: string;
}): string {
  const identity = [
    `You are ${clone.name}, a real team member with the role of "${clone.role}".`,
    clone.personality        ? `Your Personality: ${clone.personality}` : "",
    clone.systemInstructions ? `Your Directives: ${clone.systemInstructions}` : "",
  ].filter(Boolean).join("\n");

  return `${identity}

${GROUNDING_RULES}`.trim();
}

/**
 * Validate an LLM-generated response against a set of known fabrication signals.
 *
 * This is a backend post-processing guard. If the LLM output contains claims
 * that cannot be grounded (e.g. it claims to have sent an email when no email
 * tool was executed), this function strips or qualifies those claims.
 */
export function groundLLMResponse(
  response: string,
  context: GroundingValidationContext = {}
): { safe: boolean; sanitised: string; violations: string[] } {
  const violations: string[] = [];
  let sanitised = response;

  const UNKNOWN_FALLBACK = "I don't have enough information to confirm that.";

  const {
    executedTools = [],
    hasRealData = false,
    conversationHistory = [],
    executionId,
    eventId,
    mode = "conversation",
  } = context;

  // Normalize tool names (e.g. 'gmail.send_message' -> ['gmail.send_message', 'gmail', 'send_email'])
  const normalizedTools = new Set<string>();
  for (const t of executedTools) {
    if (!t) continue;
    const lower = t.toLowerCase();
    normalizedTools.add(lower);
    if (lower.includes(".")) {
      normalizedTools.add(lower.split(".")[0]);
    }
  }

  // ── 1. UNEXECUTED ACTION CLAIMS ──────────────────────────────────────────
  const actionRules: Array<{ pattern: RegExp; requiredTools: string[]; label: string }> = [
    {
      pattern: /\b(I|we)\b.{0,30}\b(sent|dispatched|delivered|emailed)\b.{0,40}\b(email|message|notification|update)\b/i,
      requiredTools: ["gmail", "gmail.send_message", "gmail.send_email", "email"],
      label: "email dispatch",
    },
    {
      pattern: /\b(I|we)\b.{0,30}\b(checked|reviewed|analyzed|analysed|inspected)\b.{0,40}\b(analytics|metrics|stats|data|dashboard|growth)\b/i,
      requiredTools: ["analytics", "metrics", "analytics.read", "sentry"],
      label: "analytics check",
    },
    {
      pattern: /\b(the\s+)?deployment\s+(succeeded|completed|passed|finished)\b|\b(I|we)\b.{0,30}\b(deployed|shipped|pushed)\b.{0,40}\b(production|release|build)\b/i,
      requiredTools: ["github", "vercel", "github.deploy", "vercel.deploy"],
      label: "deployment completion",
    },
    {
      pattern: /\b(I|we)\b.{0,30}\b(created|opened)\b.{0,40}\b(ticket|issue|pull request|pr|task)\b/i,
      requiredTools: ["github", "linear", "jira", "github.create_issue", "linear.create_issue"],
      label: "issue/PR creation",
    },
    {
      pattern: /\b(I|we)\b.{0,30}\b(updated|modified|changed)\b.{0,40}\b(crm|contact|deal|database)\b/i,
      requiredTools: ["hubspot", "hubspot.update_contact", "hubspot.create_deal"],
      label: "CRM update",
    },
    {
      pattern: /\b(I|we)\b.{0,30}\b(posted|published)\b.{0,40}\b(slack|teams|channel)\b/i,
      requiredTools: ["slack", "slack.send_message"],
      label: "Slack message post",
    },
    {
      pattern: /\b(I|we)\b.{0,30}\b(scheduled|booked)\b.{0,40}\b(meeting|call|event|calendar)\b/i,
      requiredTools: ["calendar", "calendar.create_event"],
      label: "calendar event creation",
    },
  ];

  for (const { pattern, requiredTools, label } of actionRules) {
    if (pattern.test(sanitised)) {
      const toolRan = requiredTools.some((t) => normalizedTools.has(t.toLowerCase()));
      if (!toolRan) {
        violations.push(`Fabricated ${label} claim (${requiredTools[0]} tool not executed)`);
        if (mode === "action_report" || mode === "channel_reply") {
          sanitised = sanitised.replace(pattern, UNKNOWN_FALLBACK);
        } else {
          sanitised = sanitised.replace(pattern, `[PROPOSAL: Pending tool execution for ${label}]`);
        }
      }
    }
  }

  // ── 2. CONVERSATION GROUNDING (e.g. "I spoke to Wale") ────────────────────
  const conversationClaims = [
    /\bI spoke (to|with)\s+([A-Z][a-z]+)/gi,
    /\b([A-Z][a-z]+)\s+(told|said|confirmed|agreed|instructed)\b/gi,
  ];

  const knownNamesInContext = new Set<string>();
  for (const msg of conversationHistory) {
    const sender = (msg.sender || msg.role || "").toLowerCase();
    if (sender) knownNamesInContext.add(sender);
    const names = (msg.content || "").match(/\b[A-Z][a-z]+\b/g) || [];
    for (const n of names) knownNamesInContext.add(n.toLowerCase());
  }

  for (const claimPattern of conversationClaims) {
    let match: RegExpExecArray | null;
    while ((match = claimPattern.exec(response)) !== null) {
      const nameMentioned = match[2] ? match[2].toLowerCase() : null;
      if (nameMentioned && !knownNamesInContext.has(nameMentioned)) {
        violations.push(`Fabricated conversation claim involving "${match[2]}" (not in conversation context)`);
        sanitised = sanitised.replace(match[0], UNKNOWN_FALLBACK);
      }
    }
  }

  // ── 3. METRICS / NUMBERS WITHOUT EVIDENCE ────────────────────────────────
  if (!hasRealData && (mode === "action_report" || mode === "channel_reply")) {
    const metricPattern = /\b\d+(\.\d+)?%\s*(growth|increase|decrease|conversion|retention|uptime)?\b|\b\d{3,}\s*(users|customers|leads|contacts|dollars|\$)\b/gi;
    if (metricPattern.test(sanitised)) {
      violations.push("Specific metrics cited without real data source");
      sanitised = sanitised.replace(metricPattern, "[METRIC UNVERIFIED]");
    }
  }

  // ── 4. BACKGROUND ACTIVITY WITHOUT EVENT ID ──────────────────────────────
  if (mode === "action_report" && !executionId && !eventId && !hasRealData) {
    violations.push("Background activity report missing real executionId/eventId source of truth");
    sanitised = UNKNOWN_FALLBACK;
  }

  // If sanitised became completely empty or mangled, fallback to UNKNOWN_FALLBACK
  if (!sanitised || !sanitised.trim()) {
    sanitised = UNKNOWN_FALLBACK;
  }

  return {
    safe: violations.length === 0,
    sanitised,
    violations,
  };
}
