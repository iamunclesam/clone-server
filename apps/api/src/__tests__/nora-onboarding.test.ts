import { describe, it, expect, beforeEach, vi } from "vitest";
import Fastify, { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import { createCipheriv, randomBytes } from "crypto";

// ─── Stateful In-Memory Prisma Mock for Fastify Integration Tests ────────────
const store: Record<string, any[]> = {
  companies: [],
  memberships: [],
  connectedAccounts: [],
  oAuthStates: [],
  discoveryRuns: [],
  sourceDocuments: [],
  knowledgeChunks: [],
  companyFacts: [],
  productFindings: [],
  intelligenceReports: [],
  aIEmployees: [],
  tasks: [],
  approvalRequests: [],
  runtimeExecutions: [],
  auditLogs: [],
  activityLogs: [],
};

let idCounter = 1;
function nextId(prefix = "66f00000000000000000") {
  const hex = (idCounter++).toString(16).padStart(4, "0");
  return `${prefix}${hex}`;
}

function resetStore() {
  for (const k of Object.keys(store)) {
    store[k] = [];
  }
  idCounter = 1;
}

vi.mock("@clone/database", async () => {
  const actual: any = await vi.importActual("@clone/database");
  return {
    ...actual,
    prisma: {
      company: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.companies.push(doc);
          return doc;
        },
        findUnique: async ({ where }: any) => {
          return store.companies.find((c) => c.id === where.id || (where.slug && c.slug === where.slug)) || null;
        },
        update: async ({ where, data }: any) => {
          const idx = store.companies.findIndex((c) => c.id === where.id);
          if (idx < 0) return null;
          store.companies[idx] = { ...store.companies[idx], ...data, updatedAt: new Date() };
          return store.companies[idx];
        },
      },
      membership: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), ...data };
          store.memberships.push(doc);
          return doc;
        },
        findUnique: async ({ where }: any) => {
          const raw = where?.userId_companyId || where;
          return (
            store.memberships.find(
              (m) => String(m.userId) === String(raw.userId) && String(m.companyId) === String(raw.companyId)
            ) || null
          );
        },
        findMany: async ({ where }: any) => {
          return store.memberships.filter((m) => !where?.userId || String(m.userId) === String(where.userId));
        },
      },
      connectedAccount: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.connectedAccounts.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.connectedAccounts.filter((c) => {
            if (where?.companyId && c.companyId !== where.companyId) return false;
            if (where?.status && c.status !== where.status) return false;
            if (where?.provider && c.provider !== where.provider) return false;
            return true;
          });
        },
        findFirst: async ({ where }: any) => {
          return (
            store.connectedAccounts.find((c) => {
              if (where?.id && c.id !== where.id) return false;
              if (where?.companyId && c.companyId !== where.companyId) return false;
              if (where?.provider && c.provider !== where.provider) return false;
              return true;
            }) || null
          );
        },
        update: async ({ where, data }: any) => {
          const idx = store.connectedAccounts.findIndex((c) => c.id === where.id);
          if (idx < 0) return null;
          store.connectedAccounts[idx] = { ...store.connectedAccounts[idx], ...data, updatedAt: new Date() };
          return store.connectedAccounts[idx];
        },
      },
      oAuthState: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), ...data };
          store.oAuthStates.push(doc);
          return doc;
        },
        findUnique: async ({ where }: any) => {
          return store.oAuthStates.find((s) => s.stateToken === where.stateToken) || null;
        },
        delete: async ({ where }: any) => {
          const idx = store.oAuthStates.findIndex((s) => s.stateToken === where.stateToken);
          if (idx >= 0) store.oAuthStates.splice(idx, 1);
          return true;
        },
      },
      discoveryRun: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.discoveryRuns.push(doc);
          return doc;
        },
        findUnique: async ({ where }: any) => {
          if (where?.id) return store.discoveryRuns.find((r) => r.id === where.id) || null;
          if (where?.companyId_idempotencyKey) {
            const { companyId, idempotencyKey } = where.companyId_idempotencyKey;
            return store.discoveryRuns.find((r) => r.companyId === companyId && r.idempotencyKey === idempotencyKey) || null;
          }
          return null;
        },
        findFirst: async ({ where }: any) => {
          const matches = store.discoveryRuns.filter((r) => {
            if (where?.companyId && r.companyId !== where.companyId) return false;
            if (where?.status?.in && !where.status.in.includes(r.status)) return false;
            else if (typeof where?.status === "string" && r.status !== where.status) return false;
            return true;
          });
          return matches[matches.length - 1] || null;
        },
        update: async ({ where, data }: any) => {
          const idx = store.discoveryRuns.findIndex((r) => r.id === where.id);
          if (idx < 0) return null;
          store.discoveryRuns[idx] = { ...store.discoveryRuns[idx], ...data, updatedAt: new Date() };
          return store.discoveryRuns[idx];
        },
      },
      sourceDocument: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), ...data };
          store.sourceDocuments.push(doc);
          return doc;
        },
        findFirst: async ({ where }: any) => {
          return (
            store.sourceDocuments.find((d) => {
              if (where?.companyId && d.companyId !== where.companyId) return false;
              if (where?.contentHash && d.contentHash !== where.contentHash) return false;
              return true;
            }) || null
          );
        },
        findMany: async ({ where }: any) => {
          return store.sourceDocuments.filter((d) => {
            if (where?.companyId && d.companyId !== where.companyId) return false;
            if (where?.discoveryRunId && d.discoveryRunId !== where.discoveryRunId) return false;
            return true;
          });
        },
      },
      knowledgeChunk: {
        createMany: async ({ data }: any) => {
          for (const item of data || []) {
            store.knowledgeChunks.push({ id: nextId(), createdAt: new Date(), ...item });
          }
          return { count: (data || []).length };
        },
        findMany: async ({ where }: any) => {
          return store.knowledgeChunks.filter((c) => {
            if (where?.companyId && c.companyId !== where.companyId) return false;
            if (where?.knowledgeDomain?.in && !where.knowledgeDomain.in.includes(c.knowledgeDomain)) return false;
            return true;
          });
        },
      },
      companyFact: {
        upsert: async ({ where, create, update }: any) => {
          const keyObj = where?.companyId_key;
          const idx = store.companyFacts.findIndex(
            (f) => f.companyId === keyObj?.companyId && f.key === keyObj?.key
          );
          if (idx < 0) {
            const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...create };
            store.companyFacts.push(doc);
            return doc;
          }
          store.companyFacts[idx] = { ...store.companyFacts[idx], ...update, updatedAt: new Date() };
          return store.companyFacts[idx];
        },
        findMany: async ({ where }: any) => {
          return store.companyFacts.filter((f) => {
            if (where?.companyId && f.companyId !== where.companyId) return false;
            if (where?.knowledgeDomain?.in && !where.knowledgeDomain.in.includes(f.knowledgeDomain)) return false;
            return true;
          });
        },
      },
      productFinding: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.productFindings.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.productFindings
            .filter((f) => {
              if (where?.companyId && f.companyId !== where.companyId) return false;
              if (where?.status?.in && !where.status.in.includes(f.status)) return false;
              else if (typeof where?.status === "string" && f.status !== where.status) return false;
              return true;
            })
            .sort((a, b) => (a.priority || 50) - (b.priority || 50));
        },
        findUnique: async ({ where }: any) => {
          return store.productFindings.find((f) => f.id === where.id) || null;
        },
        update: async ({ where, data }: any) => {
          const idx = store.productFindings.findIndex((f) => f.id === where.id);
          if (idx < 0) return null;
          store.productFindings[idx] = { ...store.productFindings[idx], ...data, updatedAt: new Date() };
          return store.productFindings[idx];
        },
        deleteMany: async ({ where }: any) => {
          const before = store.productFindings.length;
          store.productFindings = store.productFindings.filter((f) => {
            if (where?.companyId && f.companyId !== where.companyId) return true;
            if (where?.status && f.status !== where.status) return true;
            return false;
          });
          return { count: before - store.productFindings.length };
        },
      },
      intelligenceReport: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.intelligenceReports.push(doc);
          return doc;
        },
        findFirst: async ({ where }: any) => {
          const matches = store.intelligenceReports.filter((r) => !where?.companyId || r.companyId === where.companyId);
          return matches[matches.length - 1] || null;
        },
        update: async ({ where, data }: any) => {
          const idx = store.intelligenceReports.findIndex((r) => r.id === where.id);
          if (idx < 0) return null;
          store.intelligenceReports[idx] = { ...store.intelligenceReports[idx], ...data, updatedAt: new Date() };
          return store.intelligenceReports[idx];
        },
      },
      aIEmployee: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.aIEmployees.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.aIEmployees.filter((e) => !where?.companyId || e.companyId === where.companyId);
        },
        findUnique: async ({ where }: any) => {
          return store.aIEmployees.find((e) => e.id === where.id) || null;
        },
        findFirst: async ({ where }: any) => {
          return (
            store.aIEmployees.find((e) => {
              if (where?.id && e.id !== where.id) return false;
              if (where?.companyId && e.companyId !== where.companyId) return false;
              return true;
            }) || null
          );
        },
        update: async ({ where, data }: any) => {
          const idx = store.aIEmployees.findIndex((e) => e.id === where.id);
          if (idx < 0) return null;
          store.aIEmployees[idx] = { ...store.aIEmployees[idx], ...data, updatedAt: new Date() };
          return store.aIEmployees[idx];
        },
      },
      task: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), updatedAt: new Date(), ...data };
          store.tasks.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.tasks.filter((t) => {
            if (where?.companyId && t.companyId !== where.companyId) return false;
            if (where?.status && t.status !== where.status) return false;
            return true;
          });
        },
        findFirst: async ({ where }: any) => {
          return (
            store.tasks.find((t) => {
              if (where?.id && t.id !== where.id) return false;
              if (where?.companyId && t.companyId !== where.companyId) return false;
              return true;
            }) || null
          );
        },
        update: async ({ where, data }: any) => {
          const idx = store.tasks.findIndex((t) => t.id === where.id);
          if (idx < 0) return null;
          store.tasks[idx] = { ...store.tasks[idx], ...data, updatedAt: new Date() };
          return store.tasks[idx];
        },
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          store.tasks = store.tasks.map((t) => {
            if (t.id === where.id && t.companyId === where.companyId) {
              count++;
              return { ...t, ...data };
            }
            return t;
          });
          return { count };
        },
      },
      approvalRequest: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), status: "PENDING", createdAt: new Date(), ...data };
          store.approvalRequests.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.approvalRequests.filter((a) => {
            if (where?.companyId && a.companyId !== where.companyId) return false;
            if (where?.taskId && a.taskId !== where.taskId) return false;
            if (where?.status && a.status !== where.status) return false;
            return true;
          });
        },
      },
      runtimeExecution: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), ...data };
          store.runtimeExecutions.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.runtimeExecutions.filter((e) => !where?.companyId || e.companyId === where.companyId);
        },
      },
      auditLog: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), ...data };
          store.auditLogs.push(doc);
          return doc;
        },
      },
      activityLog: {
        create: async ({ data }: any) => {
          const doc = { id: nextId(), createdAt: new Date(), ...data };
          store.activityLogs.push(doc);
          return doc;
        },
        findMany: async ({ where }: any) => {
          return store.activityLogs.filter((a) => !where?.companyId || a.companyId === where.companyId);
        },
      },
      team: {
        findUnique: async () => null,
      },
      compiledRuntimeState: {
        upsert: async ({ create }: any) => ({ id: nextId(), ...create }),
      },
      runtimeTrigger: {
        deleteMany: async () => ({ count: 0 }),
        createMany: async () => ({ count: 0 }),
      },
      runtimeSchedule: {
        deleteMany: async () => ({ count: 0 }),
        createMany: async () => ({ count: 0 }),
      },
      runtimeAction: {
        deleteMany: async () => ({ count: 0 }),
        createMany: async () => ({ count: 0 }),
      },
    },
  };
});

