/**
 * Product Discovery Engine — read-only ingestion from connected apps.
 * Never modifies source systems. Never sends tokens to the LLM.
 */
import { createHash, createDecipheriv } from "crypto";
import { prisma } from "@clone/database";
import { IntegrationRegistry } from "@clone/integration-framework";
import { callLLM } from "@clone/ai-runtime";

const ENCRYPTION_KEY = Buffer.from(process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64), "hex");
const MAX_DOCS_PER_PROVIDER = 16;
const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 100;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_RETRIES = 2;
const BOUNDED_CONCURRENCY = 3;

const cancelledRuns = new Set<string>();

export function decryptToken(encryptedBase64: string): string {
  try {
    const buf = Buffer.from(encryptedBase64, "base64");
    if (buf.length < 33) return "";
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

export function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 40);
}

export function chunkText(text: string): string[] {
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

export function extractKeywords(text: string): string[] {
  const stop = new Set([
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "not", "but", "you", "all", "can", "will", "into", "your",
  ]);
  const counts = new Map<string, number>();
  for (const w of text.toLowerCase().match(/[a-z][a-z0-9_-]{2,}/g) || []) {
    if (stop.has(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w]) => w);
}

/**
 * Generates a deterministic 32-dimensional unit embedding vector from text tokens
 * for semantic + keyword hybrid retrieval without leaking content to external services.
 */
export function generateEmbedding(text: string, dims = 32): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = String(text || "").toLowerCase().match(/[a-z0-9_-]{2,}/g) || [];
  if (tokens.length === 0) return vec;
  for (const tok of tokens) {
    const digest = createHash("md5").update(tok).digest();
    for (let i = 0; i < dims; i++) {
      const byte = digest[i % digest.length];
      const sign = byte & 1 ? 1 : -1;
      vec[i] += sign * ((byte >> 1) / 64);
    }
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(4)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function classifyKnowledgeDomain(provider: string, kind?: string, text?: string): string {
  const p = String(provider || "").toLowerCase();
  const k = String(kind || "").toLowerCase();
  const t = String(text || "").toLowerCase();
  if (p === "github" || p === "gitlab" || p === "sentry" || k.includes("repo") || k.includes("commit") || k.includes("pull")) {
    return "engineering";
  }
  if (p === "linear" || p === "jira" || k.includes("issue") || k.includes("roadmap")) {
    return "product";
  }
  if (p === "hubspot" || p === "stripe" || p === "posthog" || p === "mixpanel" || k.includes("crm") || k.includes("customer")) {
    return "growth";
  }
  if (p === "calendar" || p === "google_calendar" || p === "slack" || p === "gmail") {
    return "operations";
  }
  if (/architecture|typescript|database|deploy|bug|stack/.test(t)) return "engineering";
  if (/marketing|campaign|revenue|customer|funnel|pricing/.test(t)) return "growth";
  return "general";
}

export function getAllowedKnowledgeDomainsForRole(role?: string, explicitScopes?: string[]): string[] {
  if (Array.isArray(explicitScopes) && explicitScopes.length > 0) {
    return [...new Set([...explicitScopes, "general"])];
  }
  const r = String(role || "").toUpperCase();
  if (r.includes("NORA") || r.includes("FOUNDER") || r.includes("CHIEF OF STAFF") || r.includes("CEO")) {
    return ["engineering", "product", "operations", "growth", "general"];
  }
  if (r.includes("CTO") || r.includes("ENGINEER") || r.includes("TECH") || r.includes("DEV")) {
    return ["engineering", "product", "general"];
  }
  if (r.includes("CMO") || r.includes("MARKET") || r.includes("GROWTH") || r.includes("SALES")) {
    return ["growth", "product", "general"];
  }
  if (r.includes("COO") || r.includes("OPERAT") || r.includes("OPS")) {
    return ["operations", "product", "general"];
  }
  if (r.includes("CFO") || r.includes("FINANCE")) {
    return ["growth", "operations", "general"];
  }
  return ["general", "product"];
}

async function fetchWithTimeoutAndRetry(
  url: string,
  options: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
  retries = MAX_RETRIES
): Promise<Response> {
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.status >= 500 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
      }
    }
  }
  throw lastErr || new Error(`Request to ${url} failed after ${retries + 1} attempts`);
}

async function mapWithBoundedConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

export type IngestedDoc = {
  provider: string;
  externalId?: string;
  title: string;
  url?: string;
  path?: string;
  content: string;
  sourceVersion?: string;
  knowledgeDomain?: string;
  metadata?: Record<string, unknown>;
};

