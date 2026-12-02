/**
 * Product Discovery Engine — intelligent read-only ingestion & synthesis across connected apps.
 * Never modifies source systems. Never sends tokens to the LLM.
 */
import { createHash, createDecipheriv } from "crypto";
import { prisma } from "@clone/database";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { callLLM } from "@clone/ai-runtime";

const MAX_DOCS_PER_PROVIDER = 20;
const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 100;
const REQUEST_TIMEOUT_MS = 8500;
const MAX_RETRIES = 2;
const BOUNDED_CONCURRENCY = 3;
const STALE_RUN_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes

const cancelledRuns = new Set<string>();

function getEncryptionKey(): Buffer {
  const raw = (process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64)).trim();
  const hex = /^[0-9a-fA-F]{64}$/.test(raw) ? raw : "0".repeat(64);
  return Buffer.from(hex, "hex");
}

export function decryptToken(encryptedBase64: string): string {
  try {
    const buf = Buffer.from(encryptedBase64, "base64");
    if (buf.length < 33) return "";
    const iv = buf.subarray(0, 16);
    const tag = buf.subarray(16, 32);
    const encrypted = buf.subarray(32);
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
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
  if (
    p === "github" ||
    p === "gitlab" ||
    p === "sentry" ||
    p === "vercel" ||
    k.includes("repo") ||
    k.includes("commit") ||
    k.includes("pull") ||
    k.includes("deploy") ||
    k.includes("workflow")
  ) {
    return "engineering";
  }
  if (p === "linear" || p === "jira" || p === "notion" || k.includes("issue") || k.includes("roadmap")) {
    return "product";
  }
  if (
    p === "hubspot" ||
    p === "stripe" ||
    p === "posthog" ||
    p === "mixpanel" ||
    p === "youtube" ||
    p === "x" ||
    p === "linkedin" ||
    p === "tiktok" ||
    p === "facebook" ||
    p === "instagram" ||
    p === "canva" ||
    k.includes("crm") ||
    k.includes("customer") ||
    k.includes("social")
  ) {
    return "growth";
  }
  if (p === "calendar" || p === "google_calendar" || p === "slack" || p === "gmail" || p === "gdrive" || p === "sheets") {
    return "operations";
  }
  if (/architecture|typescript|database|deploy|bug|stack|vercel|ci\/cd|build/.test(t)) return "engineering";
  if (/marketing|campaign|revenue|customer|funnel|pricing|audience|channel|tweet|video/.test(t)) return "growth";
  return "general";
}

export function getAllowedKnowledgeDomainsForRole(role?: string, explicitScopes?: string[]): string[] {
  if (Array.isArray(explicitScopes) && explicitScopes.length > 0) {
    return [...new Set([...explicitScopes, "general"])];
  }
  const r = String(role || "").toUpperCase();
  if (r.includes("NORA") || r.includes("LOURA") || r.includes("FOUNDER") || r.includes("CHIEF OF STAFF") || r.includes("CEO")) {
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

type ProviderHandlerContext = {
  company?: any;
  account?: any;
};

function parseGithubRepoSlug(raw?: string): string | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  const match = cleaned.match(/(?:github\.com\/)?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)$/);
  return match ? match[1] : null;
}

// ─── Provider Read-Only Ingestion Handlers ───────────────────────────────────

async function ingestGithub(accessToken: string, ctx?: ProviderHandlerContext): Promise<IngestedDoc[]> {
  const docs: IngestedDoc[] = [];
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "Lloura-Discovery",
  };

  const listRes = await fetchWithTimeoutAndRetry(
    "https://api.github.com/user/repos?per_page=10&sort=updated&affiliation=owner,collaborator,organization_member",
    { headers }
  );
  if (!listRes.ok) throw new Error(`GitHub list repos failed (${listRes.status})`);
  let repos: Array<{
    full_name: string;
    html_url: string;
    description: string | null;
    default_branch: string;
    language: string | null;
    updated_at?: string;
    open_issues_count?: number;
    stargazers_count?: number;
    private?: boolean;
  }> = await listRes.json();

  if (!Array.isArray(repos)) repos = [];

  // Prioritize founder's configured primary repo if present
  const preferredSlug = parseGithubRepoSlug(ctx?.company?.githubRepo);
  if (preferredSlug) {
    const existingIdx = repos.findIndex((r) => r.full_name.toLowerCase() === preferredSlug.toLowerCase());
    if (existingIdx > 0) {
      const [match] = repos.splice(existingIdx, 1);
      repos.unshift(match);
    } else if (existingIdx < 0) {
      try {
        const directRes = await fetchWithTimeoutAndRetry(`https://api.github.com/repos/${preferredSlug}`, { headers });
        if (directRes.ok) {
          const directRepo = await directRes.json();
          if (directRepo?.full_name) repos.unshift(directRepo);
        }
      } catch {}
    }
  }

  for (const repo of repos.slice(0, 4)) {
    docs.push({
      provider: "github",
      externalId: `repo:${repo.full_name}`,
      title: `Repository ${repo.full_name}`,
      url: repo.html_url,
      path: repo.full_name,
      sourceVersion: repo.updated_at || repo.default_branch,
      knowledgeDomain: "engineering",
      content: [
        `Repository: ${repo.full_name}`,
        `Visibility: ${repo.private ? "private" : "public"}`,
        `Description: ${repo.description || "N/A"}`,
        `Primary Language: ${repo.language || "unknown"}`,
        `Default Branch: ${repo.default_branch}`,
        `Open Issues & PRs: ${repo.open_issues_count ?? 0}`,
        `Last Updated: ${repo.updated_at || "unknown"}`,
      ].join("\n"),
      metadata: {
        kind: "repository",
        repo: repo.full_name,
        language: repo.language,
        openIssuesCount: repo.open_issues_count ?? 0,
      },
    });

    const [owner, name] = repo.full_name.split("/");
    if (!owner || !name) continue;
    const repoBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;

    // 1. Inspect root directory structure (+ monorepo apps/packages if present)
    const rootEntryNames = new Set<string>();
    try {
      const dirRes = await fetchWithTimeoutAndRetry(`${repoBase}/contents`, { headers });
      if (dirRes.ok) {
        const entries: any[] = await dirRes.json();
        if (Array.isArray(entries) && entries.length > 0) {
          for (const e of entries) {
            if (e?.name) rootEntryNames.add(String(e.name).toLowerCase());
          }
          const treeLines = entries
            .slice(0, 45)
            .map((e: any) => `${e.type === "dir" ? "[dir]" : "[file]"} ${e.path || e.name}`);

          // Peek inside apps/ or packages/ for monorepo awareness
          const monoDirs = entries
            .filter((e: any) => e.type === "dir" && ["apps", "packages", "services"].includes(String(e.name)))
            .slice(0, 2);
          for (const sub of monoDirs) {
            try {
              const subRes = await fetchWithTimeoutAndRetry(`${repoBase}/contents/${encodeURIComponent(sub.name)}`, { headers });
              if (subRes.ok) {
                const subEntries: any[] = await subRes.json();
                if (Array.isArray(subEntries)) {
                  for (const se of subEntries.slice(0, 12)) {
                    treeLines.push(`  ${se.type === "dir" ? "[dir]" : "[file]"} ${se.path || `${sub.name}/${se.name}`}`);
                  }
                }
              }
            } catch {}
          }

          docs.push({
            provider: "github",
            externalId: `tree:${repo.full_name}`,
            title: `${repo.full_name} directory structure`,
            url: `${repo.html_url}/tree/${repo.default_branch}`,
            path: `${repo.full_name}/`,
            sourceVersion: repo.default_branch,
            knowledgeDomain: "engineering",
            content: `Directory structure for ${repo.full_name}:\n${treeLines.join("\n")}`,
            metadata: { kind: "directory_tree", repo: repo.full_name, entryCount: entries.length },
          });
        }
      }
    } catch {}

    // 2. Inspect README, package manifests, deployment configs (filtered by root directory when known)
    const allCandidates = [
      "README.md",
      "package.json",
      "Cargo.toml",
      "pyproject.toml",
      "go.mod",
      "vercel.json",
      "render.yaml",
      "docs/README.md",
    ];
    const candidateFiles =
      rootEntryNames.size > 0
        ? allCandidates.filter((f) => {
            const top = f.split("/")[0].toLowerCase();
            return rootEntryNames.has(top);
          })
        : allCandidates;
    await mapWithBoundedConcurrency(candidateFiles, BOUNDED_CONCURRENCY, async (file) => {
      if (docs.length >= MAX_DOCS_PER_PROVIDER) return;
      try {
        const fileRes = await fetchWithTimeoutAndRetry(`${repoBase}/contents/${file}`, {
          headers: { ...headers, Accept: "application/vnd.github.raw" },
        });
        if (!fileRes.ok) return;
        const text = (await fileRes.text()).slice(0, 20000);
        const metadata: Record<string, unknown> = { kind: "file", file, repo: repo.full_name };
        if (file === "package.json") {
          try {
            const pkg = JSON.parse(text);
            metadata.packageName = pkg.name;
            metadata.dependencies = Object.keys(pkg.dependencies || {});
            metadata.devDependencies = Object.keys(pkg.devDependencies || {});
            metadata.scripts = Object.keys(pkg.scripts || {});
            metadata.workspaces = pkg.workspaces || [];
          } catch {}
        }
        docs.push({
          provider: "github",
          externalId: `file:${repo.full_name}/${file}`,
          title: `${repo.full_name}/${file}`,
          url: `${repo.html_url}/blob/${repo.default_branch}/${file}`,
          path: `${repo.full_name}/${file}`,
          sourceVersion: fileRes.headers?.get?.("etag") || repo.default_branch,
          knowledgeDomain: "engineering",
          content: text,
          metadata,
        });
      } catch {}
    });

    // 3. Inspect recent commits, open issues, open PRs, and CI workflow runs
    try {
      const [commitsRes, issuesRes, pullsRes, runsRes] = await Promise.all([
        fetchWithTimeoutAndRetry(`${repoBase}/commits?per_page=8`, { headers }).catch(() => null),
        fetchWithTimeoutAndRetry(`${repoBase}/issues?state=open&per_page=10`, { headers }).catch(() => null),
        fetchWithTimeoutAndRetry(`${repoBase}/pulls?state=open&per_page=10`, { headers }).catch(() => null),
        fetchWithTimeoutAndRetry(`${repoBase}/actions/runs?per_page=6`, { headers }).catch(() => null),
      ]);

      if (commitsRes && commitsRes.ok) {
        const commits: any[] = await commitsRes.json();
        if (Array.isArray(commits) && commits.length > 0) {
          const latestSha = commits[0]?.sha?.slice(0, 7) || repo.default_branch;
          const summary = commits
            .slice(0, 8)
            .map((c: any) => {
              const sha = String(c.sha || "").slice(0, 7);
              const msg = String(c.commit?.message || "").split("\n")[0];
              const author = c.commit?.author?.name || c.author?.login || "";
              const date = c.commit?.author?.date || "";
              return `- ${sha}: ${msg}${author ? ` by ${author}` : ""}${date ? ` (${date})` : ""}`;
            })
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
            metadata: { kind: "commits", repo: repo.full_name, count: commits.length, latestSha },
          });
        }
      }

      if (issuesRes && issuesRes.ok) {
        const issues: any[] = await issuesRes.json();
        const pureIssues = (Array.isArray(issues) ? issues : []).filter((i: any) => !i.pull_request);
        if (pureIssues.length > 0) {
          const summary = pureIssues
            .slice(0, 10)
            .map((i: any) => {
              const labels = Array.isArray(i.labels) ? i.labels.map((l: any) => l?.name || l).filter(Boolean).join(", ") : "";
              return `- #${i.number} [${i.state}${labels ? ` | ${labels}` : ""}] ${i.title}: ${String(i.body || "").replace(/\s+/g, " ").slice(0, 220)}`;
            })
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `issues:${repo.full_name}`,
            title: `Open issues in ${repo.full_name}`,
            url: `${repo.html_url}/issues`,
            path: `${repo.full_name}/issues`,
            sourceVersion: String(pureIssues[0]?.updated_at || new Date().toISOString()),
            knowledgeDomain: "engineering",
            content: `Open issues (${pureIssues.length}) in ${repo.full_name}:\n${summary}`,
            metadata: { kind: "issues", repo: repo.full_name, count: pureIssues.length },
          });
        }
      }

      if (pullsRes && pullsRes.ok) {
        const pulls: any[] = await pullsRes.json();
        if (Array.isArray(pulls) && pulls.length > 0) {
          const summary = pulls
            .slice(0, 10)
            .map((pr: any) => {
              const draft = pr.draft ? "DRAFT " : "";
              const updated = pr.updated_at ? ` updated ${pr.updated_at.slice(0, 10)}` : "";
              return `- PR #${pr.number} [${draft}${pr.state}] ${pr.title} (branch: ${pr.head?.ref || ""} -> ${pr.base?.ref || ""}${updated})`;
            })
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `pulls:${repo.full_name}`,
            title: `Open pull requests in ${repo.full_name}`,
            url: `${repo.html_url}/pulls`,
            path: `${repo.full_name}/pulls`,
            sourceVersion: String(pulls[0]?.head?.sha?.slice(0, 7) || new Date().toISOString()),
            knowledgeDomain: "engineering",
            content: `Open pull requests (${pulls.length}) in ${repo.full_name}:\n${summary}`,
            metadata: { kind: "pull_requests", repo: repo.full_name, count: pulls.length },
          });
        }
      }

      if (runsRes && runsRes.ok) {
        const runsData: any = await runsRes.json();
        const runs = Array.isArray(runsData?.workflow_runs) ? runsData.workflow_runs : [];
        if (runs.length > 0) {
          const failingCount = runs.filter((r: any) => r.conclusion === "failure" || r.conclusion === "timed_out").length;
          const summary = runs
            .slice(0, 6)
            .map((r: any) => `- ${r.name || "Workflow"} [${r.conclusion || r.status}] branch=${r.head_branch || ""} commit="${String(r.display_title || "").slice(0, 90)}" (${r.created_at || ""})`)
            .join("\n");
          docs.push({
            provider: "github",
            externalId: `actions:${repo.full_name}`,
            title: `CI workflow runs in ${repo.full_name}`,
            url: `${repo.html_url}/actions`,
            path: `${repo.full_name}/actions`,
            sourceVersion: String(runs[0]?.id || new Date().toISOString()),
            knowledgeDomain: "engineering",
            content: `Recent GitHub Actions runs in ${repo.full_name} (${failingCount} failing of ${runs.length}):\n${summary}`,
            metadata: { kind: "workflow_runs", repo: repo.full_name, total: runs.length, failingCount },
          });
        }
      }
    } catch {}

    if (docs.length >= MAX_DOCS_PER_PROVIDER) break;
  }

  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestVercel(accessToken: string): Promise<IngestedDoc[]> {
  const docs: IngestedDoc[] = [];
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
  };

  const [projectsRes, deploymentsRes] = await Promise.all([
    fetchWithTimeoutAndRetry("https://api.vercel.com/v9/projects?limit=10", { headers }).catch(() => null),
    fetchWithTimeoutAndRetry("https://api.vercel.com/v6/deployments?limit=12", { headers }).catch(() => null),
  ]);

  if (!projectsRes?.ok && !deploymentsRes?.ok) {
    const status = projectsRes?.status || deploymentsRes?.status || 0;
    throw new Error(`Vercel read API failed (${status || "network error"}). Verify projects:read / deployments:read scopes.`);
  }

  if (projectsRes?.ok) {
    const pData: any = await projectsRes.json();
    const projects = Array.isArray(pData?.projects) ? pData.projects : [];
    for (const p of projects.slice(0, 8)) {
      const repo = p.link?.org && p.link?.repo ? `${p.link.org}/${p.link.repo}` : p.link?.repo || "unlinked";
      const prodUrl = p.targets?.production?.url ? `https://${p.targets.production.url}` : "";
      const domains = Array.isArray(p.targets?.production?.alias) ? p.targets.production.alias.slice(0, 4).join(", ") : "";
      docs.push({
        provider: "vercel",
        externalId: `vercel:project:${p.id}`,
        title: `Vercel project: ${p.name}`,
        url: prodUrl || `https://vercel.com/dashboard`,
        path: `vercel/projects/${p.name}`,
        sourceVersion: String(p.updatedAt || "v1"),
        knowledgeDomain: "engineering",
        content: [
          `Vercel Project: ${p.name}`,
          `Framework: ${p.framework || "unknown"}`,
          `Node.js Version: ${p.nodeVersion || "default"}`,
          `Git Repository: ${repo}`,
          `Production URL: ${prodUrl || "none"}`,
          domains ? `Aliases/Domains: ${domains}` : "",
          `Root Directory: ${p.rootDirectory || "/"}`,
        ].filter(Boolean).join("\n"),
        metadata: {
          kind: "vercel_project",
          projectName: p.name,
          framework: p.framework || null,
          repo,
          prodUrl,
        },
      });
    }
  }

  if (deploymentsRes?.ok) {
    const dData: any = await deploymentsRes.json();
    const deployments = Array.isArray(dData?.deployments) ? dData.deployments : [];
    if (deployments.length > 0) {
      const errorDeps = deployments.filter((d: any) => d.state === "ERROR" || d.readyState === "ERROR");
      const readyDeps = deployments.filter((d: any) => d.state === "READY" || d.readyState === "READY");
      const lines = deployments.slice(0, 12).map((d: any) => {
        const state = d.readyState || d.state || "UNKNOWN";
        const target = d.target || "preview";
        const commitMsg = d.meta?.githubCommitMessage || d.meta?.gitCommitMessage || "";
        const branch = d.meta?.githubCommitRef || d.meta?.gitCommitRef || "";
        const created = d.created ? new Date(d.created).toISOString() : "";
        return `- [${state}] ${d.name} (${target}) https://${d.url || ""}${branch ? ` branch=${branch}` : ""}${commitMsg ? ` commit="${String(commitMsg).split("\n")[0].slice(0, 100)}"` : ""}${created ? ` at ${created}` : ""}`;
      });
      docs.push({
        provider: "vercel",
        externalId: "vercel:deployments:recent",
        title: `Vercel deployments (${readyDeps.length} ready, ${errorDeps.length} failed)`,
        url: deployments[0]?.url ? `https://${deployments[0].url}` : "https://vercel.com/dashboard",
        path: "vercel/deployments",
        sourceVersion: String(deployments[0]?.uid || deployments[0]?.created || "v1"),
        knowledgeDomain: "engineering",
        content: `Recent Vercel deployments (${deployments.length} total, ${readyDeps.length} READY, ${errorDeps.length} ERROR):\n${lines.join("\n")}`,
        metadata: {
          kind: "vercel_deployments",
          total: deployments.length,
          readyCount: readyDeps.length,
          errorCount: errorDeps.length,
          latestState: deployments[0]?.readyState || deployments[0]?.state || "UNKNOWN",
        },
      });

      // Fetch build error logs for the most recent failing deployment
      if (errorDeps.length > 0 && errorDeps[0]?.uid) {
        const failed = errorDeps[0];
        try {
          const evRes = await fetchWithTimeoutAndRetry(
            `https://api.vercel.com/v3/deployments/${encodeURIComponent(failed.uid)}/events?limit=25`,
            { headers }
          );
          if (evRes.ok) {
            const events: any[] = await evRes.json();
            const logText = (Array.isArray(events) ? events : [])
              .map((ev: any) => ev?.payload?.text || ev?.text || "")
              .filter(Boolean)
              .slice(-20)
              .join("\n")
              .slice(0, 4000);
            if (logText) {
              docs.push({
                provider: "vercel",
                externalId: `vercel:error:${failed.uid}`,
                title: `Failed Vercel build logs: ${failed.name}`,
                url: failed.inspectorUrl || (failed.url ? `https://${failed.url}` : ""),
                path: `vercel/deployments/${failed.uid}/logs`,
                sourceVersion: String(failed.created || failed.uid),
                knowledgeDomain: "engineering",
                content: `Failed deployment ${failed.name} (${failed.uid}) commit="${failed.meta?.githubCommitMessage || ""}":\n${logText}`,
                metadata: { kind: "vercel_error_logs", deploymentId: failed.uid, projectName: failed.name },
              });
            }
          }
        } catch {}
      }
    }
  }

  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestSlack(accessToken: string): Promise<IngestedDoc[]> {
  const docs: IngestedDoc[] = [];
  const headers = { Authorization: `Bearer ${accessToken}` };

  const listRes = await fetchWithTimeoutAndRetry(
    "https://slack.com/api/conversations.list?types=public_channel,private_channel&exclude_archived=true&limit=20",
    { headers }
  );
  if (!listRes.ok) throw new Error(`Slack conversations.list failed (${listRes.status})`);
  const listData: any = await listRes.json();
  if (!listData?.ok) {
    throw new Error(`Slack API error: ${listData?.error || "failed to list channels"}`);
  }

  const channels: any[] = Array.isArray(listData.channels) ? listData.channels : [];
  if (channels.length > 0) {
    const channelSummary = channels
      .slice(0, 20)
      .map((c: any) => `- #${c.name} (${c.num_members ?? 0} members${c.is_member ? ", bot joined" : ""})${c.purpose?.value ? `: ${String(c.purpose.value).slice(0, 120)}` : ""}`)
      .join("\n");
    docs.push({
      provider: "slack",
      externalId: "slack:channels",
      title: `Slack workspace channels (${channels.length})`,
      path: "slack/channels",
      sourceVersion: String(channels.length),
      knowledgeDomain: "operations",
      content: `Active Slack channels (${channels.length}):\n${channelSummary}`,
      metadata: { kind: "slack_channels", count: channels.length },
    });

    // Read recent messages from up to 4 joined/active channels
    const candidateChannels = channels
      .slice()
      .sort((a: any, b: any) => Number(Boolean(b.is_member)) - Number(Boolean(a.is_member)) || (b.num_members || 0) - (a.num_members || 0))
      .slice(0, 4);

    for (const ch of candidateChannels) {
      try {
        const histRes = await fetchWithTimeoutAndRetry(
          `https://slack.com/api/conversations.history?channel=${encodeURIComponent(ch.id)}&limit=15`,
          { headers }
        );
        if (!histRes.ok) continue;
        const histData: any = await histRes.json();
        if (!histData?.ok || !Array.isArray(histData.messages) || histData.messages.length === 0) continue;
        const msgLines = histData.messages
          .filter((m: any) => m?.text && !m.subtype)
          .slice(0, 12)
          .map((m: any) => `- [${m.ts ? new Date(Number(m.ts) * 1000).toISOString().slice(0, 16) : ""}] ${String(m.text).replace(/\s+/g, " ").slice(0, 240)}`)
          .join("\n");
        if (msgLines) {
          docs.push({
            provider: "slack",
            externalId: `slack:channel:${ch.id}`,
            title: `Slack #${ch.name} recent discussions`,
            path: `slack/#${ch.name}`,
            sourceVersion: String(histData.messages[0]?.ts || "v1"),
            knowledgeDomain: "operations",
            content: `Channel #${ch.name} (${ch.topic?.value || ch.purpose?.value || "general"}):\n${msgLines}`,
            metadata: { kind: "slack_messages", channelName: ch.name, messageCount: histData.messages.length },
          });
        }
      } catch {}
    }
  }

  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestLinear(accessToken: string): Promise<IngestedDoc[]> {
  const query = `
    query DiscoverySnapshot {
      teams(first: 10) {
        nodes { id key name }
      }
      issues(first: 15, orderBy: updatedAt) {
        nodes {
          id
          identifier
          title
          description
          priority
          url
          updatedAt
          state { name type }
          team { key name }
          assignee { name }
          labels(first: 5) { nodes { name } }
        }
      }
    }
  `;
  const res = await fetchWithTimeoutAndRetry("https://api.linear.app/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Linear GraphQL query failed (${res.status})`);
  const payload: any = await res.json();
  if (payload?.errors?.length) {
    throw new Error(`Linear API error: ${payload.errors[0]?.message || "GraphQL error"}`);
  }

  const docs: IngestedDoc[] = [];
  const teams = payload?.data?.teams?.nodes || [];
  if (teams.length > 0) {
    docs.push({
      provider: "linear",
      externalId: "linear:teams",
      title: `Linear teams (${teams.length})`,
      path: "linear/teams",
      sourceVersion: String(teams.length),
      knowledgeDomain: "product",
      content: `Linear teams:\n${teams.map((t: any) => `- ${t.key}: ${t.name}`).join("\n")}`,
      metadata: { kind: "linear_teams", count: teams.length },
    });
  }

  const issues = payload?.data?.issues?.nodes || [];
  for (const issue of issues.slice(0, 15)) {
    const labels = (issue.labels?.nodes || []).map((l: any) => l.name).filter(Boolean).join(", ");
    docs.push({
      provider: "linear",
      externalId: `linear:${issue.id || issue.identifier}`,
      title: `[${issue.identifier}] ${issue.title}`,
      url: issue.url || "",
      path: `linear/${issue.team?.key || "team"}/${issue.identifier}`,
      sourceVersion: issue.updatedAt || "v1",
      knowledgeDomain: "product",
      content: [
        `Issue: ${issue.identifier} — ${issue.title}`,
        `Team: ${issue.team?.name || "N/A"} | State: ${issue.state?.name || "Unknown"} (${issue.state?.type || ""}) | Priority: ${issue.priority ?? 0}`,
        issue.assignee?.name ? `Assignee: ${issue.assignee.name}` : "",
        labels ? `Labels: ${labels}` : "",
        issue.description ? `Description: ${String(issue.description).slice(0, 900)}` : "",
      ].filter(Boolean).join("\n"),
      metadata: { kind: "project_issue", state: issue.state?.name, stateType: issue.state?.type, priority: issue.priority },
    });
  }

  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestNotion(accessToken: string, refreshToken: string): Promise<IngestedDoc[]> {
  // First try provider tool (keeps full compatibility with test mocks)
  const baseDocs = await ingestViaTool("notion", "notion.search_pages", accessToken, refreshToken, { query: "" });
  if (baseDocs.length === 0) return [];

  // Enrich top 5 Notion pages with actual block text content when live API is reachable
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "Notion-Version": "2022-06-28",
  };
  await mapWithBoundedConcurrency(baseDocs.slice(0, 5), 2, async (doc) => {
    if (!doc.externalId || doc.externalId.startsWith("page_mock_")) return;
    try {
      const blocksRes = await fetchWithTimeoutAndRetry(
        `https://api.notion.com/v1/blocks/${encodeURIComponent(doc.externalId)}/children?page_size=25`,
        { headers }
      );
      if (!blocksRes.ok) return;
      const blocksData: any = await blocksRes.json();
      const lines: string[] = [];
      for (const b of blocksData?.results || []) {
        const blockBody = b?.[b?.type];
        const rich = Array.isArray(blockBody?.rich_text)
          ? blockBody.rich_text.map((rt: any) => rt?.plain_text || "").join("")
          : "";
        if (rich.trim()) lines.push(rich.trim());
      }
      if (lines.length > 0) {
        doc.content = `Notion page: ${doc.title}\nURL: ${doc.url || doc.externalId}\n\n${lines.join("\n").slice(0, 4000)}`;
      }
    } catch {}
  });

  return baseDocs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestGDrive(accessToken: string): Promise<IngestedDoc[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const listRes = await fetchWithTimeoutAndRetry(
    "https://www.googleapis.com/drive/v3/files?pageSize=12&orderBy=modifiedTime%20desc&q=trashed%3Dfalse&fields=files(id,name,mimeType,modifiedTime,webViewLink)",
    { headers }
  );
  if (!listRes.ok) throw new Error(`Google Drive list files failed (${listRes.status})`);
  const data: any = await listRes.json();
  const files: any[] = Array.isArray(data?.files) ? data.files : [];
  const docs: IngestedDoc[] = [];

  for (const f of files.slice(0, 10)) {
    let preview = "";
    if (f.mimeType === "application/vnd.google-apps.document" && docs.length < 4) {
      try {
        const expRes = await fetchWithTimeoutAndRetry(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}/export?mimeType=text/plain`,
          { headers }
        );
        if (expRes.ok) {
          preview = (await expRes.text()).slice(0, 3500);
        }
      } catch {}
    }
    docs.push({
      provider: "gdrive",
      externalId: `gdrive:${f.id}`,
      title: f.name || "Drive file",
      url: f.webViewLink || "",
      path: `gdrive/${f.name || f.id}`,
      sourceVersion: f.modifiedTime || "v1",
      knowledgeDomain: "operations",
      content: `Google Drive File: ${f.name}\nType: ${f.mimeType}\nModified: ${f.modifiedTime || ""}${preview ? `\n\nContent:\n${preview}` : ""}`,
      metadata: { kind: "gdrive_file", mimeType: f.mimeType },
    });
  }
  return docs;
}

async function ingestSheets(accessToken: string): Promise<IngestedDoc[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const listRes = await fetchWithTimeoutAndRetry(
    "https://www.googleapis.com/drive/v3/files?pageSize=8&orderBy=modifiedTime%20desc&q=trashed%3Dfalse%20and%20mimeType%3D'application/vnd.google-apps.spreadsheet'&fields=files(id,name,modifiedTime,webViewLink)",
    { headers }
  );
  if (!listRes.ok) throw new Error(`Google Sheets list failed (${listRes.status})`);
  const data: any = await listRes.json();
  const sheets: any[] = Array.isArray(data?.files) ? data.files : [];
  const docs: IngestedDoc[] = [];

  for (const s of sheets.slice(0, 6)) {
    let tabSummary = "";
    try {
      const metaRes = await fetchWithTimeoutAndRetry(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(s.id)}?fields=properties.title,sheets.properties.title`,
        { headers }
      );
      if (metaRes.ok) {
        const meta: any = await metaRes.json();
        const tabs = (meta.sheets || []).map((sh: any) => sh?.properties?.title).filter(Boolean);
        if (tabs.length) tabSummary = `Tabs: ${tabs.join(", ")}`;
      }
    } catch {}
    docs.push({
      provider: "sheets",
      externalId: `sheets:${s.id}`,
      title: s.name || "Spreadsheet",
      url: s.webViewLink || "",
      path: `sheets/${s.name || s.id}`,
      sourceVersion: s.modifiedTime || "v1",
      knowledgeDomain: "operations",
      content: `Google Sheet: ${s.name}\nModified: ${s.modifiedTime || ""}\n${tabSummary}`,
      metadata: { kind: "spreadsheet" },
    });
  }
  return docs;
}

async function ingestHubspot(accessToken: string, refreshToken: string): Promise<IngestedDoc[]> {
  const docs = await ingestViaTool("hubspot", "hubspot.read_contacts", accessToken, refreshToken, { limit: 10 }).catch(() => [] as IngestedDoc[]);
  // Also fetch recent CRM deals for growth/pipeline visibility
  try {
    const dealsRes = await fetchWithTimeoutAndRetry(
      "https://api.hubapi.com/crm/v3/objects/deals?limit=10&properties=dealname,dealstage,amount,closedate",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (dealsRes.ok) {
      const dData: any = await dealsRes.json();
      const deals = Array.isArray(dData?.results) ? dData.results : [];
      if (deals.length > 0) {
        const summary = deals
          .map((d: any) => `- ${d.properties?.dealname || d.id} [stage=${d.properties?.dealstage || "unknown"}] amount=${d.properties?.amount || "N/A"} close=${d.properties?.closedate || ""}`)
          .join("\n");
        docs.push({
          provider: "hubspot",
          externalId: "hubspot:deals",
          title: `HubSpot active deals (${deals.length})`,
          path: "hubspot/deals",
          sourceVersion: String(deals.length),
          knowledgeDomain: "growth",
          content: `HubSpot CRM deals (${deals.length}):\n${summary}`,
          metadata: { kind: "crm_deals", count: deals.length },
        });
      }
    }
  } catch {}
  return docs.slice(0, MAX_DOCS_PER_PROVIDER);
}

async function ingestYouTube(accessToken: string): Promise<IngestedDoc[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const docs: IngestedDoc[] = [];

  const chRes = await fetchWithTimeoutAndRetry(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    { headers }
  );
  if (!chRes.ok) throw new Error(`YouTube channel fetch failed (${chRes.status})`);
  const chData: any = await chRes.json();
  const channel = chData?.items?.[0];
  if (channel) {
    const stats = channel.statistics || {};
    docs.push({
      provider: "youtube",
      externalId: `youtube:channel:${channel.id}`,
      title: `YouTube Channel: ${channel.snippet?.title || "Channel"}`,
      url: `https://www.youtube.com/channel/${channel.id}`,
      path: `youtube/${channel.snippet?.customUrl || channel.id}`,
      sourceVersion: String(stats.videoCount || "v1"),
      knowledgeDomain: "growth",
      content: [
        `YouTube Channel: ${channel.snippet?.title}`,
        `Description: ${String(channel.snippet?.description || "").slice(0, 500)}`,
        `Subscribers: ${stats.subscriberCount ?? "hidden"} | Videos: ${stats.videoCount ?? 0} | Total Views: ${stats.viewCount ?? 0}`,
      ].join("\n"),
      metadata: { kind: "social_channel", subscribers: Number(stats.subscriberCount || 0), videoCount: Number(stats.videoCount || 0) },
    });
  }

  try {
    const vidRes = await fetchWithTimeoutAndRetry(
      "https://www.googleapis.com/youtube/v3/search?part=snippet&forMine=true&type=video&order=date&maxResults=8",
      { headers }
    );
    if (vidRes.ok) {
      const vData: any = await vidRes.json();
      const videos = Array.isArray(vData?.items) ? vData.items : [];
      if (videos.length > 0) {
        const lines = videos
          .map((v: any) => `- ${v.snippet?.title} (${v.snippet?.publishedAt?.slice(0, 10) || ""}): ${String(v.snippet?.description || "").slice(0, 140)}`)
          .join("\n");
        docs.push({
          provider: "youtube",
          externalId: "youtube:recent_videos",
          title: `Recent YouTube videos (${videos.length})`,
          path: "youtube/videos",
          sourceVersion: String(videos[0]?.id?.videoId || "v1"),
          knowledgeDomain: "growth",
          content: `Recent YouTube uploads:\n${lines}`,
          metadata: { kind: "social_posts", count: videos.length },
        });
      }
    }
  } catch {}

  return docs;
}

async function ingestX(accessToken: string): Promise<IngestedDoc[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const meRes = await fetchWithTimeoutAndRetry(
    "https://api.x.com/2/users/me?user.fields=description,public_metrics,username,name",
    { headers }
  );
  if (!meRes.ok) throw new Error(`X profile fetch failed (${meRes.status})`);
  const meData: any = await meRes.json();
  const user = meData?.data;
  if (!user?.id) return [];

  const docs: IngestedDoc[] = [];
  const metrics = user.public_metrics || {};
  docs.push({
    provider: "x",
    externalId: `x:user:${user.id}`,
    title: `X account @${user.username || user.name}`,
    url: user.username ? `https://x.com/${user.username}` : "",
    path: `x/@${user.username || user.id}`,
    sourceVersion: String(metrics.tweet_count || "v1"),
    knowledgeDomain: "growth",
    content: [
      `X Account: ${user.name} (@${user.username})`,
      `Bio: ${user.description || "N/A"}`,
      `Followers: ${metrics.followers_count ?? 0} | Following: ${metrics.following_count ?? 0} | Posts: ${metrics.tweet_count ?? 0}`,
    ].join("\n"),
    metadata: { kind: "social_channel", followers: metrics.followers_count ?? 0, postCount: metrics.tweet_count ?? 0 },
  });

  try {
    const tweetsRes = await fetchWithTimeoutAndRetry(
      `https://api.x.com/2/users/${encodeURIComponent(user.id)}/tweets?max_results=10&tweet.fields=created_at,public_metrics`,
      { headers }
    );
    if (tweetsRes.ok) {
      const tData: any = await tweetsRes.json();
      const tweets = Array.isArray(tData?.data) ? tData.data : [];
      if (tweets.length > 0) {
        const lines = tweets
          .map((t: any) => `- [${String(t.created_at || "").slice(0, 10)}] ${String(t.text || "").replace(/\s+/g, " ").slice(0, 200)} (likes=${t.public_metrics?.like_count ?? 0}, replies=${t.public_metrics?.reply_count ?? 0})`)
          .join("\n");
        docs.push({
          provider: "x",
          externalId: `x:tweets:${user.id}`,
          title: `Recent X posts by @${user.username}`,
          url: user.username ? `https://x.com/${user.username}` : "",
          path: `x/@${user.username}/posts`,
          sourceVersion: String(tweets[0]?.id || "v1"),
          knowledgeDomain: "growth",
          content: `Recent X posts (${tweets.length}):\n${lines}`,
          metadata: { kind: "social_posts", count: tweets.length },
        });
      }
    }
  } catch {}

  return docs;
}

async function ingestLinkedIn(accessToken: string): Promise<IngestedDoc[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const res = await fetchWithTimeoutAndRetry("https://api.linkedin.com/v2/userinfo", { headers });
  if (!res.ok) throw new Error(`LinkedIn userinfo failed (${res.status})`);
  const profile: any = await res.json();
  return [{
    provider: "linkedin",
    externalId: `linkedin:${profile.sub || "profile"}`,
    title: `LinkedIn profile: ${profile.name || profile.email || "Connected account"}`,
    path: "linkedin/profile",
    sourceVersion: "v1",
    knowledgeDomain: "growth",
    content: `LinkedIn Profile: ${profile.name || "Unknown"}\nEmail: ${profile.email || "N/A"}\nLocale: ${profile.locale?.country || ""}`,
    metadata: { kind: "social_channel" },
  }];
}

async function ingestCanva(accessToken: string): Promise<IngestedDoc[]> {
  const res = await fetchWithTimeoutAndRetry("https://api.canva.com/rest/v1/designs?limit=10", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Canva list designs failed (${res.status})`);
  const data: any = await res.json();
  const items: any[] = Array.isArray(data?.items) ? data.items : [];
  if (items.length === 0) return [];
  const lines = items.map((d: any) => `- ${d.title || "Untitled design"} (updated ${d.updated_at ? new Date(d.updated_at * 1000).toISOString().slice(0, 10) : ""})`);
  return [{
    provider: "canva",
    externalId: "canva:designs",
    title: `Canva brand & design assets (${items.length})`,
    path: "canva/designs",
    sourceVersion: String(items[0]?.updated_at || "v1"),
    knowledgeDomain: "growth",
    content: `Recent Canva designs (${items.length}):\n${lines.join("\n")}`,
    metadata: { kind: "design_assets", count: items.length },
  }];
}

async function ingestTikTok(accessToken: string): Promise<IngestedDoc[]> {
  const res = await fetchWithTimeoutAndRetry(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,bio_description,follower_count,video_count",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error(`TikTok user info failed (${res.status})`);
  const data: any = await res.json();
  const u = data?.data?.user;
  if (!u) return [];
  return [{
    provider: "tiktok",
    externalId: `tiktok:${u.open_id || "profile"}`,
    title: `TikTok account: ${u.display_name || "Connected"}`,
    path: "tiktok/profile",
    sourceVersion: String(u.video_count || "v1"),
    knowledgeDomain: "growth",
    content: `TikTok Account: ${u.display_name || "Unknown"}\nBio: ${u.bio_description || "N/A"}\nFollowers: ${u.follower_count ?? 0} | Videos: ${u.video_count ?? 0}`,
    metadata: { kind: "social_channel", followers: u.follower_count ?? 0 },
  }];
}

async function ingestMeta(providerId: "facebook" | "instagram", accessToken: string): Promise<IngestedDoc[]> {
  const res = await fetchWithTimeoutAndRetry(
    `https://graph.facebook.com/v19.0/me/accounts?fields=id,name,category,fan_count,instagram_business_account{id,username,followers_count,media_count}&access_token=${encodeURIComponent(accessToken)}`,
    {}
  );
  if (!res.ok) throw new Error(`${providerId} Graph API failed (${res.status})`);
  const data: any = await res.json();
  const pages: any[] = Array.isArray(data?.data) ? data.data : [];
  if (pages.length === 0) return [];
  const lines = pages.map((p: any) => {
    const ig = p.instagram_business_account;
    return `- Page: ${p.name} (${p.category || ""}) fans=${p.fan_count ?? 0}${ig ? ` | IG @${ig.username} (${ig.followers_count ?? 0} followers, ${ig.media_count ?? 0} posts)` : ""}`;
  });
  return [{
    provider: providerId,
    externalId: `${providerId}:accounts`,
    title: `${providerId === "instagram" ? "Instagram" : "Facebook"} connected pages (${pages.length})`,
    path: `${providerId}/pages`,
    sourceVersion: String(pages.length),
    knowledgeDomain: "growth",
    content: `Connected ${providerId} pages:\n${lines.join("\n")}`,
    metadata: { kind: "social_channel", count: pages.length },
  }];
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
  const now = new Date();
  for (const doc of docs) {
    const hash = contentHash(`${doc.provider}:${doc.externalId || doc.path || doc.title}:${doc.content}`);
    const existing = await prisma.sourceDocument.findFirst({
      where: { companyId, contentHash: hash },
    });
    if (existing) {
      // Refresh freshness timestamp on re-run without duplicating chunks
      if (typeof (prisma.sourceDocument as any).update === "function") {
        await (prisma.sourceDocument as any)
          .update({
            where: { id: existing.id },
            data: { retrievedAt: now, discoveryRunId },
          })
          .catch(() => null);
      }
      continue;
    }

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
        retrievedAt: now,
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

// ─── Intelligent Signal Extraction & Cross-Source Synthesis ──────────────────

function extractJsonObject(raw: string): any | null {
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
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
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

const KNOWN_STACK_PATTERNS: Array<{ pkg: RegExp; label: string }> = [
  { pkg: /^next$/, label: "Next.js" },
  { pkg: /^react$/, label: "React" },
  { pkg: /^vue$/, label: "Vue" },
  { pkg: /^svelte$/, label: "Svelte" },
  { pkg: /^typescript$/, label: "TypeScript" },
  { pkg: /^tailwindcss$/, label: "Tailwind CSS" },
  { pkg: /^fastify$/, label: "Fastify" },
  { pkg: /^express$/, label: "Express" },
  { pkg: /^@nestjs\/core$/, label: "NestJS" },
  { pkg: /^hono$/, label: "Hono" },
  { pkg: /^prisma$|^@prisma\/client$/, label: "Prisma" },
  { pkg: /^mongoose$|^mongodb$/, label: "MongoDB" },
  { pkg: /^pg$|^postgres$|^drizzle-orm$/, label: "PostgreSQL" },
  { pkg: /^redis$|^ioredis$|^bullmq$/, label: "Redis/BullMQ" },
  { pkg: /^stripe$/, label: "Stripe" },
  { pkg: /^@supabase\/supabase-js$/, label: "Supabase" },
  { pkg: /^zod$/, label: "Zod" },
  { pkg: /^vitest$|^jest$/, label: "Automated Testing" },
  { pkg: /^playwright$|^cypress$/, label: "E2E Testing" },
  { pkg: /^@mistralai\/|^openai$|^@anthropic-ai\//, label: "LLM SDK" },
  { pkg: /^socket\.io$|^ws$/, label: "WebSockets" },
  { pkg: /^@sentry\//, label: "Sentry" },
];

type DeterministicSignals = {
  providersWithData: string[];
  repos: string[];
  languages: string[];
  detectedStack: string[];
  vercelProjects: Array<{ name: string; framework?: string; prodUrl?: string }>;
  vercelErrorCount: number;
  vercelReadyCount: number;
  vercelErrorDocIndex?: number;
  ciFailingRepos: Array<{ repo: string; failingCount: number; docIndex: number }>;
  openIssuesTotal: number;
  openIssuesDocIndex?: number;
  openPrsTotal: number;
  openPrsDocIndex?: number;
  recentCommitCount: number;
  slackChannelCount: number;
  linearIssueCount: number;
  notionPageCount: number;
  crmContactCount: number;
  crmDealCount: number;
  socialChannels: string[];
  hasMonorepo: boolean;
};

function extractDeterministicSignals(documents: any[]): DeterministicSignals {
  const stack = new Set<string>();
  const languages = new Set<string>();
  const repos = new Set<string>();
  const vercelProjects: Array<{ name: string; framework?: string; prodUrl?: string }> = [];
  const ciFailingRepos: Array<{ repo: string; failingCount: number; docIndex: number }> = [];
  const socialChannels = new Set<string>();

  let vercelErrorCount = 0;
  let vercelReadyCount = 0;
  let vercelErrorDocIndex: number | undefined;
  let openIssuesTotal = 0;
  let openIssuesDocIndex: number | undefined;
  let openPrsTotal = 0;
  let openPrsDocIndex: number | undefined;
  let recentCommitCount = 0;
  let slackChannelCount = 0;
  let linearIssueCount = 0;
  let notionPageCount = 0;
  let crmContactCount = 0;
  let crmDealCount = 0;
  let hasMonorepo = false;

  documents.forEach((doc: any, idx: number) => {
    const meta = (doc.metadata || {}) as Record<string, any>;
    const kind = String(meta.kind || "");
    const title = String(doc.title || "");
    const content = String(doc.content || "");
    const oneBasedIdx = idx + 1;

    if (meta.repo) repos.add(String(meta.repo));
    if (meta.language) languages.add(String(meta.language));

    if (kind === "file" && (meta.file === "package.json" || title.endsWith("/package.json"))) {
      try {
        const pkg = JSON.parse(content);
        const allDeps = [
          ...Object.keys(pkg.dependencies || {}),
          ...Object.keys(pkg.devDependencies || {}),
        ];
        for (const dep of allDeps) {
          for (const pat of KNOWN_STACK_PATTERNS) {
            if (pat.pkg.test(dep)) stack.add(pat.label);
          }
        }
        if (pkg.workspaces) hasMonorepo = true;
      } catch {}
    } else if (kind === "file" && meta.file === "pyproject.toml") {
      stack.add("Python");
    } else if (kind === "file" && meta.file === "Cargo.toml") {
      stack.add("Rust");
    } else if (kind === "file" && meta.file === "go.mod") {
      stack.add("Go");
    } else if (kind === "file" && meta.file === "render.yaml") {
      stack.add("Render");
    } else if (kind === "file" && meta.file === "vercel.json") {
      stack.add("Vercel");
    }

    if (kind === "directory_tree" && (/\[dir\] apps\b/.test(content) || /\[dir\] packages\b/.test(content))) {
      hasMonorepo = true;
    }

    if (kind === "issues") {
      openIssuesTotal += Number(meta.count || 0);
      if (!openIssuesDocIndex) openIssuesDocIndex = oneBasedIdx;
    }
    if (kind === "pull_requests") {
      openPrsTotal += Number(meta.count || 0);
      if (!openPrsDocIndex) openPrsDocIndex = oneBasedIdx;
    }
    if (kind === "commits") {
      recentCommitCount += Number(meta.count || 0);
    }
    if (kind === "workflow_runs" && Number(meta.failingCount || 0) > 0) {
      ciFailingRepos.push({
        repo: String(meta.repo || title),
        failingCount: Number(meta.failingCount || 0),
        docIndex: oneBasedIdx,
      });
    }

    if (kind === "vercel_project") {
      stack.add("Vercel");
      if (meta.framework) {
        const fwMap: Record<string, string> = {
          nextjs: "Next.js",
          vite: "Vite",
          remix: "Remix",
          nuxtjs: "Nuxt",
          astro: "Astro",
          sveltekit: "SvelteKit",
          "create-react-app": "React",
          gatsby: "Gatsby",
        };
        const rawFw = String(meta.framework).toLowerCase();
        stack.add(fwMap[rawFw] || String(meta.framework));
      }
      vercelProjects.push({
        name: String(meta.projectName || title),
        framework: meta.framework ? String(meta.framework) : undefined,
        prodUrl: meta.prodUrl ? String(meta.prodUrl) : undefined,
      });
    }
    if (kind === "vercel_deployments") {
      vercelErrorCount += Number(meta.errorCount || 0);
      vercelReadyCount += Number(meta.readyCount || 0);
      if (Number(meta.errorCount || 0) > 0 && !vercelErrorDocIndex) {
        vercelErrorDocIndex = oneBasedIdx;
      }
    }
    if (kind === "vercel_error_logs") {
      vercelErrorDocIndex = oneBasedIdx;
    }

    if (kind === "slack_channels") slackChannelCount = Math.max(slackChannelCount, Number(meta.count || 0));
    if (kind === "project_issue" && doc.provider === "linear") linearIssueCount += 1;
    if (kind === "notion_page") notionPageCount += 1;
    if (kind === "crm_contact") crmContactCount += 1;
    if (kind === "crm_deals") crmDealCount += Number(meta.count || 0);
    if (kind === "social_channel") socialChannels.add(doc.provider);
  });

  return {
    providersWithData: [...new Set(documents.map((d: any) => String(d.provider)))],
    repos: [...repos],
    languages: [...languages],
    detectedStack: [...stack],
    vercelProjects,
    vercelErrorCount,
    vercelReadyCount,
    vercelErrorDocIndex,
    ciFailingRepos,
    openIssuesTotal,
    openIssuesDocIndex,
    openPrsTotal,
    openPrsDocIndex,
    recentCommitCount,
    slackChannelCount,
    linearIssueCount,
    notionPageCount,
    crmContactCount,
    crmDealCount,
    socialChannels: [...socialChannels],
    hasMonorepo,
  };
}

function docSignalScore(doc: any): number {
  const kind = String(doc?.metadata?.kind || "");
  const file = String(doc?.metadata?.file || "");
  if (kind === "vercel_error_logs") return 100;
  if (kind === "workflow_runs" && Number(doc?.metadata?.failingCount || 0) > 0) return 95;
  if (kind === "vercel_deployments") return 92;
  if (file === "package.json" || file === "README.md") return 90;
  if (kind === "issues" || kind === "pull_requests") return 88;
  if (kind === "vercel_project" || kind === "repository") return 85;
  if (kind === "project_issue" || kind === "slack_messages" || kind === "crm_deals") return 82;
  if (kind === "commits" || kind === "directory_tree" || kind === "notion_page") return 78;
  if (kind === "social_channel" || kind === "gdrive_file" || kind === "email") return 72;
  return 60;
}

/**
 * Round-robin selects high-signal documents across all ingested providers so
 * no single noisy provider crowds out the others in the synthesis prompt.
 */
function selectBalancedEvidenceDocs(documents: any[], maxDocs = 26): any[] {
  const byProvider = new Map<string, any[]>();
  for (const doc of documents) {
    const p = String(doc.provider || "other");
    if (!byProvider.has(p)) byProvider.set(p, []);
    byProvider.get(p)!.push(doc);
  }
  for (const list of byProvider.values()) {
    list.sort((a, b) => docSignalScore(b) - docSignalScore(a));
  }

  const selected: any[] = [];
  const providers = [...byProvider.keys()];
  let round = 0;
  while (selected.length < maxDocs) {
    let addedAny = false;
    for (const p of providers) {
      const list = byProvider.get(p)!;
      if (round < list.length) {
        selected.push(list[round]);
        addedAny = true;
        if (selected.length >= maxDocs) break;
      }
    }
    if (!addedAny) break;
    round += 1;
  }
  return selected;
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
  const websiteUrl = company?.websiteUrl || "";
  const githubRepo = company?.githubRepo || "";
  const goals: string[] = Array.isArray(company?.goals) ? company.goals : [];
  const challenges: string[] = Array.isArray(company?.challenges) ? company.challenges : [];

  const allDocuments = await prisma.sourceDocument.findMany({
    where: { companyId },
    take: 80,
    orderBy: { retrievedAt: "desc" },
  });

  const documents = selectBalancedEvidenceDocs(allDocuments || [], 26);
  const signals = extractDeterministicSignals(documents);

  const evidenceSnippets = documents
    .map((d: any, i: number) => {
      const excerpt = String(d.content || "").slice(0, 1100);
      return `[${i + 1}] provider=${d.provider} kind=${d.metadata?.kind || "doc"} title="${d.title}" path=${d.path || ""} url=${d.url || ""} version=${d.sourceVersion || ""}\n${excerpt}`;
    })
    .join("\n\n");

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

  // Persist verified workspace facts + deterministic telemetry facts first
  const now = new Date();
  const upsertFact = async (
    key: string,
    content: string,
    kind: string,
    confidence: number,
    domain: string,
    evidence: any[],
    sourceVersion = "workspace-setup"
  ) => {
    await prisma.companyFact
      .upsert({
        where: { companyId_key: { companyId, key: key.slice(0, 80) } },
        create: {
          companyId,
          key: key.slice(0, 80),
          content: content.slice(0, 2000),
          kind,
          confidence,
          knowledgeDomain: domain,
          sourceVersion,
          evidence,
          lastVerifiedAt: now,
        },
        update: {
          content: content.slice(0, 2000),
          kind,
          confidence,
          knowledgeDomain: domain,
          evidence,
          lastVerifiedAt: now,
        },
      })
      .catch((err: any) => console.warn(`Failed to upsert fact ${key}:`, err?.message));
  };

  if (productDescription) {
    await upsertFact(
      "product_description",
      productDescription,
      "VERIFIED",
      1.0,
      "general",
      [{ sourceDocumentId: "workspace", url: websiteUrl, path: "company.productDescription", retrievedAt: now, excerpt: productDescription.slice(0, 240), sourceVersion: "workspace-setup" }]
    );
  }
  if (businessStage) {
    await upsertFact(
      "business_stage",
      `Business stage: ${businessStage}`,
      "VERIFIED",
      1.0,
      "general",
      [{ sourceDocumentId: "workspace", url: "", path: "company.businessStage", retrievedAt: now, excerpt: businessStage, sourceVersion: "workspace-setup" }]
    );
  }
  if (goals.length > 0) {
    await upsertFact(
      "company_goals",
      `Primary goals: ${goals.join("; ")}`,
      "VERIFIED",
      1.0,
      "product",
      [{ sourceDocumentId: "workspace", url: "", path: "company.goals", retrievedAt: now, excerpt: goals.join("; ").slice(0, 240), sourceVersion: "workspace-setup" }]
    );
  }
  if (challenges.length > 0) {
    await upsertFact(
      "immediate_challenges",
      `Immediate challenges: ${challenges.join("; ")}`,
      "VERIFIED",
      1.0,
      "operations",
      [{ sourceDocumentId: "workspace", url: "", path: "company.challenges", retrievedAt: now, excerpt: challenges.join("; ").slice(0, 240), sourceVersion: "workspace-setup" }]
    );
  }
  if (signals.detectedStack.length > 0 || signals.languages.length > 0) {
    const stackList = [...new Set([...signals.detectedStack, ...signals.languages])];
    await upsertFact(
      "detected_tech_stack",
      `Verified technology stack: ${stackList.join(", ")}${signals.hasMonorepo ? " (monorepo)" : ""}.`,
      "VERIFIED",
      0.95,
      "engineering",
      documents[0]
        ? [{ sourceDocumentId: documents[0].id, url: documents[0].url || "", path: documents[0].path || "", retrievedAt: now, excerpt: stackList.join(", "), sourceVersion: documents[0].sourceVersion || "discovery" }]
        : [],
      "discovery-stack"
    );
  }
  if (signals.vercelProjects.length > 0 || signals.vercelReadyCount > 0 || signals.vercelErrorCount > 0) {
    await upsertFact(
      "deployment_health",
      `Vercel hosting: ${signals.vercelProjects.map((p) => `${p.name}${p.framework ? ` (${p.framework})` : ""}`).join(", ") || "connected"}; recent deployments: ${signals.vercelReadyCount} READY, ${signals.vercelErrorCount} ERROR.`,
      "VERIFIED",
      0.95,
      "engineering",
      signals.vercelErrorDocIndex && documents[signals.vercelErrorDocIndex - 1]
        ? [{ sourceDocumentId: documents[signals.vercelErrorDocIndex - 1].id, url: documents[signals.vercelErrorDocIndex - 1].url || "", path: documents[signals.vercelErrorDocIndex - 1].path || "", retrievedAt: now, excerpt: String(documents[signals.vercelErrorDocIndex - 1].content || "").slice(0, 240), sourceVersion: documents[signals.vercelErrorDocIndex - 1].sourceVersion || "discovery" }]
        : [],
      "discovery-vercel"
    );
  }

  const telemetrySummary = [
    `Ingested providers (${signals.providersWithData.length}): ${signals.providersWithData.join(", ") || "none"}`,
    failedSources.length ? `Failed sources: ${failedSources.map((f) => `${f.provider} (${f.error})`).join("; ")}` : "",
    signals.repos.length ? `Repositories: ${signals.repos.join(", ")}` : "",
    signals.detectedStack.length || signals.languages.length
      ? `Detected stack & languages: ${[...new Set([...signals.detectedStack, ...signals.languages])].join(", ")}${signals.hasMonorepo ? " [monorepo]" : ""}`
      : "",
    signals.vercelProjects.length
      ? `Vercel projects: ${signals.vercelProjects.map((p) => `${p.name}${p.framework ? ` (${p.framework})` : ""}${p.prodUrl ? ` ${p.prodUrl}` : ""}`).join("; ")}`
      : "",
    signals.vercelReadyCount + signals.vercelErrorCount > 0
      ? `Vercel deployments: ${signals.vercelReadyCount} READY, ${signals.vercelErrorCount} ERROR`
      : "",
    signals.ciFailingRepos.length
      ? `Failing GitHub Actions CI: ${signals.ciFailingRepos.map((c) => `${c.repo} (${c.failingCount} failing)`).join(", ")}`
      : "",
    signals.openIssuesTotal > 0 || signals.openPrsTotal > 0 || signals.recentCommitCount > 0
      ? `GitHub pulse: ${signals.recentCommitCount} recent commits, ${signals.openPrsTotal} open PRs, ${signals.openIssuesTotal} open issues`
      : "",
    signals.linearIssueCount > 0 ? `Linear issues scanned: ${signals.linearIssueCount}` : "",
    signals.slackChannelCount > 0 ? `Slack active channels: ${signals.slackChannelCount}` : "",
    signals.notionPageCount > 0 ? `Notion pages indexed: ${signals.notionPageCount}` : "",
    signals.crmContactCount > 0 || signals.crmDealCount > 0
      ? `HubSpot CRM: ${signals.crmContactCount} contacts, ${signals.crmDealCount} deals`
      : "",
    signals.socialChannels.length ? `Growth/social channels connected: ${signals.socialChannels.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = `You are Loura, an elite Chief of Staff & Principal Systems Analyst producing a high-signal Product Intelligence Report for a founder.

COMPANY PROFILE:
- Name: ${companyName}
- Website: ${websiteUrl || "Not provided"}
- Configured Repo: ${githubRepo || "Not provided"}
- Stage: ${businessStage || "Not provided"}
- Product description: ${productDescription || "Not provided"}
- Stated goals: ${goals.join("; ") || "Not provided"}
- Immediate challenges: ${challenges.join("; ") || "Not provided"}

PRE-EXTRACTED TELEMETRY (verified directly from connected APIs):
${telemetrySummary || "(workspace context only)"}

EVIDENCE ARTIFACTS (read-only excerpts — cite by 1-based evidenceIndex):
${evidenceSnippets || "(none)"}

TASK:
Synthesize cross-source, founder-grade product intelligence. Connect dots across code, deployments, issues, docs, communications, and growth channels instead of paraphrasing single files. Be specific, concrete, and opinionated where evidence supports it.

Return STRICT JSON matching this exact schema:
{
  "productSummary": "2-3 crisp sentences explaining what the product actually does, target users, and current maturity grounded in evidence + workspace profile.",
  "architectureSummary": "2-4 specific sentences detailing the verified tech stack, repo/monorepo layout, hosting/deployment setup (e.g. Vercel, databases, frameworks), and architectural strengths or gaps. If no code/hosting was ingested, explicitly state what is unverified.",
  "activitySummary": "2-4 concrete sentences summarizing live engineering velocity (commits, open PRs/issues, CI/Vercel deployment health), operational pulse (Slack/Linear/Notion/Gmail), and growth/GTM signals.",
  "facts": [
    {
      "key": "snake_case_identifier",
      "content": "Concise atomic company fact",
      "kind": "VERIFIED" | "INFERENCE" | "UNKNOWN",
      "confidence": 0.9,
      "evidenceIndex": 1
    }
  ],
  "findings": [
    {
      "category": "ARCHITECTURE" | "ACTIVITY" | "BUG" | "RISK" | "OPPORTUNITY" | "GAP" | "INSIGHT",
      "title": "Specific, actionable title (never generic boilerplate)",
      "summary": "2-3 sharp sentences explaining what was observed, why it matters for the founder's goals/challenges, and the concrete next step.",
      "kind": "VERIFIED" | "INFERENCE" | "HYPOTHESIS" | "PROPOSED_ACTION" | "UNKNOWN",
      "confidence": 0.85,
      "evidenceIndex": 1,
      "suggestedOwnerRole": "CTO" | "CMO" | "COO" | "CFO",
      "expectedOutcome": "Measurable outcome once completed",
      "dependencies": ["string"],
      "requiredIntegrations": ["github"],
      "approvalRequired": false,
      "priority": 10
    }
  ],
  "limitations": ["Specific coverage gap or failed source note"]
}

STRICT RULES:
1. Generate 6-12 high-value atomic facts and 5-9 prioritized findings (priority 1 = highest urgency, up to 90).
2. If there are failing Vercel deployments, failing CI runs, or specific open bugs/issues in evidence, prioritize them FIRST (category BUG or RISK, priority 5-15) with exact names/errors.
3. Correlate stated founder goals & challenges against the actual evidence (e.g., if a goal is user acquisition and X/YouTube/HubSpot is connected or missing, call out the exact opportunity or gap).
4. Mark kind="VERIFIED" ONLY when directly supported by evidence; mark "INFERENCE" or "PROPOSED_ACTION" for recommendations; mark "UNKNOWN" when information is missing.
5. Never invent repos, metrics, customers, or deployments not in the evidence. Output valid JSON ONLY with no surrounding prose.`;

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You are Loura, an evidence-grounded executive product intelligence analyst. Output strictly valid JSON with crisp, specific, non-generic insights. Never fabricate sources or metrics.",
      },
      { role: "user", content: prompt },
    ],
    temperature: 0.2,
    maxTokens: 3200,
    jsonMode: true,
    timeoutMs: 30000,
  });

  let parsed: any = null;
  if (llm.success && llm.content) {
    parsed = extractJsonObject(llm.content);
    if (!parsed) {
      limitations.push("LLM returned non-JSON analysis; generated structured deterministic intelligence report.");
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
      excerpt: String(d.content || "").slice(0, 260),
      sourceVersion: d.sourceVersion || "",
    }];
  };

  if (Array.isArray(parsed?.facts)) {
    for (const fact of parsed.facts.slice(0, 20)) {
      if (!fact?.key || !fact?.content) continue;
      const ev = evidenceByIndex(fact.evidenceIndex);
      await upsertFact(
        String(fact.key),
        String(fact.content),
        ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"].includes(fact.kind) ? fact.kind : "INFERENCE",
        Math.max(0, Math.min(1, Number(fact.confidence) || 0.5)),
        classifyKnowledgeDomain("", "", String(fact.content)),
        ev,
        ev[0]?.sourceVersion || "discovery"
      );
    }
  }

  // Extract deterministic source facts from top diverse documents
  for (const doc of documents.slice(0, 10)) {
    const key = `source_${doc.provider}_${String(doc.externalId || doc.title).replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 45)}`;
    await upsertFact(
      key,
      `Verified source from ${doc.provider}: ${doc.title} (${String(doc.content || "").replace(/\s+/g, " ").slice(0, 220)})`,
      "VERIFIED",
      0.95,
      doc.knowledgeDomain || classifyKnowledgeDomain(doc.provider, "", doc.content),
      [{
        sourceDocumentId: doc.id,
        url: doc.url || "",
        path: doc.path || "",
        retrievedAt: doc.retrievedAt || now,
        excerpt: String(doc.content || "").slice(0, 240),
        sourceVersion: doc.sourceVersion || "",
      }],
      doc.sourceVersion || "discovery"
    );
  }

  const findings: any[] = Array.isArray(parsed?.findings) ? [...parsed.findings] : [];

  // Rich signal-backed deterministic findings when LLM is offline or returns sparse results
  if (findings.length === 0) {
    if (signals.vercelErrorCount > 0) {
      findings.push({
        category: "BUG",
        title: `Resolve ${signals.vercelErrorCount} failing Vercel deployment(s)`,
        summary: `Vercel reported ${signals.vercelErrorCount} failed deployment(s) alongside ${signals.vercelReadyCount} healthy build(s). Inspect the captured build error logs immediately to unblock production shipping.`,
        kind: "VERIFIED",
        confidence: 0.96,
        evidenceIndex: signals.vercelErrorDocIndex || 1,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "All production and preview Vercel deployments building cleanly in READY state",
        requiredIntegrations: ["vercel", "github"],
        priority: 5,
      });
    }

    if (signals.ciFailingRepos.length > 0) {
      const ci = signals.ciFailingRepos[0];
      findings.push({
        category: "BUG",
        title: `Fix failing CI workflows in ${ci.repo}`,
        summary: `GitHub Actions detected ${ci.failingCount} recent failing workflow run(s) in ${ci.repo}. Stabilizing CI prevents regressions from reaching production.`,
        kind: "VERIFIED",
        confidence: 0.94,
        evidenceIndex: ci.docIndex,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "Green CI checks on default branch and pull requests",
        requiredIntegrations: ["github"],
        priority: 8,
      });
    }

    if (documents.length > 0) {
      const firstDoc = documents[0];
      const stackText = [...new Set([...signals.detectedStack, ...signals.languages])].join(", ");
      findings.push({
        category: "ARCHITECTURE",
        title: signals.repos.length
          ? `Verified codebase architecture across ${signals.repos.slice(0, 2).join(", ")}`
          : `Verified source architecture from ${firstDoc.title}`,
        summary: `Ingested ${documents.length} live artifact(s) across ${signals.providersWithData.join(", ")}.${stackText ? ` Detected stack: ${stackText}${signals.hasMonorepo ? " (monorepo)" : ""}.` : ""}${signals.vercelProjects.length ? ` Hosted on Vercel (${signals.vercelProjects.map((p) => p.name).join(", ")}).` : ""}`,
        kind: "VERIFIED",
        confidence: 0.92,
        evidenceIndex: 1,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "Maintain verified architecture map, dependency hygiene, and service ownership",
        requiredIntegrations: signals.providersWithData.slice(0, 2),
        priority: 15,
      });

      if (signals.openIssuesTotal > 0 || signals.openPrsTotal > 0) {
        findings.push({
          category: "ACTIVITY",
          title: `Triage ${signals.openPrsTotal} open PR(s) and ${signals.openIssuesTotal} open issue(s)`,
          summary: `Active GitHub engineering backlog detected (${signals.recentCommitCount} recent commits, ${signals.openPrsTotal} open pull requests, ${signals.openIssuesTotal} open issues). Review stale PRs and prioritize high-impact issues into the current sprint.`,
          kind: "VERIFIED",
          confidence: 0.9,
          evidenceIndex: signals.openPrsDocIndex || signals.openIssuesDocIndex || 1,
          suggestedOwnerRole: "CTO",
          expectedOutcome: "Cleared PR review queue and prioritized issue backlog",
          requiredIntegrations: ["github"],
          priority: 18,
        });
      }
    } else {
      findings.push({
        category: "ARCHITECTURE",
        title: "Repository & technical architecture verification pending",
        summary: "No code repository has been ingested yet. Technical stack and component topology remain unverified until GitHub or Vercel is connected.",
        kind: "UNKNOWN",
        confidence: 0.3,
        suggestedOwnerRole: "CTO",
        expectedOutcome: "Connect GitHub or Vercel to verify repository structure, stack, and deployment health",
        requiredIntegrations: ["github"],
        priority: 25,
      });
    }

    if (challenges.length > 0) {
      findings.push({
        category: "RISK",
        title: `Address founder challenge: ${challenges[0].slice(0, 90)}`,
        summary: `Founder flagged immediate bottleneck: "${challenges.join("; ")}". Assign a dedicated executive plan with measurable weekly checkpoints.`,
        kind: "PROPOSED_ACTION",
        confidence: 0.85,
        evidenceIndex: documents.length > 0 ? 1 : undefined,
        suggestedOwnerRole: /bug|tech|deploy|code|eng|arch|memory|latency|oom/i.test(challenges[0])
          ? "CTO"
          : /market|growth|sales|user|gtm/i.test(challenges[0])
          ? "CMO"
          : "COO",
        expectedOutcome: `Measurable mitigation delivered for: ${challenges[0]}`,
        dependencies: [],
        requiredIntegrations: signals.providersWithData.slice(0, 2),
        priority: 12,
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
        suggestedOwnerRole: /market|growth|launch|customer|revenue|acquire/i.test(goals[0])
          ? "CMO"
          : /ship|build|release|api|architecture|latency/i.test(goals[0])
          ? "CTO"
          : "COO",
        expectedOutcome: `Deliver milestone progress toward ${goals[0]}`,
        dependencies: [],
        requiredIntegrations: [],
        priority: 16,
      });
    }

    const missingKeyDomains: string[] = [];
    if (!signals.providersWithData.includes("github")) missingKeyDomains.push("GitHub");
    if (!signals.providersWithData.includes("vercel")) missingKeyDomains.push("Vercel");
    if (!signals.providersWithData.includes("linear") && !signals.providersWithData.includes("notion")) missingKeyDomains.push("Linear or Notion");
    if (!signals.providersWithData.includes("slack") && !signals.providersWithData.includes("gmail")) missingKeyDomains.push("Slack or Gmail");

    if (missingKeyDomains.length > 0) {
      findings.push({
        category: "GAP",
        title: `Close intelligence blind spots by connecting ${missingKeyDomains.slice(0, 3).join(", ")}`,
        summary: documents.length
          ? `Discovery scanned ${signals.providersWithData.join(", ")}. Connecting ${missingKeyDomains.join(", ")} will give Loura full cross-functional visibility across code, deployments, roadmap, and team communication.`
          : "No live source documents were available. Connect GitHub, Vercel, Linear, Notion, or Slack and re-run discovery.",
        kind: "PROPOSED_ACTION",
        confidence: 0.78,
        suggestedOwnerRole: "COO",
        expectedOutcome: "Complete multi-source evidence coverage for Loura and specialist Clones",
        priority: 35,
      });
    }
  }

  // Refresh stale OPEN findings from previous runs while preserving user-reviewed decisions
  const existingFindings = await prisma.productFinding.findMany({
    where: { companyId },
    take: 100,
  });
  const reviewedTitles = new Set(
    (existingFindings || [])
      .filter((f: any) => f.status && f.status !== "OPEN")
      .map((f: any) => String(f.title || "").trim().toLowerCase())
  );
  if (typeof (prisma.productFinding as any).deleteMany === "function") {
    await (prisma.productFinding as any)
      .deleteMany({ where: { companyId, status: "OPEN" } })
      .catch(() => null);
  }

  const findingIds: string[] = [];
  const recommendationIds: string[] = [];

  for (const f of findings.slice(0, 15)) {
    const normalizedTitle = String(f.title || "Finding").trim().slice(0, 200);
    if (reviewedTitles.has(normalizedTitle.toLowerCase())) continue;

    const ev = evidenceByIndex(f.evidenceIndex);
    const fallbackWorkspaceEvidence =
      ev.length === 0 && (productDescription || goals.length || challenges.length)
        ? [{
            sourceDocumentId: "workspace",
            url: websiteUrl,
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
          title: normalizedTitle,
          summary: String(f.summary || "").slice(0, 2000),
          kind: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "PROPOSED_ACTION", "UNKNOWN"].includes(f.kind) ? f.kind : "INFERENCE",
          confidence: Math.max(0, Math.min(1, Number(f.confidence) || 0.5)),
          evidence: fallbackWorkspaceEvidence,
          suggestedOwnerRole: ["CTO", "CMO", "COO", "CFO"].includes(String(f.suggestedOwnerRole || "").toUpperCase())
            ? String(f.suggestedOwnerRole).toUpperCase()
            : "CTO",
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
          priority: Math.max(1, Math.min(100, Number(f.priority) || 50)),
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

  const providersUsed = signals.providersWithData;
  const stackSummary = [...new Set([...signals.detectedStack, ...signals.languages])].join(", ");

  const productSummaryText =
    parsed?.productSummary ||
    (productDescription
      ? `${companyName}: ${productDescription}${businessStage ? ` (Stage: ${businessStage})` : ""}`
      : `${companyName} product intelligence initialized. Connect sources or update workspace description for fuller coverage.`);

  const architectureSummaryText =
    parsed?.architectureSummary ||
    (signals.repos.length > 0 || signals.vercelProjects.length > 0
      ? `Verified across ${[...signals.repos.slice(0, 3), ...signals.vercelProjects.map((p) => `Vercel:${p.name}`)].join(", ")}.${stackSummary ? ` Stack: ${stackSummary}${signals.hasMonorepo ? " (monorepo)" : ""}.` : ""}`
      : "Architecture details have not yet been verified from a connected code repository or hosting provider (status: UNKNOWN).");

  const activitySummaryText =
    parsed?.activitySummary ||
    (documents.length > 0
      ? `Scanned ${documents.length} live artifact(s) from ${providersUsed.join(", ")}.${signals.recentCommitCount || signals.openPrsTotal || signals.openIssuesTotal ? ` GitHub: ${signals.recentCommitCount} recent commits, ${signals.openPrsTotal} open PRs, ${signals.openIssuesTotal} open issues.` : ""}${signals.vercelReadyCount + signals.vercelErrorCount > 0 ? ` Vercel: ${signals.vercelReadyCount} READY, ${signals.vercelErrorCount} ERROR deployments.` : ""}`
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
          detectedStack: [...new Set([...signals.detectedStack, ...signals.languages])],
          modelUsed: llm.success ? llm.modelUsed : "deterministic",
          lastVerifiedAt: now.toISOString(),
          whatProductDoes: productSummaryText,
          architectureAndComponents: architectureSummaryText,
          currentActivity: activitySummaryText,
          goals,
          challenges,
          businessStage,
          telemetry: {
            repos: signals.repos,
            vercelProjects: signals.vercelProjects,
            vercelReadyCount: signals.vercelReadyCount,
            vercelErrorCount: signals.vercelErrorCount,
            openIssuesTotal: signals.openIssuesTotal,
            openPrsTotal: signals.openPrsTotal,
            recentCommitCount: signals.recentCommitCount,
            slackChannelCount: signals.slackChannelCount,
            linearIssueCount: signals.linearIssueCount,
            notionPageCount: signals.notionPageCount,
          },
          sources: documents.slice(0, 26).map((d: any) => ({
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
    report = await prisma.intelligenceReport
      .create({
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
      })
      .catch(async () => {
        return prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
      });
  }

  return report;
}

const PROVIDER_HANDLERS: Record<
  string,
  (accessToken: string, refreshToken: string, ctx?: ProviderHandlerContext) => Promise<IngestedDoc[]>
> = {
  github: (t, _r, ctx) => ingestGithub(t, ctx),
  vercel: (t) => ingestVercel(t),
  slack: (t) => ingestSlack(t),
  linear: (t) => ingestLinear(t),
  gmail: (t, r) => ingestViaTool("gmail", "gmail.read_message", t, r, { maxResults: 10 }),
  calendar: (t, r) => ingestViaTool("calendar", "calendar.read_events", t, r, { maxResults: 10 }),
  google_calendar: (t, r) => ingestViaTool("google_calendar", "google_calendar.list_events", t, r, { maxResults: 10 }),
  notion: (t, r) => ingestNotion(t, r),
  hubspot: (t, r) => ingestHubspot(t, r),
  gdrive: (t) => ingestGDrive(t),
  sheets: (t) => ingestSheets(t),
  youtube: (t) => ingestYouTube(t),
  x: (t) => ingestX(t),
  linkedin: (t) => ingestLinkedIn(t),
  canva: (t) => ingestCanva(t),
  tiktok: (t) => ingestTikTok(t),
  facebook: (t) => ingestMeta("facebook", t),
  instagram: (t) => ingestMeta("instagram", t),
};

function isStaleRunningRun(run: any): boolean {
  if (!run || !["QUEUED", "RUNNING"].includes(run.status)) return false;
  const started = new Date(run.startedAt || run.updatedAt || run.createdAt || 0).getTime();
  if (!started || Number.isNaN(started)) return false;
  return Date.now() - started > STALE_RUN_TIMEOUT_MS;
}

async function expireStaleRunIfNeeded(run: any, companyId: string): Promise<boolean> {
  if (!isStaleRunningRun(run)) return false;
  await prisma.discoveryRun
    .update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        error: "Previous discovery run timed out and was automatically recovered.",
        completedAt: new Date(),
      },
    })
    .catch(() => null);
  await prisma.company
    .update({
      where: { id: companyId },
      data: { discoveryStatus: "FAILED" },
    })
    .catch(() => null);
  return true;
}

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
  await prisma.company
    .update({
      where: { id: companyId },
      data: { discoveryStatus: "PARTIAL" },
    })
    .catch(() => null);
  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: "Founder",
        action: "PRODUCT_DISCOVERY_CANCELLED",
        resource: `Run ${runId}`,
        status: "CANCELLED",
        details: `Discovery run ${runId} cancelled by user ${userId}`,
      },
    })
    .catch(() => null);
  return updated;
}

/** In-process discovery runner with idempotency, force re-run, stale-run recovery, cancellation, and partial success. */
export async function runDiscoveryJob(input: {
  companyId: string;
  userId: string;
  idempotencyKey?: string;
  sources?: string[];
  awaitCompletion?: boolean;
  force?: boolean;
}): Promise<{ run: any; report?: any; deduplicated?: boolean }> {
  const { companyId, userId, force = false } = input;

  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const connected = await prisma.connectedAccount.findMany({
    where: { companyId, status: "CONNECTED" },
  });

  const requested: string[] = input.sources?.length
    ? input.sources.map((p) => normalizeProviderId(p))
    : connected
        .map((c: any) => normalizeProviderId(String(c.provider || "")))
        .filter((p: string) => !!PROVIDER_HANDLERS[p]);

  const sources: string[] = [...new Set(requested.filter(Boolean))];

  // Check for existing idempotent run
  if (input.idempotencyKey) {
    const existing = await prisma.discoveryRun.findUnique({
      where: { companyId_idempotencyKey: { companyId, idempotencyKey: input.idempotencyKey } },
    });
    if (existing) {
      const wasStale = await expireStaleRunIfNeeded(existing, companyId);

      if (!wasStale && !force && ["QUEUED", "RUNNING"].includes(existing.status)) {
        const report = await prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
        return { run: existing, report, deduplicated: true };
      }

      if (!force && ["COMPLETED", "PARTIAL"].includes(existing.status) && !input.awaitCompletion) {
        const report = await prisma.intelligenceReport.findFirst({
          where: { companyId },
          orderBy: { createdAt: "desc" },
        });
        return { run: existing, report, deduplicated: true };
      }

      // Reuse and reset the existing run record (prevents E11000 on companyId + idempotencyKey)
      if (["QUEUED", "RUNNING"].includes(existing.status)) {
        cancelledRuns.add(existing.id);
      }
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
      cancelledRuns.delete(run.id);

      return await dispatchDiscoveryExecution(run, companyId, company, connected, sources, Boolean(input.awaitCompletion));
    }
  }

  // Check for any other currently RUNNING/QUEUED run on this company
  const active = await prisma.discoveryRun.findFirst({
    where: { companyId, status: { in: ["QUEUED", "RUNNING"] } },
    orderBy: { createdAt: "desc" },
  });
  if (active) {
    const wasStale = await expireStaleRunIfNeeded(active, companyId);
    if (!wasStale) {
      if (force) {
        // Explicit re-run cancels the in-flight run so a fresh scan starts immediately
        cancelledRuns.add(active.id);
        await prisma.discoveryRun
          .update({
            where: { id: active.id },
            data: { status: "CANCELLED", error: "Superseded by re-run discovery", completedAt: new Date() },
          })
          .catch(() => null);
      } else {
        return { run: active, deduplicated: true };
      }
    }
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
      const raced =
        (input.idempotencyKey
          ? await prisma.discoveryRun.findUnique({
              where: { companyId_idempotencyKey: { companyId, idempotencyKey: input.idempotencyKey } },
            })
          : null) ||
        (await prisma.discoveryRun.findFirst({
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

  return await dispatchDiscoveryExecution(run, companyId, company, connected, sources, Boolean(input.awaitCompletion));
}

async function dispatchDiscoveryExecution(
  run: any,
  companyId: string,
  company: any,
  connected: any[],
  sources: string[],
  awaitCompletion: boolean
): Promise<{ run: any; report?: any }> {
  await prisma.company.update({
    where: { id: companyId },
    data: { discoveryStatus: "RUNNING" },
  });

  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: "Loura Discovery",
        action: "PRODUCT_DISCOVERY_STARTED",
        resource: `Run ${run.id}`,
        status: "IN_PROGRESS",
        details: `Started discovery for sources: ${sources.length ? sources.join(", ") : "workspace context only"}`,
      },
    })
    .catch(() => null);

  const executionPromise = executeDiscoveryRun(run.id, companyId, company, connected, sources).catch(async (err) => {
    console.error("Discovery run failed:", err);
    await prisma.discoveryRun
      .update({
        where: { id: run.id },
        data: { status: "FAILED", error: err?.message || "Discovery failed", completedAt: new Date() },
      })
      .catch(() => null);
    await prisma.company
      .update({
        where: { id: companyId },
        data: { discoveryStatus: "FAILED" },
      })
      .catch(() => null);
    return null;
  });

  if (awaitCompletion) {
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

    const account = connected.find((c) => normalizeProviderId(String(c.provider || "")) === provider);
    if (!account) {
      sourceResults.push({ provider, status: "SKIPPED", documentsFound: 0, error: "Not connected", retrievedAt: new Date() });
      await updateProgress(`skipped:${provider}`);
      continue;
    }

    const accessToken = decryptToken(account.encryptedToken || "");
    const refreshToken = account.refreshToken ? decryptToken(account.refreshToken) : "";
    if (
      !accessToken ||
      accessToken.includes("_mock_") ||
      accessToken.startsWith("calendar_mock_") ||
      accessToken.startsWith("secret_notion_mock_")
    ) {
      sourceResults.push({ provider, status: "FAILED", documentsFound: 0, error: "Invalid or demo token — reconnect the app", retrievedAt: new Date() });
      await prisma.connectedAccount
        .update({
          where: { id: account.id },
          data: { lastSyncAt: new Date(), lastSyncStatus: "FAILED", lastError: "Invalid or demo token" },
        })
        .catch(() => null);
      await updateProgress(`failed:${provider}`);
      continue;
    }

    await prisma.connectedAccount
      .update({
        where: { id: account.id },
        data: { lastSyncStatus: "SYNCING" },
      })
      .catch(() => null);

    try {
      const handler = PROVIDER_HANDLERS[provider];
      let docs: IngestedDoc[] = [];
      if (handler) {
        docs = await handler(accessToken, refreshToken, { company, account });
      } else {
        sourceResults.push({ provider, status: "SKIPPED", documentsFound: 0, error: "No read-only discovery handler configured", retrievedAt: new Date() });
        await updateProgress(`skipped:${provider}`);
        continue;
      }
      const newlyStored = await persistDocuments(companyId, runId, docs);
      const syncedAt = new Date();
      sourceResults.push({
        provider,
        status: "OK",
        documentsFound: docs.length,
        newDocuments: newlyStored,
        retrievedAt: syncedAt,
      });
      await prisma.connectedAccount
        .update({
          where: { id: account.id },
          data: { lastSyncAt: syncedAt, lastSyncStatus: "OK", lastError: null },
        })
        .catch(() => null);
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
      await prisma.connectedAccount
        .update({
          where: { id: account.id },
          data: { lastSyncAt: new Date(), lastSyncStatus: "FAILED", lastError: errMessage },
        })
        .catch(() => null);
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
      report = await prisma.intelligenceReport
        .create({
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
        })
        .catch(() => null);
    }
  }

  const anyOk = sourceResults.some((r) => r.status === "OK");
  const anyFail = sourceResults.some((r) => r.status === "FAILED");
  const finalStatus = anyOk && anyFail ? "PARTIAL" : anyOk ? "COMPLETED" : sources.length === 0 ? "COMPLETED" : "PARTIAL";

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
    await prisma.activityLog
      .create({
        data: {
          companyId,
          actorName: "Loura Discovery",
          action: "PRODUCT_DISCOVERY_COMPLETED",
          resource: `Run ${runId} → ${finalStatus}; report ${report.id}`,
          status: "COMPLETED",
          details: `Generated Product Intelligence Report (${report.id}) with ${report.findingIds?.length || 0} findings.`,
        },
      })
      .catch(() => null);
  }

  return report;
}

export async function getDiscoveryStatus(companyId: string) {
  let run = await prisma.discoveryRun.findFirst({
    where: { companyId },
    orderBy: { createdAt: "desc" },
  });
  if (run && (await expireStaleRunIfNeeded(run, companyId))) {
    run = await prisma.discoveryRun.findUnique({ where: { id: run.id } });
  }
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
    take: 40,
    orderBy: { retrievedAt: "desc" },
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