import { onboardingProgressRoutes } from "../modules/onboarding/onboarding-progress.routes";
import { onboardingRoutes } from "../modules/onboarding/onboarding.routes";
import { integrationsRoutes } from "../modules/integrations/integrations.routes";
import { discoveryRoutes } from "../modules/discovery/discovery.routes";
import { noraRoutes } from "../modules/nora/nora.routes";
import { tasksRoutes } from "../modules/tasks/tasks.routes";
import { AuthorityGate } from "@clone/ai-runtime";
import { searchCompanyKnowledge } from "../modules/discovery/discovery.service";

import { signToken } from "../middleware/auth";

const ENCRYPTION_KEY = Buffer.from(process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64), "hex");

function encryptTestToken(token: string): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

function makeAuthHeader(userId = "66f000000000000000000001", email = "founder@acme.ai") {
  const token = signToken({ userId, email });
  return { authorization: `Bearer ${token}` };
}

async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify();
  await app.register(onboardingProgressRoutes, { prefix: "/api/v1/companies" });
  await app.register(onboardingRoutes, { prefix: "/api/v1/companies" });
  await app.register(discoveryRoutes, { prefix: "/api/v1/companies" });
  await app.register(noraRoutes, { prefix: "/api/v1/companies" });
  await app.register(tasksRoutes, { prefix: "/api/v1/companies" });
  await app.register(integrationsRoutes, { prefix: "/api/v1" });
  await app.ready();
  return app;
}