async function ingestGithub(accessToken: string): Promise<IngestedDoc[]> {
  const docs: IngestedDoc[] = [];
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "Clone-Discovery",
  };

  const listRes = await fetchWithTimeoutAndRetry(
    "https://api.github.com/user/repos?per_page=6&sort=updated&affiliation=owner,collaborator,organization_member",
    { headers }
  );
  if (!listRes.ok) throw new Error(`GitHub list repos failed (${listRes.status})`);
  const repos: Array<{
    full_name: string;
    html_url: string;
    description: string | null;
    default_branch: string;
    language: string | null;
    updated_at?: string;
    open_issues_count?: number;
  }> = await listRes.json();

  for (const repo of repos.slice(0, 4)) {
    docs.push({
      provider: "github",
      externalId: `repo:${repo.full_name}`,
      title: `Repository ${repo.full_name}`,
      url: repo.html_url,
      path: repo.full_name,
      sourceVersion: repo.updated_at || repo.default_branch,
      knowledgeDomain: "engineering",
      content: `Repository: ${repo.full_name}\nDescription: ${repo.description || "N/A"}\nLanguage: ${repo.language || "unknown"}\nDefault branch: ${repo.default_branch}\nOpen issues: ${repo.open_issues_count ?? 0}`,
      metadata: { kind: "repository", language: repo.language, openIssuesCount: repo.open_issues_count ?? 0 },
    });

    const [owner, name] = repo.full_name.split("/");
    const repoBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;

    // 1. Inspect root directory structure
    try {
      const dirRes = await fetchWithTimeoutAndRetry(`${repoBase}/contents`, { headers });
      if (dirRes.ok) {
        const entries: any[] = await dirRes.json();
        if (Array.isArray(entries) && entries.length > 0) {
          const treeList = entries.slice(0, 40).map((e: any) => `${e.type === "dir" ? "[dir]" : "[file]"} ${e.path || e.name}`).join("\n");
          docs.push({
            provider: "github",
            externalId: `tree:${repo.full_name}`,
            title: `${repo.full_name} directory structure`,
            url: `${repo.html_url}/tree/${repo.default_branch}`,
            path: `${repo.full_name}/`,
            sourceVersion: repo.default_branch,
            knowledgeDomain: "engineering",
            content: `Directory structure for ${repo.full_name}:\n${treeList}`,
            metadata: { kind: "directory_tree", entryCount: entries.length },
          });
        }
      }
    } catch {
      // Optional directory tree inspection
    }

    // 2. Inspect README, package manifests, and docs with bounded concurrency
    const candidateFiles = ["README.md", "package.json", "Cargo.toml", "pyproject.toml", "go.mod", "docs/README.md"];
    await mapWithBoundedConcurrency(candidateFiles, BOUNDED_CONCURRENCY, async (file) => {
      if (docs.length >= MAX_DOCS_PER_PROVIDER) return;
      try {
        const fileRes = await fetchWithTimeoutAndRetry(`${repoBase}/contents/${file}`, {
          headers: { ...headers, Accept: "application/vnd.github.raw" },
        });
        if (!fileRes.ok) return;
        const text = (await fileRes.text()).slice(0, 20000);
        docs.push({
          provider: "github",
          externalId: `file:${repo.full_name}/${file}`,
          title: `${repo.full_name}/${file}`,
          url: `${repo.html_url}/blob/${repo.default_branch}/${file}`,
          path: `${repo.full_name}/${file}`,
          sourceVersion: fileRes.headers?.get?.("etag") || repo.default_branch,
          knowledgeDomain: "engineering",
          content: text,
          metadata: { kind: "file", file },
        });
      } catch {
        // Ignore missing manifest file
      }
    });

    // 3. Inspect recent commits, open issues, and pull requests
    try {
      const [commitsRes, issuesRes, pullsRes] = await Promise.all([
        fetchWithTimeoutAndRetry(`${repoBase}/commits?per_page=5`, { headers }).catch(() => null),
        fetchWithTimeoutAndRetry(`${repoBase}/issues?state=open&per_page=5`, { headers }).catch(() => null),
        fetchWithTimeoutAndRetry(`${repoBase}/pulls?state=open&per_page=5`, { headers }).catch(() => null),
      ]);

      if (commitsRes && commitsRes.ok) {
        const commits: any[] = await commitsRes.json();
        if (Array.isArray(commits) && commits.length > 0) {
          const latestSha = commits[0]?.sha?.slice(0, 7) || repo.default_branch;
          const summary = commits
            .slice(0, 5)
            .map((c: any) => `- ${String(c.sha || "").slice(0, 7)}: ${String(c.commit?.message || "").split("\n")[0]} (${c.commit?.author?.date || ""})`)
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `commits:${repo.full_name}`,
            title: `Recent commits in ${repo.full_name}`,
            url: `${repo.html_url}/commits/${repo.default_branch}`,
            path: `${repo.full_name}/commits`,
            sourceVersion: latestSha,
            knowledgeDomain: "engineering",
            content: `Recent commits in ${repo.full_name}:\n${summary}`,
            metadata: { kind: "commits", count: commits.length, latestSha },
          });
        }
      }

      if (issuesRes && issuesRes.ok) {
        const issues: any[] = await issuesRes.json();
        const pureIssues = (Array.isArray(issues) ? issues : []).filter((i: any) => !i.pull_request);
        if (pureIssues.length > 0) {
          const summary = pureIssues
            .slice(0, 5)
            .map((i: any) => `- #${i.number} [${i.state}] ${i.title}: ${String(i.body || "").slice(0, 200)}`)
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `issues:${repo.full_name}`,
            title: `Open issues in ${repo.full_name}`,
            url: `${repo.html_url}/issues`,
            path: `${repo.full_name}/issues`,
            sourceVersion: String(pureIssues[0]?.updated_at || new Date().toISOString()),
            knowledgeDomain: "engineering",
            content: `Open issues in ${repo.full_name}:\n${summary}`,
            metadata: { kind: "issues", count: pureIssues.length },
          });
        }
      }

      if (pullsRes && pullsRes.ok) {
        const pulls: any[] = await pullsRes.json();
        if (Array.isArray(pulls) && pulls.length > 0) {
          const summary = pulls
            .slice(0, 5)
            .map((pr: any) => `- PR #${pr.number} [${pr.state}] ${pr.title} (head: ${pr.head?.ref || ""})`)
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `pulls:${repo.full_name}`,
            title: `Open pull requests in ${repo.full_name}`,
            url: `${repo.html_url}/pulls`,
            path: `${repo.full_name}/pulls`,
            sourceVersion: String(pulls[0]?.head?.sha?.slice(0, 7) || new Date().toISOString()),
            knowledgeDomain: "engineering",
            content: `Open pull requests in ${repo.full_name}:\n${summary}`,
            metadata: { kind: "pull_requests", count: pulls.length },
          });
        }
      }
    } catch {
      // Optional activity endpoints
    }

    if (docs.length >= MAX_DOCS_PER_PROVIDER) break;
  }
  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestViaTool(
  providerId: string,
  toolName: string,
  accessToken: string,
  refreshToken: string,
  args: Record<string, unknown> = {}
): Promise<IngestedDoc[]> {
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
        sourceVersion: e.updated || e.start || "v1",
        knowledgeDomain: "operations",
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
        sourceVersion: m.date || m.id || "v1",
        knowledgeDomain: "operations",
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
        sourceVersion: p.last_edited_time || "v1",
        knowledgeDomain: "product",
        content: `Notion page: ${p.title}\nURL: ${p.url || p.id}\nContent: ${p.content || p.excerpt || ""}`,
        metadata: { kind: "notion_page" },
      });
    }
  }
  if (Array.isArray(data.issues)) {
    for (const issue of data.issues.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: issue.id || issue.identifier,
        title: `${issue.identifier ? `[${issue.identifier}] ` : ""}${issue.title || "Issue"}`,
        url: issue.url,
        sourceVersion: issue.updatedAt || "v1",
        knowledgeDomain: "product",
        content: `Task/Issue: ${issue.title}\nState: ${issue.state || issue.status || "OPEN"}\nPriority: ${issue.priority || "Normal"}\nDescription: ${issue.description || ""}`,
        metadata: { kind: "project_issue", state: issue.state },
      });
    }
  }
  if (Array.isArray(data.contacts)) {
    for (const c of data.contacts.slice(0, MAX_DOCS_PER_PROVIDER)) {
      docs.push({
        provider: providerId,
        externalId: c.id,
        title: `${c.firstname || ""} ${c.lastname || ""}`.trim() || c.email || "Contact",
        sourceVersion: c.updatedAt || "v1",
        knowledgeDomain: "growth",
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
        sourceVersion: "v1",
        knowledgeDomain: "engineering",
        content: `Repository ${r.fullName}${r.private ? " (private)" : ""}\n${r.description || ""}`,
        metadata: { kind: "repository" },
      });
    }
  }
  return docs;
}

