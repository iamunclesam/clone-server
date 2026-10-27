/**
 * Product Discovery Engine — read-only ingestion from connected apps.
 * Never modifies source systems. Never sends tokens to the LLM.
 */
import { createHash } from "crypto";
import { prisma } from "@clone/database";
import { IntegrationRegistry } from "@clone/integration-framework";
import { callLLM } from "@clone/ai-runtime";
import { createDecipheriv } from "crypto";

const ENCRYPTION_KEY = Buffer.from(process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64), "hex");
const MAX_DOCS_PER_PROVIDER = 12;
const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 100;

function decryptToken(encryptedBase64: string): string {
  try {
    const buf = Buffer.from(encryptedBase64, "base64");
    const iv = buf.subarray(0, 16);
    const tag = buf.subarray(16, 32);
    const encrypted = buf.subarray(32);
    const decipher = createDecipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 40);
}

function chunkText(text: string): string[] {
  const cleaned = String(text || "").trim();
  if (!cleaned) return [];
  if (cleaned.length <= CHUNK_SIZE) return [cleaned];
  const chunks: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    chunks.push(cleaned.slice(i, i + CHUNK_SIZE));
    i += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks;
}

function extractKeywords(text: string): string[] {
  const stop = new Set(["the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has"]);
  const counts = new Map<string, number>();
  for (const w of text.toLowerCase().match(/[a-z][a-z0-9_-]{2,}/g) || []) {
    if (stop.has(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w]) => w);
}

type IngestedDoc = {
  provider: string;
  externalId?: string;
  title: string;
  url?: string;
  path?: string;
  content: string;
  metadata?: Record<string, unknown>;
};