describe("Rebuild Clone Onboarding Around Nora — End-to-End Integration & Unit Suite", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    resetStore();
    vi.restoreAllMocks();
    vi.spyOn(global, "fetch").mockRejectedValue(new Error("Sandbox offline test environment"));
    app = await buildTestApp();
  });

  it("1 & 2 & 6. Creates workspace, persists onboarding progress, supports resume after refresh, and prevents duplicate workspaces on retry", async () => {
    const headers = makeAuthHeader();

    // First workspace creation
    const createRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "Acme Robotics",
        websiteUrl: "https://acmerobotics.ai",
        productDescription: "Autonomous warehouse fulfillment robotics software for solo operators.",
        businessStage: "early",
        goals: ["Launch v2 fleet telemetry", "Sign 10 warehouse design partners"],
        challenges: ["Flaky edge device sync", "Manual onboarding bottlenecks"],
      },
    });

    expect(createRes.statusCode).toBe(200);
    const createdBody = createRes.json();
    expect(createdBody.success).toBe(true);
    expect(createdBody.data.resumed).toBe(false);
    const companyId = createdBody.data.company.id;
    expect(createdBody.data.company.onboardingStep).toBe("connect");

    // Retry creating workspace with same user — should resume existing incomplete workspace, NOT duplicate
    const retryRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "Acme Robotics",
        websiteUrl: "https://acmerobotics.ai",
        productDescription: "Autonomous warehouse fulfillment robotics software for solo operators (updated).",
        businessStage: "growth",
        goals: ["Launch v2 fleet telemetry"],
        challenges: ["Flaky edge device sync"],
      },
    });

    expect(retryRes.statusCode).toBe(200);
    const retryBody = retryRes.json();
    expect(retryBody.data.resumed).toBe(true);
    expect(retryBody.data.company.id).toBe(companyId);
    expect(store.companies.length).toBe(1);

    // Save draft progress and verify resume endpoint
    await app.inject({
      method: "PATCH",
      url: `/api/v1/companies/${companyId}/onboarding`,
      headers,
      payload: {
        step: "discover",
        draft: { skippedIntegrations: true },
      },
    });

    const resumeRes = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyId}/onboarding`,
      headers,
    });
    expect(resumeRes.statusCode).toBe(200);
    const resumeData = resumeRes.json().data;
    expect(resumeData.step).toBe("discover");
    expect(resumeData.draft.skippedIntegrations).toBe(true);
    expect(resumeData.recommendedTeam.length).toBeGreaterThanOrEqual(3);
  });

  it("3. Handles integration recommendation, read vs write capability separation, OAuth callback token validation, and never exposes tokens", async () => {
    const headers = makeAuthHeader();
    const wsRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "DevPulse",
        productDescription: "Developer productivity and incident analytics platform.",
        challenges: ["Production sentry incidents and GitHub PR backlog"],
      },
    });
    const companyId = wsRes.json().data.company.id;

    // Fetch catalog before connecting — must not show unverified connections
    const catRes = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyId}/integrations`,
      headers,
    });
    expect(catRes.statusCode).toBe(200);
    const catalog = catRes.json().data.catalog;
    const ghItem = catalog.find((c: any) => c.providerId === "github");
    expect(ghItem).toBeDefined();
    expect(ghItem.recommended).toBe(true);
    expect(ghItem.connected).toBe(false);
    expect(ghItem.permissionsBreakdown.readOnly.length).toBeGreaterThan(0);
    expect(ghItem.permissionsBreakdown.writeExecute.length).toBeGreaterThan(0);

    // Simulate OAuth state + callback with valid token
    store.oAuthStates.push({
      id: nextId(),
      stateToken: "valid_state_123",
      companyId,
      userId: "66f000000000000000000001",
      provider: "github",
      redirectUri: "http://localhost:4000/api/v1/integrations/github/callback",
      returnTo: "/onboarding",
      expiresAt: new Date(Date.now() + 60000),
    });

    const { IntegrationRegistry } = await import("@clone/integration-framework");
    const ghProvider = IntegrationRegistry.getInstance().getProvider("github")!;
    vi.spyOn(ghProvider, "handleCallback").mockResolvedValueOnce({
      accountName: "devpulse-org",
      accountEmail: "eng@devpulse.io",
      accessToken: "gho_real_verified_oauth_token_999",
      refreshToken: "ghr_refresh_999",
      scopes: ["read:user", "repo"],
    });

    const cbRes = await app.inject({
      method: "GET",
      url: "/api/v1/integrations/github/callback?code=code_abc&state=valid_state_123",
    });
    expect(cbRes.statusCode).toBe(302);
    expect(cbRes.headers.location).toContain("status=success");
    expect(cbRes.headers.location).toContain("returnTo=%2Fonboarding");

    // Verify connection is persisted and sanitized (encryptedToken is NEVER returned in API response)
    const afterRes = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyId}/integrations`,
      headers,
    });
    const afterData = afterRes.json().data;
    expect(afterData.connections.length).toBe(1);
    expect(afterData.connections[0].provider).toBe("github");
    expect(afterData.connections[0].permissionLevel).toBe("READ_WRITE");
    expect(afterData.connections[0].encryptedToken).toBeUndefined();
    expect(afterData.connections[0].refreshToken).toBeUndefined();
  });

  it("4, 5 & 6. Runs discovery with partial failures, deduplicates concurrent/idempotent runs, and attaches traceable source evidence + freshness metadata", async () => {
    const headers = makeAuthHeader();
    const wsRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "Nimbus Cloud",
        productDescription: "Multi-region serverless container platform for AI workloads.",
        goals: ["Reduce cold start latency below 150ms"],
        challenges: ["High memory pressure on worker nodes"],
      },
    });
    const companyId = wsRes.json().data.company.id;

    // Connect GitHub (valid) and Notion (will fail during ingestion to test partial failure handling)
    store.connectedAccounts.push(
      {
        id: nextId(),
        companyId,
        provider: "github",
        accountName: "nimbus-org",
        encryptedToken: encryptTestToken("gho_live_valid_token_abc"),
        status: "CONNECTED",
      },
      {
        id: nextId(),
        companyId,
        provider: "notion",
        accountName: "nimbus-docs",
        encryptedToken: encryptTestToken("ntn_live_token_that_errors"),
        status: "CONNECTED",
      }
    );

    // Mock GitHub API responses for discovery
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes("/user/repos")) {
        return new Response(
          JSON.stringify([
            {
              full_name: "nimbus-org/runtime",
              html_url: "https://github.com/nimbus-org/runtime",
              description: "Serverless container scheduler",
              default_branch: "main",
              language: "TypeScript",
              updated_at: "2026-10-28T10:00:00Z",
              open_issues_count: 3,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/contents/README.md")) {
        return new Response("# Nimbus Runtime\nFast container orchestration with Firecracker microVMs.", { status: 200 });
      }
      if (url.includes("/contents")) {
        return new Response(JSON.stringify([{ name: "README.md", path: "README.md", type: "file" }]), { status: 200 });
      }
      if (url.includes("/commits")) {
        return new Response(
          JSON.stringify([{ sha: "a1b2c3d4", commit: { message: "Fix cold-start pool warmer", author: { date: "2026-10-28T09:00:00Z" } } }]),
          { status: 200 }
        );
      }
      if (url.includes("/issues")) {
        return new Response(
          JSON.stringify([{ number: 42, state: "open", title: "Worker OOM under burst load", body: "Needs memory cgroup cap", updated_at: "2026-10-28T08:00:00Z" }]),
          { status: 200 }
        );
      }
      if (url.includes("/pulls")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });

    const discRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/discovery/runs`,
      headers,
      payload: {
        idempotencyKey: "idem-run-1",
        awaitCompletion: true,
      },
    });

    expect(discRes.statusCode).toBe(200);
    const runData = discRes.json().data;
    // GitHub succeeded while Notion failed -> PARTIAL status
    expect(runData.run.status).toBe("PARTIAL");
    expect(runData.report).toBeDefined();
    expect(runData.report.limitations.some((l: string) => l.includes("notion"))).toBe(true);

    // Duplicate discovery call with same idempotencyKey must be deduplicated
    const dupRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/discovery/runs`,
      headers,
      payload: {
        idempotencyKey: "idem-run-1",
      },
    });
    expect(dupRes.json().data.deduplicated).toBe(true);
    expect(store.discoveryRuns.length).toBe(1);

    // Inspect generated report & findings for traceable evidence and timestamps
    const reportRes = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyId}/intelligence/report`,
      headers,
    });
    const reportPayload = reportRes.json().data;
    expect(reportPayload.findings.length).toBeGreaterThan(0);
    const verifiedFinding = reportPayload.findings.find((f: any) => f.kind === "VERIFIED");
    expect(verifiedFinding).toBeDefined();
    expect(verifiedFinding.evidence.length).toBeGreaterThan(0);
    expect(verifiedFinding.evidence[0].sourceDocumentId).toBeTruthy();
    expect(verifiedFinding.lastVerifiedAt).toBeTruthy();
  });

  it("7, 8 & 9. Enforces company/Clone data isolation, persists PIA&T config without duplicates, and enforces AuthorityGate server-side permissions", async () => {
    const headersA = makeAuthHeader("66f000000000000000000001", "founderA@alpha.io");
    const headersB = makeAuthHeader("66f000000000000000000002", "founderB@beta.io");

    const wsA = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers: headersA,
      payload: { name: "Alpha Corp", productDescription: "Alpha secret compiler architecture." },
    });
    const companyA = wsA.json().data.company.id;

    const wsB = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers: headersB,
      payload: { name: "Beta Corp", productDescription: "Beta marketing automation suite." },
    });
    const companyB = wsB.json().data.company.id;

    // Cross-company access must be forbidden (403)
    const crossAccess = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyA}/nora/overview`,
      headers: headersB,
    });
    expect(crossAccess.statusCode).toBe(403);

    // Provision AI Team on Company A with custom PIA&T overrides
    const teamRes1 = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyA}/onboarding/team`,
      headers: headersA,
      payload: {
        selectedExecutives: ["CTO", "CMO"],
        executiveCustomizations: {
          CTO: {
            name: "Dr. Atlas",
            role: "Chief Technology Officer (CTO)",
            personality: "Formal, systems-oriented rustacean.",
            allowedIntegrations: ["github", "sentry"],
            knowledgeScopes: ["engineering", "general"],
          },
        },
      },
    });
    expect(teamRes1.statusCode).toBe(200);
    expect(teamRes1.json().data.createdCount).toBe(2);

    // Retry provisioning same roles — must update in place without creating duplicates
    const teamRes2 = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyA}/onboarding/team`,
      headers: headersA,
      payload: {
        selectedExecutives: ["CTO", "CMO"],
      },
    });
    expect(teamRes2.statusCode).toBe(200);
    expect(teamRes2.json().data.reusedCount).toBe(2);
    expect(store.aIEmployees.filter((e) => e.companyId === companyA).length).toBe(2);

    const cto = store.aIEmployees.find((e) => e.companyId === companyA && /cto|technology/i.test(e.role));
    const cmo = store.aIEmployees.find((e) => e.companyId === companyA && /cmo|marketing/i.test(e.role));
    expect(cto).toBeDefined();
    expect(cmo).toBeDefined();
    expect(cto.piat.identity.name).toBeDefined();
    expect(cto.piat.teamConduct.neverPretendWorkDone).toBe(true);

    // Verify Clone-level knowledge domain scoping & company isolation
    store.knowledgeChunks.push(
      {
        id: nextId(),
        companyId: companyA,
        sourceDocumentId: nextId(),
        chunkIndex: 0,
        text: "Internal Rust kernel memory allocator architecture",
        keywords: ["rust", "kernel", "architecture"],
        knowledgeDomain: "engineering",
      },
      {
        id: nextId(),
        companyId: companyB,
        sourceDocumentId: nextId(),
        chunkIndex: 0,
        text: "Beta Corp confidential ad spend",
        keywords: ["beta", "spend"],
        knowledgeDomain: "growth",
      }
    );

    const cmoSearch = await searchCompanyKnowledge({
      companyId: companyA,
      query: "rust kernel architecture",
      employeeId: cmo.id,
    });
    // CMO only has ["growth", "product", "general"] scopes, not "engineering"
    expect(cmoSearch.chunks.length).toBe(0);

    const ctoSearch = await searchCompanyKnowledge({
      companyId: companyA,
      query: "rust kernel architecture",
      employeeId: cto.id,
    });
    expect(ctoSearch.chunks.length).toBe(1);
    expect(ctoSearch.chunks[0].companyId).toBe(companyA);

    // Verify AuthorityGate server-side enforcement
    const gate = new AuthorityGate();
    const ctoContext: any = {
      cloneId: cto.id,
      companyId: companyA,
      identity: { name: cto.name, role: cto.role, responsibilities: cto.responsibilities.join(", ") },
      authority: { level: "EXECUTIVE" },
      integrations: cto.allowedIntegrations,
      permissions: cto.permissions,
    };

    // 1. LLM cannot modify its own authority
    const selfMod = gate.evaluate({
      context: ctoContext,
      actionId: "runtime.modify_authority",
      connectedProviders: ["github"],
    });
    expect(selfMod.decision).toBe("DENY");

    // 2. CTO cannot execute financial Stripe refunds
    const finAttempt = gate.evaluate({
      context: ctoContext,
      actionId: "stripe.issue_refund",
      connectedProviders: ["github", "stripe"],
    });
    expect(finAttempt.decision).toBe("DENY");

    // 3. Production deployment ALWAYS requires human approval
    const deployAttempt = gate.evaluate({
      context: ctoContext,
      actionId: "github.deploy_production",
      connectedProviders: ["github"],
    });
    expect(deployAttempt.decision).toBe("APPROVAL");
    expect(deployAttempt.requiresApproval).toBe(true);
  });

  it("10, 11 & 12. Requires founder approval before consequential work, populates Nora Overview, and verifies runtime task execution", async () => {
    const headers = makeAuthHeader();
    const wsRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "Orbit AI",
        productDescription: "Autonomous satellite mission planning platform.",
        goals: ["Automate telemetry anomaly triage"],
        challenges: ["Slow ground station handoffs"],
      },
    });
    const companyId = wsRes.json().data.company.id;

    // Run discovery (workspace-only mode) and provision CTO
    await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/discovery/runs`,
      headers,
      payload: { awaitCompletion: true },
    });

    await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/onboarding/team`,
      headers,
      payload: { selectedExecutives: ["CTO"] },
    });

    const findings = store.productFindings.filter((f) => f.companyId === companyId);
    expect(findings.length).toBeGreaterThan(0);

    // Approve starting plan with one normal finding and one high-risk approval-gated custom task
    const planRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/intelligence/starting-plan`,
      headers,
      payload: {
        findingIds: [findings[0].id],
        customTasks: [
          {
            title: "Deploy production ground-station firmware update",
            expectedOutcome: "Production rollout verified",
            suggestedOwnerRole: "CTO",
            approvalRequired: true,
          },
        ],
      },
    });

    expect(planRes.statusCode).toBe(200);
    const planData = planRes.json().data;
    expect(planData.count).toBe(2);
    expect(planData.queuedExecutions.length).toBe(1);
    expect(planData.pendingApprovals.length).toBe(1);

    const gatedTask = planData.tasks.find((t: any) => t.approvalRequired);
    const readyTask = planData.tasks.find((t: any) => !t.approvalRequired);
    expect(gatedTask.status).toBe("WAITING_FOR_APPROVAL");
    expect(readyTask.status).toBe("PENDING");

    // Attempting to execute gatedTask before founder approval MUST fail
    const prematureExec = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/tasks/${gatedTask.id}/execute`,
      headers,
      payload: {},
    });
    expect(prematureExec.statusCode).toBe(400);
    expect(prematureExec.json().error.message).toContain("founder approval");

    // Execute readyTask and verify runtime verification evidence + CompanyFact creation
    const execRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/tasks/${readyTask.id}/execute`,
      headers,
      payload: {},
    });
    expect(execRes.statusCode).toBe(200);
    const executedTask = execRes.json().data.task;
    expect(executedTask.status).toBe("COMPLETED");
    expect(executedTask.verifiedAt).toBeDefined();
    expect(executedTask.verificationEvidence.verifiedBy).toBe("RuntimeEngine");
    const verifiedFact = store.companyFacts.find((f) => f.companyId === companyId && f.key === `verified_task_${readyTask.id}`);
    expect(verifiedFact).toBeDefined();
    expect(verifiedFact.kind).toBe("VERIFIED");

    // Verify Nora Overview returns complete workspace intelligence state
    const overviewRes = await app.inject({
      method: "GET",
      url: `/api/v1/companies/${companyId}/nora/overview`,
      headers,
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json().data;
    expect(overview.company.onboardingCompleted).toBe(true);
    expect(overview.team.length).toBe(1);
    expect(overview.tasks.total).toBe(2);
    expect(overview.tasks.completed).toBe(1);
    expect(overview.verifiedOutcomes.length).toBe(1);
    expect(overview.tasks.waitingApproval).toBe(1);
    expect(overview.pendingApprovals.length).toBe(1);
    expect(overview.briefing.productSummary).toContain("Orbit AI");

    // Verify Nora Chat responds with grounded workspace intelligence and never leaks secrets
    const chatRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/nora/chat`,
      headers,
      payload: { message: "What are our current priorities and pending approvals?" },
    });
    expect(chatRes.statusCode).toBe(200);
    const chatData = chatRes.json().data;
    expect(chatData.response).toContain("Orbit AI");
    expect(chatData.evidenceUsed.pendingApprovalCount).toBe(1);
  });

  it("13. Supports force re-run discovery, recovers stale runs, extracts Vercel/GitHub intelligence, and refreshes open findings without losing approved ones", async () => {
    const headers = makeAuthHeader();
    const wsRes = await app.inject({
      method: "POST",
      url: "/api/v1/companies/workspace",
      headers,
      payload: {
        name: "PulseStack",
        productDescription: "Autonomous deployment intelligence platform.",
        goals: ["Achieve 99.9% deployment success rate"],
        challenges: ["Intermittent frontend build errors"],
      },
    });
    const companyId = wsRes.json().data.company.id;

    // Seed a stale RUNNING run (5 minutes old) to ensure auto-recovery works
    store.discoveryRuns.push({
      id: nextId(),
      companyId,
      status: "RUNNING",
      sources: ["github"],
      startedAt: new Date(Date.now() - 5 * 60 * 1000),
      createdAt: new Date(Date.now() - 5 * 60 * 1000),
      idempotencyKey: "stale-key",
    });

    store.connectedAccounts.push(
      {
        id: nextId(),
        companyId,
        provider: "github",
        accountName: "pulsestack",
        encryptedToken: encryptTestToken("gho_live_valid_token_xyz"),
        status: "CONNECTED",
      },
      {
        id: nextId(),
        companyId,
        provider: "vercel",
        accountName: "pulsestack-vercel",
        encryptedToken: encryptTestToken("vcp_live_valid_token_xyz"),
        status: "CONNECTED",
      }
    );

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes("/user/repos")) {
        return new Response(
          JSON.stringify([
            {
              full_name: "pulsestack/web",
              html_url: "https://github.com/pulsestack/web",
              description: "Next.js control plane",
              default_branch: "main",
              language: "TypeScript",
              updated_at: "2026-12-01T10:00:00Z",
              open_issues_count: 2,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("/contents/package.json")) {
        return new Response(
          JSON.stringify({
            name: "pulsestack-web",
            dependencies: { next: "16.0.0", react: "19.0.0", tailwindcss: "4.0.0", fastify: "5.0.0" },
          }),
          { status: 200 }
        );
      }
      if (url.includes("/contents")) {
        return new Response(JSON.stringify([{ name: "package.json", path: "package.json", type: "file" }]), { status: 200 });
      }
      if (url.includes("api.vercel.com/v9/projects")) {
        return new Response(
          JSON.stringify({
            projects: [{ id: "prj_1", name: "pulsestack-app", framework: "nextjs", targets: { production: { url: "pulsestack.vercel.app" } } }],
          }),
          { status: 200 }
        );
      }
      if (url.includes("api.vercel.com/v6/deployments")) {
        return new Response(
          JSON.stringify({
            deployments: [
              { uid: "dpl_err_1", name: "pulsestack-app", state: "ERROR", readyState: "ERROR", url: "pulsestack-err.vercel.app", target: "production", created: Date.now() },
              { uid: "dpl_ok_1", name: "pulsestack-app", state: "READY", readyState: "READY", url: "pulsestack.vercel.app", target: "production", created: Date.now() - 60000 },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes("api.vercel.com/v3/deployments/dpl_err_1/events")) {
        return new Response(JSON.stringify([{ text: "Type error: Property 'foo' does not exist on type 'Bar'." }]), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });

    // First run recovers stale run and ingests GitHub + Vercel
    const firstRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/discovery/runs`,
      headers,
      payload: { idempotencyKey: "discover-key-1", awaitCompletion: true },
    });
    expect(firstRes.statusCode).toBe(200);
    const firstData = firstRes.json().data;
    expect(firstData.deduplicated).toBeUndefined();
    expect(firstData.run.status).toBe("COMPLETED");
    expect(firstData.report.sections.detectedStack).toContain("Next.js");
    expect(firstData.report.sections.detectedStack).toContain("Vercel");

    // Approve one finding to verify re-run preserves founder decisions
    const approvedTarget = store.productFindings.find((f) => f.companyId === companyId && f.category === "BUG");
    expect(approvedTarget).toBeDefined();
    approvedTarget.status = "APPROVED";

    // Explicit force re-run MUST NOT deduplicate even with the same idempotencyKey
    const rerunRes = await app.inject({
      method: "POST",
      url: `/api/v1/companies/${companyId}/discovery/runs`,
      headers,
      payload: { idempotencyKey: "discover-key-1", force: true, awaitCompletion: true },
    });
    expect(rerunRes.statusCode).toBe(200);
    const rerunData = rerunRes.json().data;
    expect(rerunData.deduplicated).toBeUndefined();
    expect(rerunData.run.status).toBe("COMPLETED");
    // Source results on re-run still accurately report fetched docs (not 0)
    const vercelResult = rerunData.run.sourceResults.find((s: any) => s.provider === "vercel");
    expect(vercelResult?.status).toBe("OK");
    expect(vercelResult?.documentsFound).toBeGreaterThan(0);
    // Founder's APPROVED finding is preserved
    expect(store.productFindings.some((f) => f.id === approvedTarget.id && f.status === "APPROVED")).toBe(true);
  });
});