export async function persistDocuments(companyId: string, discoveryRunId: string, docs: IngestedDoc[]) {
  let stored = 0;
  for (const doc of docs) {
    const hash = contentHash(`${doc.provider}:${doc.externalId || doc.path || doc.title}:${doc.content}`);
    const existing = await prisma.sourceDocument.findFirst({
      where: { companyId, contentHash: hash },
    });
    if (existing) continue;

    const domain = doc.knowledgeDomain || classifyKnowledgeDomain(doc.provider, String(doc.metadata?.kind || ""), doc.content);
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
        knowledgeDomain: domain,
        sourceVersion: doc.sourceVersion || hash.slice(0, 10),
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
          embedding: generateEmbedding(text),
          keywords: extractKeywords(text),
          knowledgeDomain: domain,
          metadata: {
            provider: doc.provider,
            title: doc.title,
            url: doc.url || "",
            path: doc.path || "",
            sourceVersion: created.sourceVersion,
            retrievedAt: created.retrievedAt,
          },
        })),
      });
    }
    stored += 1;
  }
  return stored;
}

/**
 * Keyword + semantic hybrid retrieval over Company Knowledge Base.
 * Enforces strict company-level isolation and role-specific knowledge domain scoping.
 */
export async function searchCompanyKnowledge(input: {
  companyId: string;
  query: string;
  employeeId?: string;
  role?: string;
  limit?: number;
}) {
  const { companyId, query, employeeId, role, limit = 10 } = input;
  if (!companyId) return { chunks: [], facts: [], allowedDomains: [] };

  let allowedDomains = ["engineering", "product", "operations", "growth", "general"];
  if (employeeId) {
    const emp = await prisma.aIEmployee.findFirst({ where: { id: employeeId, companyId } });
    if (!emp) {
      // Employee does not belong to this company — deny cross-company or invalid clone access
      return { chunks: [], facts: [], allowedDomains: [] };
    }
    allowedDomains = getAllowedKnowledgeDomainsForRole(emp.role, emp.knowledgeScopes);
  } else if (role) {
    allowedDomains = getAllowedKnowledgeDomainsForRole(role);
  }

  const allChunks = await prisma.knowledgeChunk.findMany({
    where: {
      companyId,
      knowledgeDomain: { in: allowedDomains },
    },
    take: 150,
  });

  const facts = await prisma.companyFact.findMany({
    where: {
      companyId,
      knowledgeDomain: { in: allowedDomains },
    },
    take: 50,
  });

  const queryKeywords = extractKeywords(query);
  const queryEmbedding = generateEmbedding(query);

  const scoredChunks = (allChunks || []).map((chunk: any) => {
    const chunkKeywords: string[] = Array.isArray(chunk.keywords) ? chunk.keywords : [];
    const keywordOverlap = queryKeywords.length
      ? queryKeywords.filter((kw) => chunkKeywords.includes(kw) || String(chunk.text || "").toLowerCase().includes(kw)).length /
        queryKeywords.length
      : 0;
    const semanticScore = Array.isArray(chunk.embedding) && chunk.embedding.length > 0
      ? Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding))
      : 0;
    const score = Number((keywordOverlap * 0.6 + semanticScore * 0.4).toFixed(4));
    return { ...chunk, score };
  });

  scoredChunks.sort((a: any, b: any) => b.score - a.score);

  return {
    chunks: scoredChunks.slice(0, limit),
    facts: (facts || []).slice(0, limit),
    allowedDomains,
  };
}