async function ingestGithub(accessToken: string): Promise<IngestedDoc[]> {
  const docs: IngestedDoc[] = [];
  const listRes = await fetch("https://api.github.com/user/repos?per_page=8&sort=updated&affiliation=owner,collaborator,organization_member", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "Clone-Discovery" },
  });
  if (!listRes.ok) throw new Error(`GitHub list repos failed (${listRes.status})`);
  const repos: Array<{ full_name: string; html_url: string; description: string | null; default_branch: string; language: string | null }> = await listRes.json();

  for (const repo of repos.slice(0, 5)) {
    docs.push({
      provider: "github",
      externalId: `repo:${repo.full_name}`,
      title: `Repository ${repo.full_name}`,
      url: repo.html_url,
      path: repo.full_name,
      content: `Repository: ${repo.full_name}\nDescription: ${repo.description || "N/A"}\nLanguage: ${repo.language || "unknown"}\nDefault branch: ${repo.default_branch}`,
      metadata: { kind: "repository", language: repo.language },
    });

    const [owner, name] = repo.full_name.split("/");
    for (const file of ["README.md", "package.json", "Cargo.toml", "pyproject.toml", "go.mod"]) {
      const fileRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${file}`, {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github.raw", "User-Agent": "Clone-Discovery" },
      });
      if (!fileRes.ok) continue;
      const text = (await fileRes.text()).slice(0, 20000);
      docs.push({
        provider: "github",
        externalId: `file:${repo.full_name}/${file}`,
        title: `${repo.full_name}/${file}`,
        url: `${repo.html_url}/blob/${repo.default_branch}/${file}`,
        path: `${repo.full_name}/${file}`,
        content: text,
        metadata: { kind: "file", file },
      });
      if (docs.length >= MAX_DOCS_PER_PROVIDER) break;
    }
    if (docs.length >= MAX_DOCS_PER_PROVIDER) break;
  }
  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestViaTool(providerId: string, toolName: string, accessToken: string, refreshToken: string, args: Record<string, unknown> = {}): Promise<IngestedDoc[]> {
  const registry = IntegrationRegistry.getInstance();
  const provider = registry.getProvider(providerId);
  if (!provider) return [];
  const res = await provider.executeTool({
    connectionId: "discovery",
    toolName,
    arguments: { ...args, accessToken, refreshToken },
    employeeId: "discovery",
    companyId: "discovery",
  });
  if (!res?.success) throw new Error(res?.error || `${toolName} failed`);

  const data: any = res.data || {};
  const docs: IngestedDoc[] = [];

  if (Array.isArray(data.events)) {
    for (const e of data.events.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: e.id,
        title: e.summary || "Calendar event",
        url: e.htmlLink,
        content: `Event: ${e.summary}\nStart: ${e.start}\nEnd: ${e.end}\nLocation: ${e.location || ""}\nDescription: ${e.description || ""}`,
        metadata: { kind: "calendar_event" },
      });
    }
  }
  if (Array.isArray(data.messages)) {
    for (const m of data.messages.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: m.id,
        title: m.subject || "Email",
        content: `From: ${m.from}\nSubject: ${m.subject}\nDate: ${m.date}\nSnippet: ${m.snippet}`,
        metadata: { kind: "email" },
      });
    }
  }
  if (Array.isArray(data.results)) {
    for (const p of data.results.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: p.id,
        title: p.title || "Notion page",
        url: p.url,
        content: `Notion page: ${p.title}\nURL: ${p.url || p.id}`,
        metadata: { kind: "notion_page" },
      });
    }
  }
  if (Array.isArray(data.contacts)) {
    for (const c of data.contacts.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: c.id,
        title: `${c.firstname || ""} ${c.lastname || ""}`.trim() || c.email || "Contact",
        content: `Contact: ${c.firstname || ""} ${c.lastname || ""}\nEmail: ${c.email}\nCompany: ${c.company || ""}`,
        metadata: { kind: "crm_contact" },
      });
    }
  }
  if (Array.isArray(data.repositories)) {
    for (const r of data.repositories.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: r.fullName,
        title: r.fullName,
        url: r.url,
        content: `Repository ${r.fullName}${r.private ? " (private)" : ""}\n${r.description || ""}`,
        metadata: { kind: "repository" },
      });
    }
  }
  return docs;
}

async function persistDocuments(companyId: string, discoveryRunId: string, docs: IngestedDoc[]) {
  let stored = 0;
  for (const doc of docs) {
    const hash = contentHash(`${doc.provider}:${doc.externalId || doc.path || doc.title}:${doc.content}`);
    const existing = await prisma.sourceDocument.findFirst({
      where: { companyId, contentHash: hash },
    });
    if (existing) continue;

    const created = await prisma.sourceDocument.create({
      data: {
        companyId,
        discoveryRunId,
        provider: doc.provider,
        externalId: doc.externalId || "",
        title: doc.title,
        url: doc.url || "",
        path: doc.path || "",
        contentType: "text",
        content: doc.content.slice(0, 50000),
        contentHash: hash,
        metadata: doc.metadata || {},
        retrievedAt: new Date(),
      },
    });

    const chunks = chunkText(doc.content);
    if (chunks.length) {
      await prisma.knowledgeChunk.createMany({
        data: chunks.map((text, chunkIndex) => ({
          companyId,
          sourceDocumentId: created.id,
          chunkIndex,
          text,
          keywords: extractKeywords(text),
          metadata: { provider: doc.provider, title: doc.title },
        })),
      });
    }
    stored += 1;
  }
  return stored;
}

async function analyzeAndGenerateReport(companyId: string, discoveryRunId: string, companyName: string, productDescription: string) {
  const documents = await prisma.sourceDocument.findMany({
    where: { companyId, discoveryRunId },
    take: 40,
    orderBy: { createdAt: "desc" },
  });

  const evidenceSnippets = documents.slice(0, 20).map((d: any, i: number) => {
    return `[${i + 1}] provider=${d.provider} title="${d.title}" path=${d.path || ""} url=${d.url || ""}\n${String(d.content || "").slice(0, 800)}`;
  }).join("\n\n");

  const limitations: string[] = [];
  if (!documents.length) limitations.push("No source documents were ingested from connected apps.");

  const prompt = `You are analyzing a founder's product for Clone AI OS.
Company: ${companyName}
Product description: ${productDescription || "Not provided"}

EVIDENCE (read-only excerpts from connected apps — do not invent sources):
${evidenceSnippets || "(none)"}

Return STRICT JSON with this shape:
{
  "productSummary": "string",
  "architectureSummary": "string",
  "activitySummary": "string",
  "facts": [{"key":"string","content":"string","kind":"VERIFIED"|"INFERENCE"|"UNKNOWN","confidence":0.0,"evidenceIndex":1}],
  "findings": [{"category":"ARCHITECTURE"|"ACTIVITY"|"BUG"|"RISK"|"OPPORTUNITY"|"GAP"|"INSIGHT","title":"string","summary":"string","kind":"VERIFIED"|"INFERENCE"|"HYPOTHESIS"|"PROPOSED_ACTION"|"UNKNOWN","confidence":0.0,"evidenceIndex":1,"suggestedOwnerRole":"CTO"|"CMO"|"COO","expectedOutcome":"string","priority":1}],
  "limitations": ["string"]
}
Rules:
- Prefer VERIFIED only when evidence clearly supports the claim.
- Use UNKNOWN when information is missing.
- Every finding must reference an evidenceIndex when evidence exists.
- Do not invent repositories, customers, metrics, or integrations not present in evidence.`;

  const llm = await callLLM({
    preferredModel: "mistral-small-latest",
    messages: [
      { role: "system", content: "You produce evidence-backed product intelligence. Never fabricate. Output JSON only." },
      { role: "user", content: prompt },
    ],
    temperature: 0.2,
    maxTokens: 1800,
  });

  let parsed: any = null;
  if (llm.success && llm.content) {
    try {
      const raw = llm.content.trim().replace(/^```json\s*/i, "").replace(/```$/i, "");
      parsed = JSON.parse(raw);
    } catch {
      limitations.push("LLM returned non-JSON analysis; generated a conservative fallback report.");
    }
  } else {
    limitations.push(`Analysis model unavailable: ${llm.error || "unknown error"}`);
  }

  const evidenceByIndex = (idx?: number) => {
    if (!idx || idx < 1 || idx > documents.length) return [];
    const d = documents[idx - 1];
    return [{
      sourceDocumentId: d.id,
      url: d.url || "",
      path: d.path || "",
      retrievedAt: d.retrievedAt || d.createdAt,
      excerpt: String(d.content || "").slice(0, 240),
    }];
  };

  if (Array.isArray(parsed?.facts)) {
    for (const fact of parsed.facts.slice(0, 20)) {
      if (!fact?.key || !fact?.content) continue;
      await prisma.companyFact.upsert({
        where: { companyId_key: { companyId, key: String(fact.key).slice(0, 80) } },
        create: {
          companyId,
          key: String(fact.key).slice(0, 80),
          content: String(fact.content).slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"].includes(fact.kind) ? fact.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(fact.confidence) || 0.4)),
          evidence: evidenceByIndex(fact.evidenceIndex),
          lastVerifiedAt: new Date(),
        },
        update: {
          content: String(fact.content).slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"].includes(fact.kind) ? fact.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(fact.confidence) || 0.4)),
          evidence: evidenceByIndex(fact.evidenceIndex),
          lastVerifiedAt: new Date(),
        },
      });
    }
  } else if (productDescription) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "product_description" } },
      create: {
        companyId,
        key: "product_description",
        content: productDescription,
        kind: "VERIFIED",
        confidence: 1,
        evidence: [],
        lastVerifiedAt: new Date(),
      },
      update: { content: productDescription, kind: "VERIFIED", confidence: 1, lastVerifiedAt: new Date() },
    });
  }

  const findingIds: string[] = [];
  const recommendationIds: string[] = [];
  const findings = Array.isArray(parsed?.findings) ? parsed.findings : [];

  if (!findings.length) {
    findings.push({
      category: "GAP",
      title: "Expand connected sources for deeper product intelligence",
      summary: documents.length
        ? "Initial discovery ingested limited source material. Connect additional apps or re-run discovery for richer recommendations."
        : "No live source documents were available. Connect GitHub, Notion, or Gmail and re-run discovery.",
      kind: "PROPOSED_ACTION",
      confidence: 0.6,
      suggestedOwnerRole: "COO",
      expectedOutcome: "Broader evidence base for Nora and specialist Clones",
      priority: 10,
    });
  }

  for (const f of findings.slice(0, 15)) {
    const created = await prisma.productFinding.create({
      data: {
        companyId,
        discoveryRunId,
        category: f.category || "INSIGHT",
        title: String(f.title || "Finding").slice(0, 200),
        summary: String(f.summary || "").slice(0, 2000),
        kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "PROPOSED_ACTION", "UNKNOWN"].includes(f.kind) ? f.kind : "INFERENCE",
        confidence: Math.max(0, Math.min(1, Number(f.confidence) || 0.4)),
        evidence: evidenceByIndex(f.evidenceIndex),
        suggestedOwnerRole: f.suggestedOwnerRole || "CTO",
        expectedOutcome: f.expectedOutcome || "",
        priority: Number(f.priority) || 50,
        status: "OPEN",
      },
    });
    findingIds.push(created.id);
    if (f.kind === "PROPOSED_ACTION" || f.category === "OPPORTUNITY" || f.category === "GAP" || f.category === "RISK" || f.category === "BUG") {
      recommendationIds.push(created.id);
    }
  }

  const reportLimitations = [
    ...limitations,
    ...(Array.isArray(parsed?.limitations) ? parsed.limitations.map(String) : []),
  ];

  const report = await prisma.intelligenceReport.create({
    data: {
      companyId,
      discoveryRunId,
      status: "READY",
      productSummary: parsed?.productSummary || productDescription || `${companyName} product intelligence is incomplete pending richer source data.`,
      architectureSummary: parsed?.architectureSummary || "Architecture details were not fully verified from connected sources.",
      activitySummary: parsed?.activitySummary || "Recent activity summary unavailable or limited by source coverage.",
      limitations: reportLimitations,
      sections: {
        documentCount: documents.length,
        providers: [...new Set(documents.map((d: any) => d.provider))],
      },
      findingIds,
      recommendationIds,
      generatedAt: new Date(),
    },
  });

  return report;
}

const PROVIDER_HANDLERS: Record<string, (accessToken: string, refreshToken: string) => Promise<IngestedDoc[]>> = {
  github: (t) => ingestGithub(t),
  gmail: (t, r) => ingestViaTool("gmail", "gmail.read_message", t, r, { maxResults: 8 }),
  calendar: (t, r) => ingestViaTool("calendar", "calendar.read_events", t, r, { maxResults: 10 }),
  notion: (t, r) => ingestViaTool("notion", "notion.search_pages", t, r, { query: "" }),
  hubspot: (t, r) => ingestViaTool("hubspot", "hubspot.read_contacts", t, r, { limit: 10 }),
  slack: async () => [], // needs channel IDs; recorded as skipped when empty
};

/** In-process discovery runner with idempotency and partial success. */
export async function runDiscoveryJob(input: {
  companyId: string;
  userId: string;
  idempotencyKey?: string;
  sources?: string[];
}): Promise<{ run: any; report?: any }> {
  const { companyId, userId } = input;

  if (input.idempotencyKey) {
    const existing = await prisma.discoveryRun.findUnique({
      where: { companyId_idempotencyKey: { companyId, idempotencyKey: input.idempotencyKey } },
    });
    if (existing && ["QUEUED", "RUNNING", "COMPLETED", "PARTIAL"].includes(existing.status)) {
      const report = await prisma.intelligenceReport.findFirst({
        where: { companyId, discoveryRunId: existing.id },
        orderBy: { createdAt: "desc" },
      });
      return { run: existing, report };
    }
  }

  const active = await prisma.discoveryRun.findFirst({
    where: { companyId, status: { in: ["QUEUED", "RUNNING"] } },
    orderBy: { createdAt: "desc" },
  });
  if (active) {
    return { run: active };
  }

  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const connected = await prisma.connectedAccount.findMany({
    where: { companyId, status: "CONNECTED" },
  });

  const requested = input.sources?.length
    ? input.sources
    : connected.map((c: any) => c.provider).filter((p: string) => !!PROVIDER_HANDLERS[p] || p === "github");

  const sources = [...new Set(requested.filter(Boolean))];

  const run = await prisma.discoveryRun.create({
    data: {
      companyId,
      initiatedByUserId: userId,
      status: "RUNNING",
      sources,
      progress: { totalSteps: Math.max(sources.length, 1) + 2, completedSteps: 0, currentStep: "starting", percent: 0 },
      sourceResults: sources.map((provider) => ({ provider, status: "PENDING", documentsFound: 0 })),
      startedAt: new Date(),
      idempotencyKey: input.idempotencyKey || undefined,
    },
  });

  await prisma.company.update({
    where: { id: companyId },
    data: { discoveryStatus: "RUNNING" },
  });

  // Fire-and-forget async execution so the HTTP request can return immediately
  void executeDiscoveryRun(run.id, companyId, company, connected, sources).catch(async (err) => {
    console.error("Discovery run failed:", err);
    await prisma.discoveryRun.update({
      where: { id: run.id },
      data: { status: "FAILED", error: err?.message || "Discovery failed", completedAt: new Date() },
    }).catch(() => null);
    await prisma.company.update({
      where: { id: companyId },
      data: { discoveryStatus: "FAILED" },
    }).catch(() => null);
  });

  return { run };
}

async function executeDiscoveryRun(runId: string, companyId: string, company: any, connected: any[], sources: string[]) {
  const sourceResults: any[] = [];
  let completedSteps = 0;
  const totalSteps = sources.length + 2;

  const updateProgress = async (currentStep: string) => {
    completedSteps += 1;
    await prisma.discoveryRun.update({
      where: { id: runId },
      data: {
        progress: {
          totalSteps,
          completedSteps,
          currentStep,
          percent: Math.min(99, Math.round((completedSteps / totalSteps) * 100)),
        },
        sourceResults,
      },
    });
  };

  for (const provider of sources) {
    const account = connected.find((c) => c.provider === provider);
    if (!account) {
      sourceResults.push({ provider, status: "SKIPPED", documentsFound: 0, error: "Not connected", retrievedAt: new Date() });
      await updateProgress(`skipped:${provider}`);
      continue;
    }

    const accessToken = decryptToken(account.encryptedToken || "");
    const refreshToken = account.refreshToken ? decryptToken(account.refreshToken) : "";
    if (!accessToken || accessToken.includes("_mock_") || accessToken.startsWith("calendar_mock_") || accessToken.startsWith("secret_notion_mock_")) {
      sourceResults.push({ provider, status: "FAILED", documentsFound: 0, error: "Invalid or demo token — reconnect the app", retrievedAt: new Date() });
      await updateProgress(`failed:${provider}`);
      continue;
    }

    try {
      const handler = PROVIDER_HANDLERS[provider];
      let docs: IngestedDoc[] = [];
      if (handler) {
        docs = await handler(accessToken, refreshToken);
      } else {
        sourceResults.push({ provider, status: "SKIPPED", documentsFound: 0, error: "No read-only discovery handler yet", retrievedAt: new Date() });
        await updateProgress(`skipped:${provider}`);
        continue;
      }
      const stored = await persistDocuments(companyId, runId, docs);
      sourceResults.push({ provider, status: "OK", documentsFound: stored, retrievedAt: new Date() });
      await updateProgress(`ingested:${provider}`);
    } catch (err: any) {
      sourceResults.push({
        provider,
        status: "FAILED",
        documentsFound: 0,
        error: String(err?.message || "Ingestion failed").slice(0, 300),
        retrievedAt: new Date(),
      });
      await updateProgress(`failed:${provider}`);
    }
  }

  await updateProgress("analyzing");
  const report = await analyzeAndGenerateReport(
    companyId,
    runId,
    company.name || "Company",
    company.productDescription || ""
  );

  const anyOk = sourceResults.some((r) => r.status === "OK");
  const anyFail = sourceResults.some((r) => r.status === "FAILED");
  const finalStatus = anyOk && anyFail ? "PARTIAL" : anyOk ? "COMPLETED" : anyFail ? "FAILED" : "PARTIAL";

  await prisma.discoveryRun.update({
    where: { id: runId },
    data: {
      status: finalStatus,
      sourceResults,
      progress: { totalSteps, completedSteps: totalSteps, currentStep: "done", percent: 100 },
      completedAt: new Date(),
    },
  });

  await prisma.company.update({
    where: { id: companyId },
    data: {
      discoveryStatus: finalStatus === "COMPLETED" ? "COMPLETED" : finalStatus === "PARTIAL" ? "PARTIAL" : "FAILED",
      lastDiscoveryAt: new Date(),
      onboardingStep: company.onboardingCompleted ? company.onboardingStep : "report",
    },
  });

  await prisma.activityLog.create({
    data: {
      companyId,
      actorName: "Nora Discovery",
      action: "PRODUCT_DISCOVERY_COMPLETED",
      resource: `Run ${runId} → ${finalStatus}; report ${report.id}`,
    },
  }).catch(() => null);

  return report;
}

export async function getDiscoveryStatus(companyId: string) {
  const run = await prisma.discoveryRun.findFirst({
    where: { companyId },
    orderBy: { createdAt: "desc" },
  });
  const report = await prisma.intelligenceReport.findFirst({
    where: { companyId },
    orderBy: { createdAt: "desc" },
  });
  const findings = await prisma.productFinding.findMany({
    where: { companyId },
    take: 50,
    orderBy: { priority: "asc" },
  });
  const facts = await prisma.companyFact.findMany({
    where: { companyId },
    take: 50,
  });
  return { run, report, findings, facts };
}