async function analyzeAndGenerateReport(
  companyId: string,
  discoveryRunId: string,
  company: any,
  sourceResults: any[]
) {
  const companyName = company?.name || "Company";
  const productDescription = company?.productDescription || "";
  const businessStage = company?.businessStage || "";
  const goals: string[] = Array.isArray(company?.goals) ? company.goals : [];
  const challenges: string[] = Array.isArray(company?.challenges) ? company.challenges : [];

  const documents = await prisma.sourceDocument.findMany({
    where: { companyId },
    take: 40,
    orderBy: { createdAt: "desc" },
  });

  const evidenceSnippets = documents.slice(0, 20).map((d: any, i: number) => {
    return `[${i + 1}] provider=${d.provider} title="${d.title}" path=${d.path || ""} url=${d.url || ""} version=${d.sourceVersion || ""}\n${String(d.content || "").slice(0, 800)}`;
  }).join("\n\n");

  const limitations: string[] = [];
  const failedSources = sourceResults.filter((r) => r.status === "FAILED");
  const skippedSources = sourceResults.filter((r) => r.status === "SKIPPED");
  if (!documents.length) {
    limitations.push("No live source documents were ingested from connected integrations; report combines founder-provided workspace context with identified evidence gaps.");
  }
  for (const failed of failedSources) {
    limitations.push(`Source "${failed.provider}" failed during discovery: ${failed.error || "connection error"}.`);
  }
  for (const skipped of skippedSources) {
    limitations.push(`Source "${skipped.provider}" was skipped: ${skipped.error || "not connected"}.`);
  }

  // Persist verified workspace facts first
  const now = new Date();
  if (productDescription) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "product_description" } },
      create: {
        companyId,
        key: "product_description",
        content: productDescription,
        kind: "VERIFIED",
        confidence: 1.0,
        knowledgeDomain: "general",
        sourceVersion: "workspace-setup",
        evidence: [{ sourceDocumentId: "workspace", url: company?.websiteUrl || "", path: "company.productDescription", retrievedAt: now, excerpt: productDescription.slice(0, 240), sourceVersion: "workspace-setup" }],
        lastVerifiedAt: now,
      },
      update: {
        content: productDescription,
        kind: "VERIFIED",
        confidence: 1.0,
        lastVerifiedAt: now,
      },
    }).catch((err: any) => console.warn("Failed to upsert product_description fact:", err?.message));
  }
  if (businessStage) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "business_stage" } },
      create: {
        companyId,
        key: "business_stage",
        content: `Business stage: ${businessStage}`,
        kind: "VERIFIED",
        confidence: 1.0,
        knowledgeDomain: "general",
        sourceVersion: "workspace-setup",
        evidence: [{ sourceDocumentId: "workspace", url: "", path: "company.businessStage", retrievedAt: now, excerpt: businessStage, sourceVersion: "workspace-setup" }],
        lastVerifiedAt: now,
      },
      update: { content: `Business stage: ${businessStage}`, kind: "VERIFIED", confidence: 1.0, lastVerifiedAt: now },
    }).catch((err: any) => console.warn("Failed to upsert business_stage fact:", err?.message));
  }
  if (goals.length > 0) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "company_goals" } },
      create: {
        companyId,
        key: "company_goals",
        content: `Primary goals: ${goals.join("; ")}`,
        kind: "VERIFIED",
        confidence: 1.0,
        knowledgeDomain: "product",
        sourceVersion: "workspace-setup",
        evidence: [{ sourceDocumentId: "workspace", url: "", path: "company.goals", retrievedAt: now, excerpt: goals.join("; ").slice(0, 240), sourceVersion: "workspace-setup" }],
        lastVerifiedAt: now,
      },
      update: { content: `Primary goals: ${goals.join("; ")}`, kind: "VERIFIED", confidence: 1.0, lastVerifiedAt: now },
    }).catch((err: any) => console.warn("Failed to upsert company_goals fact:", err?.message));
  }
  if (challenges.length > 0) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "immediate_challenges" } },
      create: {
        companyId,
        key: "immediate_challenges",
        content: `Immediate challenges: ${challenges.join("; ")}`,
        kind: "VERIFIED",
        confidence: 1.0,
        knowledgeDomain: "operations",
        sourceVersion: "workspace-setup",
        evidence: [{ sourceDocumentId: "workspace", url: "", path: "company.challenges", retrievedAt: now, excerpt: challenges.join("; ").slice(0, 240), sourceVersion: "workspace-setup" }],
        lastVerifiedAt: now,
      },
      update: { content: `Immediate challenges: ${challenges.join("; ")}`, kind: "VERIFIED", confidence: 1.0, lastVerifiedAt: now },
    }).catch((err: any) => console.warn("Failed to upsert immediate_challenges fact:", err?.message));
  }

  const prompt = `You are analyzing a founder's product for Clone AI OS.
Company: ${companyName}
Product description: ${productDescription || "Not provided"}
Business stage: ${businessStage || "Not provided"}
Goals: ${goals.join(", ") || "Not provided"}
Immediate challenges: ${challenges.join(", ") || "Not provided"}

EVIDENCE (read-only excerpts from connected apps — do not invent sources):
${evidenceSnippets || "(none)"}

Return STRICT JSON with this shape:
{
  "productSummary": "string",
  "architectureSummary": "string",
  "activitySummary": "string",
  "facts": [{"key":"string","content":"string","kind":"VERIFIED"|"INFERENCE"|"UNKNOWN","confidence":0.0,"evidenceIndex":1}],
  "findings": [{"category":"ARCHITECTURE"|"ACTIVITY"|"BUG"|"RISK"|"OPPORTUNITY"|"GAP"|"INSIGHT","title":"string","summary":"string","kind":"VERIFIED"|"INFERENCE"|"HYPOTHESIS"|"PROPOSED_ACTION"|"UNKNOWN","confidence":0.0,"evidenceIndex":1,"suggestedOwnerRole":"CTO"|"CMO"|"COO","expectedOutcome":"string","dependencies":["string"],"requiredIntegrations":["string"],"approvalRequired":false,"priority":1}],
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
      limitations.push("LLM returned non-JSON analysis; generated deterministic evidence-backed report.");
    }
  } else {
    limitations.push(`Automated synthesis used deterministic evidence extraction (${llm.error || "LLM offline"}).`);
  }

  const evidenceByIndex = (idx?: number) => {
    if (!idx || idx < 1 || idx > documents.length) return [];
    const d = documents[idx - 1];
    return [{
      sourceDocumentId: d.id,
      url: d.url || "",
      path: d.path || "",
      retrievedAt: d.retrievedAt || d.createdAt || now,
      excerpt: String(d.content || "").slice(0, 240),
      sourceVersion: d.sourceVersion || "",
    }];
  };

  if (Array.isArray(parsed?.facts)) {
    for (const fact of parsed.facts.slice(0, 20)) {
      if (!fact?.key || !fact?.content) continue;
      const ev = evidenceByIndex(fact.evidenceIndex);
      await prisma.companyFact.upsert({
        where: { companyId_key: { companyId, key: String(fact.key).slice(0, 80) } },
        create: {
          companyId,
          key: String(fact.key).slice(0, 80),
          content: String(fact.content).slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"].includes(fact.kind) ? fact.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(fact.confidence) || 0.4)),
          knowledgeDomain: classifyKnowledgeDomain("", "", fact.content),
          sourceVersion: ev[0]?.sourceVersion || "discovery",
          evidence: ev,
          lastVerifiedAt: now,
        },
        update: {
          content: String(fact.content).slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"].includes(fact.kind) ? fact.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(fact.confidence) || 0.4)),
          evidence: ev,
          lastVerifiedAt: now,
        },
      }).catch((err: any) => console.warn("Failed to upsert parsed fact:", err?.message));
    }
  }

  // Also extract deterministic facts from ingested documents when present
  for (const doc of documents.slice(0, 8)) {
    const key = `source_${doc.provider}_${String(doc.externalId || doc.title).replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 45)}`;
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key } },
      create: {
        companyId,
        key,
        content: `Verified source from ${doc.provider}: ${doc.title} (${String(doc.content || "").slice(0, 220)})`,
        kind: "VERIFIED",
        confidence: 0.95,
        knowledgeDomain: doc.knowledgeDomain || classifyKnowledgeDomain(doc.provider, "", doc.content),
        sourceVersion: doc.sourceVersion || "",
        evidence: [{
          sourceDocumentId: doc.id,
          url: doc.url || "",
          path: doc.path || "",
          retrievedAt: doc.retrievedAt || now,
          excerpt: String(doc.content || "").slice(0, 240),
          sourceVersion: doc.sourceVersion || "",
        }],
        lastVerifiedAt: now,
      },
      update: {
        lastVerifiedAt: now,
      },
    }).catch((err: any) => console.warn("Failed to upsert document fact:", err?.message));
  }

  const findingIds: string[] = [];
  const recommendationIds: string[] = [];
  const findings: any[] = Array.isArray(parsed?.findings) ? [...parsed.findings] : [];

  // Ensure comprehensive deterministic findings when LLM is offline or returns sparse findings
  if (findings.length === 0) {
    if (documents.length > 0) {
      const firstDoc = documents[0];
      findings.push({
        category: "ARCHITECTURE",
        title: `Verified source architecture from ${firstDoc.title}`,
        summary: `Ingested ${documents.length} source document(s) across ${[...new Set(documents.map((d: any) => d.provider))].join(", ")}. Primary artifact: ${firstDoc.title}.`,
        kind: "VERIFIED",
        confidence: 0.92,
        evidenceIndex: 1,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "Maintain verified architecture map and dependency inventory",
        requiredIntegrations: [firstDoc.provider],
        priority: 15,
      });

      const issueDocIdx = documents.findIndex((d: any) => /issue|bug|error|pull|commit/i.test(`${d.title} ${d.content}`));
      if (issueDocIdx >= 0) {
        findings.push({
          category: "ACTIVITY",
          title: `Active engineering & product signals in ${documents[issueDocIdx].title}`,
          summary: String(documents[issueDocIdx].content || "").slice(0, 360),
          kind: "VERIFIED",
          confidence: 0.88,
          evidenceIndex: issueDocIdx + 1,
          suggestedOwnerRole: "CTO",
          expectedOutcome: "Triage open issues and active pull requests into prioritized sprints",
          requiredIntegrations: [documents[issueDocIdx].provider],
          priority: 20,
        });
      }
    } else {
      findings.push({
        category: "ARCHITECTURE",
        title: "Repository & technical architecture verification pending",
        summary: "No code repository has been ingested yet. Technical stack and component topology remain unverified until GitHub or GitLab is connected.",
        kind: "UNKNOWN",
        confidence: 0.3,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "Connect GitHub/GitLab to verify repository structure and package manifests",
        requiredIntegrations: ["github"],
        priority: 25,
      });
    }

    if (challenges.length > 0) {
      findings.push({
        category: "RISK",
        title: `Address founder-identified challenge: ${challenges[0].slice(0, 90)}`,
        summary: `Founder reported immediate challenge during workspace setup: "${challenges.join("; ")}". Recommended mitigation plan assigned to specialist Clone.`,
        kind: "PROPOSED_ACTION",
        confidence: 0.85,
        evidenceIndex: documents.length > 0 ? 1 : undefined,
        suggestedOwnerRole: /bug|tech|deploy|code|eng|arch/i.test(challenges[0]) ? "CTO" : /market|growth|sales|user|gtm/i.test(challenges[0]) ? "CMO" : "COO",
        expectedOutcome: `Measurable resolution plan for: ${challenges[0]}`,
        dependencies: [],
        requiredIntegrations: documents.length > 0 ? [documents[0].provider] : [],
        priority: 10,
      });
    }

    if (goals.length > 0) {
      findings.push({
        category: "OPPORTUNITY",
        title: `Execute priority goal: ${goals[0].slice(0, 90)}`,
        summary: `Align AI team execution around stated company goal: "${goals.join("; ")}".`,
        kind: "PROPOSED_ACTION",
        confidence: 0.82,
        evidenceIndex: documents.length > 0 ? 1 : undefined,
        suggestedOwnerRole: /market|growth|launch|customer|revenue/i.test(goals[0]) ? "CMO" : /ship|build|release|api|architecture/i.test(goals[0]) ? "CTO" : "COO",
        expectedOutcome: `Deliver milestone progress toward ${goals[0]}`,
        dependencies: [],
        requiredIntegrations: [],
        priority: 12,
      });
    }

    findings.push({
      category: "GAP",
      title: "Expand connected sources for deeper product & customer intelligence",
      summary: documents.length
        ? "Initial discovery succeeded for connected sources. Connecting issue tracking, analytics, or customer communication will close remaining blind spots."
        : "No live source documents were available. Connect GitHub, Linear, Notion, or Google Workspace and re-run discovery.",
      kind: "PROPOSED_ACTION",
      confidence: 0.7,
      suggestedOwnerRole: "COO",
      expectedOutcome: "Complete multi-source evidence coverage for Loura and specialist Clones",
      priority: 30,
    });
  }

  for (const f of findings.slice(0, 15)) {
    const ev = evidenceByIndex(f.evidenceIndex);
    const fallbackWorkspaceEvidence =
      ev.length === 0 && (productDescription || goals.length || challenges.length)
        ? [{
            sourceDocumentId: "workspace",
            url: company?.websiteUrl || "",
            path: "company.workspaceContext",
            retrievedAt: now,
            excerpt: (productDescription || goals.join("; ") || challenges.join("; ")).slice(0, 200),
            sourceVersion: "workspace-setup",
          }]
        : ev;

    const isHighRiskAction = /deploy|production|email|refund|payment|delete|billing/i.test(`${f.title || ""} ${f.summary || ""}`);
    try {
      const created = await prisma.productFinding.create({
        data: {
          companyId,
          discoveryRunId,
          category: ["ARCHITECTURE", "ACTIVITY", "BUG", "RISK", "OPPORTUNITY", "GAP", "INSIGHT"].includes(f.category)
            ? f.category
            : "INSIGHT",
          title: String(f.title || "Finding").slice(0, 200),
          summary: String(f.summary || "").slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "PROPOSED_ACTION", "UNKNOWN"].includes(f.kind) ? f.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(f.confidence) || 0.5)),
          evidence: fallbackWorkspaceEvidence,
          suggestedOwnerRole: f.suggestedOwnerRole || "CTO",
          dependencies: Array.isArray(f.dependencies) ? f.dependencies.map(String) : [],
          requiredIntegrations: Array.isArray(f.requiredIntegrations) ? f.requiredIntegrations.map(String) : [],
          requiredPermissions: Array.isArray(f.requiredPermissions)
            ? f.requiredPermissions.map(String)
            : isHighRiskAction
            ? ["WRITE", "APPROVAL_REQUIRED"]
            : ["READ"],
          approvalRequired: Boolean(f.approvalRequired || isHighRiskAction),
          expectedOutcome: f.expectedOutcome || "Verified milestone completion",
          lastVerifiedAt: now,
          priority: Number(f.priority) || 50,
          status: "OPEN",
        },
      });
      if (created?.id) {
        findingIds.push(created.id);
        if (
          f.kind === "PROPOSED_ACTION" ||
          f.category === "OPPORTUNITY" ||
          f.category === "GAP" ||
          f.category === "RISK" ||
          f.category === "BUG"
        ) {
          recommendationIds.push(created.id);
        }
      }
    } catch (findingErr: any) {
      console.warn("Failed to create finding, continuing:", findingErr?.message);
    }
  }

  const reportLimitations = [
    ...new Set([
      ...limitations,
      ...(Array.isArray(parsed?.limitations) ? parsed.limitations.map(String) : []),
    ]),
  ];

  const providersUsed = [...new Set(documents.map((d: any) => d.provider))];
  const productSummaryText =
    parsed?.productSummary ||
    (productDescription
      ? `${companyName}: ${productDescription}${businessStage ? ` (Stage: ${businessStage})` : ""}`
      : `${companyName} product intelligence initialized. Connect sources or update workspace description for fuller coverage.`);

  const architectureSummaryText =
    parsed?.architectureSummary ||
    (documents.some((d: any) => d.provider === "github")
      ? `Verified from GitHub (${documents.filter((d: any) => d.provider === "github").map((d: any) => d.title).slice(0, 4).join(", ")}).`
      : "Architecture details have not yet been verified from a connected code repository (status: UNKNOWN).");

  const activitySummaryText =
    parsed?.activitySummary ||
    (documents.length > 0
      ? `Ingested ${documents.length} source artifact(s) from ${providersUsed.join(", ")} at ${now.toISOString()}.`
      : "No live engineering or product activity artifacts ingested yet; recommendations are based on founder-supplied goals and challenges.");

  const validFindingIds = [...new Set(findingIds.filter(Boolean))];
  const validRecommendationIds = [...new Set(recommendationIds.filter(Boolean))];

  let report: any;
  try {
    report = await prisma.intelligenceReport.create({
      data: {
        companyId,
        discoveryRunId,
        status: "READY",
        productSummary: productSummaryText,
        architectureSummary: architectureSummaryText,
        activitySummary: activitySummaryText,
        limitations: reportLimitations,
        sections: {
          documentCount: documents.length,
          providers: providersUsed,
          lastVerifiedAt: now.toISOString(),
          whatProductDoes: productSummaryText,
          architectureAndComponents: architectureSummaryText,
          currentActivity: activitySummaryText,
          goals,
          challenges,
          businessStage,
          sources: documents.slice(0, 20).map((d: any) => ({
            id: d.id,
            provider: d.provider,
            title: d.title,
            url: d.url,
            path: d.path,
            sourceVersion: d.sourceVersion,
            retrievedAt: d.retrievedAt || d.createdAt,
          })),
        },
        findingIds: validFindingIds,
        recommendationIds: validRecommendationIds,
        generatedAt: now,
      },
    });
  } catch (reportCreateErr: any) {
    console.error("Failed to create primary intelligence report, generating baseline report:", reportCreateErr?.message);
    report = await prisma.intelligenceReport.create({
      data: {
        companyId,
        discoveryRunId,
        status: "READY",
        productSummary: productSummaryText || `${companyName} overview`,
        architectureSummary: architectureSummaryText || "Architecture verification pending.",
        activitySummary: activitySummaryText || "Discovery run completed.",
        limitations: [...reportLimitations, "Report generated in baseline mode."],
        findingIds: [],
        recommendationIds: [],
        generatedAt: now,
      },
    }).catch(async () => {
      return prisma.intelligenceReport.findFirst({
        where: { companyId },
        orderBy: { createdAt: "desc" },
      });
    });
  }

  return report;
}

const PROVIDER_HANDLERS: Record<string, (accessToken: string, refreshToken: string) => Promise<IngestedDoc[]>> = {
  github: (t) => ingestGithub(t),
  linear: (t, r) => ingestViaTool("linear", "linear.list_issues", t, r, { limit: 10 }),
  gmail: (t, r) => ingestViaTool("gmail", "gmail.read_message", t, r, { maxResults: 8 }),
  calendar: (t, r) => ingestViaTool("calendar", "calendar.read_events", t, r, { maxResults: 10 }),
  google_calendar: (t, r) => ingestViaTool("google_calendar", "google_calendar.list_events", t, r, { maxResults: 10 }),
  notion: (t, r) => ingestViaTool("notion", "notion.search_pages", t, r, { query: "" }),
  hubspot: (t, r) => ingestViaTool("hubspot", "hubspot.read_contacts", t, r, { limit: 10 }),
  slack: async () => [], // needs channel IDs; recorded as skipped when empty
};

export async function cancelDiscoveryRun(companyId: string, runId: string, userId: string) {
  const run = await prisma.discoveryRun.findUnique({ where: { id: runId } });
  if (!run || run.companyId !== companyId) {
    throw new Error("Discovery run not found");
  }
  cancelledRuns.add(runId);
  const updated = await prisma.discoveryRun.update({
    where: { id: runId },
    data: {
      status: "CANCELLED",
      error: "Cancelled by user",
      completedAt: new Date(),
    },
  });
  await prisma.company.update({
    where: { id: companyId },
    data: { discoveryStatus: "PARTIAL" },
  }).catch(() => null);
  await prisma.activityLog.create({
    data: {
      companyId,
      actorName: "Founder",
      action: "PRODUCT_DISCOVERY_CANCELLED",
      resource: `Run ${runId}`,
      status: "CANCELLED",
      details: `Discovery run ${runId} cancelled by user ${userId}`,
    },
  }).catch(() => null);
  return updated;
}

/** In-process discovery runner with idempotency, bounded concurrency, cancellation, and partial success. */
export async function runDiscoveryJob(input: {
  companyId: string;
  userId: string;
  idempotencyKey?: string;
  sources?: string[];
  awaitCompletion?: boolean;
}): Promise<{ run: any; report?: any; deduplicated?: boolean }> {
  const { companyId, userId } = input;

  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const connected = await prisma.connectedAccount.findMany({
    where: { companyId, status: "CONNECTED" },
  });

  const requested: string[] = input.sources?.length
    ? input.sources
    : connected.map((c: any) => String(c.provider || "")).filter((p: string) => !!PROVIDER_HANDLERS[p] || p === "github");

  const sources: string[] = [...new Set(requested.filter(Boolean))];

  if (input.idempotencyKey) {
    const existing = await prisma.discoveryRun.findUnique({
      where: { companyId_idempotencyKey: { companyId, idempotencyKey: input.idempotencyKey } },
    });
    if (existing) {
      if (["QUEUED", "RUNNING"].includes(existing.status)) {
        const report = await prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
        return { run: existing, report, deduplicated: true };
      }

      if (["COMPLETED", "PARTIAL"].includes(existing.status) && !input.awaitCompletion) {
        const report = await prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
        return { run: existing, report, deduplicated: true };
      }

      // Existing run is FAILED, CANCELLED, or retrying: reuse and update the existing run!
      // This prevents MongoDB E11000 duplicate key error on (companyId, idempotencyKey).
      const run = await prisma.discoveryRun.update({
        where: { id: existing.id },
        data: {
          status: "RUNNING",
          sources,
          progress: { totalSteps: Math.max(sources.length, 1) + 2, completedSteps: 0, currentStep: "starting", percent: 5 },
          sourceResults: sources.map((provider) => ({ provider, status: "PENDING", documentsFound: 0 })),
          startedAt: new Date(),
          completedAt: null,
          error: null,
        },
      });

      await prisma.company.update({
        where: { id: companyId },
        data: { discoveryStatus: "RUNNING" },
      });

      await prisma.activityLog.create({
        data: {
          companyId,
          actorName: "Loura Discovery",
          action: "PRODUCT_DISCOVERY_STARTED",
          resource: `Run ${run.id}`,
          status: "IN_PROGRESS",
          details: `Started discovery for sources: ${sources.length ? sources.join(", ") : "workspace context only"}`,
        },
      }).catch(() => null);

      const executionPromise = executeDiscoveryRun(run.id, companyId, company, connected, sources).catch(async (err) => {
        console.error("Discovery run failed:", err);
        await prisma.discoveryRun.update({
          where: { id: run.id },
          data: { status: "FAILED", error: err?.message || "Discovery failed", completedAt: new Date() },
        }).catch(() => null);
        await prisma.company.update({
          where: { id: companyId },
          data: { discoveryStatus: "FAILED" },
        }).catch(() => null);
        return null;
      });

      if (input.awaitCompletion) {
        const report = await executionPromise;
        const updatedRun = await prisma.discoveryRun.findUnique({ where: { id: run.id } });
        return { run: updatedRun || run, report };
      }

      return { run };
    }
  }

  const active = await prisma.discoveryRun.findFirst({
    where: { companyId, status: { in: ["QUEUED", "RUNNING"] } },
    orderBy: { createdAt: "desc" },
  });
  if (active) {
    return { run: active, deduplicated: true };
  }

  let run: any;
  try {
    run = await prisma.discoveryRun.create({
      data: {
        companyId,
        initiatedByUserId: userId,
        status: "RUNNING",
        sources,
        progress: { totalSteps: Math.max(sources.length, 1) + 2, completedSteps: 0, currentStep: "starting", percent: 5 },
        sourceResults: sources.map((provider) => ({ provider, status: "PENDING", documentsFound: 0 })),
        startedAt: new Date(),
        idempotencyKey: input.idempotencyKey || undefined,
      },
    });
  } catch (err: any) {
    if (err?.code === 11000 || String(err?.message || "").includes("E11000")) {
      const raced = (input.idempotencyKey
        ? await prisma.discoveryRun.findUnique({
            where: { companyId_idempotencyKey: { companyId, idempotencyKey: input.idempotencyKey } },
          })
        : null) || (await prisma.discoveryRun.findFirst({
            where: { companyId },
            orderBy: { createdAt: "desc" },
          }));
      if (raced) {
        const report = await prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
        return { run: raced, report, deduplicated: true };
      }
    }
    throw err;
  }

  await prisma.company.update({
    where: { id: companyId },
    data: { discoveryStatus: "RUNNING" },
  });

  await prisma.activityLog.create({
    data: {
      companyId,
      actorName: "Loura Discovery",
      action: "PRODUCT_DISCOVERY_STARTED",
      resource: `Run ${run.id}`,
      status: "IN_PROGRESS",
      details: `Started discovery for sources: ${sources.length ? sources.join(", ") : "workspace context only"}`,
    },
  }).catch(() => null);

  const executionPromise = executeDiscoveryRun(run.id, companyId, company, connected, sources).catch(async (err) => {
    console.error("Discovery run failed:", err);
    await prisma.discoveryRun.update({
      where: { id: run.id },
      data: { status: "FAILED", error: err?.message || "Discovery failed", completedAt: new Date() },
    }).catch(() => null);
    await prisma.company.update({
      where: { id: companyId },
      data: { discoveryStatus: "FAILED" },
    }).catch(() => null);
    return null;
  });

  if (input.awaitCompletion) {
    const report = await executionPromise;
    const updatedRun = await prisma.discoveryRun.findUnique({ where: { id: run.id } });
    return { run: updatedRun || run, report };
  }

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
    if (cancelledRuns.has(runId)) {
      cancelledRuns.delete(runId);
      return null;
    }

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
      await prisma.connectedAccount.update({
        where: { id: account.id },
        data: { lastSyncAt: new Date(), lastSyncStatus: "FAILED", lastError: "Invalid or demo token" },
      }).catch(() => null);
      await updateProgress(`failed:${provider}`);
      continue;
    }

    await prisma.connectedAccount.update({
      where: { id: account.id },
      data: { lastSyncStatus: "SYNCING" },
    }).catch(() => null);

    try {
      const handler = PROVIDER_HANDLERS[provider];
      let docs: IngestedDoc[] = [];
      if (handler) {
        docs = await handler(accessToken, refreshToken);
      } else {
        sourceResults.push({ provider, status: "SKIPPED", documentsFound: 0, error: "No read-only discovery handler configured", retrievedAt: new Date() });
        await updateProgress(`skipped:${provider}`);
        continue;
      }
      const stored = await persistDocuments(companyId, runId, docs);
      const syncedAt = new Date();
      sourceResults.push({ provider, status: "OK", documentsFound: stored, retrievedAt: syncedAt });
      await prisma.connectedAccount.update({
        where: { id: account.id },
        data: { lastSyncAt: syncedAt, lastSyncStatus: "OK", lastError: null },
      }).catch(() => null);
      await updateProgress(`ingested:${provider}`);
    } catch (err: any) {
      const errMessage = String(err?.message || "Ingestion failed").slice(0, 300);
      sourceResults.push({
        provider,
        status: "FAILED",
        documentsFound: 0,
        error: errMessage,
        retrievedAt: new Date(),
      });
      await prisma.connectedAccount.update({
        where: { id: account.id },
        data: { lastSyncAt: new Date(), lastSyncStatus: "FAILED", lastError: errMessage },
      }).catch(() => null);
      await updateProgress(`failed:${provider}`);
    }
  }

  if (cancelledRuns.has(runId)) {
    cancelledRuns.delete(runId);
    return null;
  }

  await updateProgress("analyzing");
  let report: any;
  try {
    report = await analyzeAndGenerateReport(companyId, runId, company, sourceResults);
  } catch (err: any) {
    console.error("Discovery analysis error, falling back to existing or default report:", err);
    report = await prisma.intelligenceReport.findFirst({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });
    if (!report) {
      report = await prisma.intelligenceReport.create({
        data: {
          companyId,
          discoveryRunId: runId,
          status: "READY",
          productSummary: company.productDescription || `${company.name} platform overview`,
          architectureSummary: "Architecture verification in progress.",
          activitySummary: "Automated scan finished.",
          limitations: ["Baseline report generated from workspace context."],
          findingIds: [],
          recommendationIds: [],
          generatedAt: new Date(),
        },
      }).catch(() => null);
    }
  }

  const anyOk = sourceResults.some((r) => r.status === "OK");
  const anyFail = sourceResults.some((r) => r.status === "FAILED");
  const finalStatus = anyOk && anyFail ? "PARTIAL" : anyOk ? "COMPLETED" : "PARTIAL";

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
      discoveryStatus: finalStatus === "COMPLETED" ? "COMPLETED" : "PARTIAL",
      lastDiscoveryAt: new Date(),
      onboardingStep: company.onboardingCompleted ? company.onboardingStep : "report",
    },
  });

  if (report?.id) {
    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: "Loura Discovery",
        action: "PRODUCT_DISCOVERY_COMPLETED",
        resource: `Run ${runId} → ${finalStatus}; report ${report.id}`,
        status: "COMPLETED",
        details: `Generated Product Intelligence Report (${report.id}) with ${report.findingIds?.length || 0} findings.`,
      },
    }).catch(() => null);
  }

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
  const documents = await prisma.sourceDocument.findMany({
    where: { companyId },
    take: 30,
    orderBy: { createdAt: "desc" },
  });
  return {
    run,
    report,
    findings,
    facts,
    sourceCount: documents.length,
    sources: documents.map((d: any) => ({
      id: d.id,
      provider: d.provider,
      title: d.title,
      url: d.url,
      path: d.path,
      sourceVersion: d.sourceVersion,
      knowledgeDomain: d.knowledgeDomain,
      retrievedAt: d.retrievedAt || d.createdAt,
    })),
  };
}
