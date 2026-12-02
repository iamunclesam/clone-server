import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import { kickoffPostOnboardingAutonomy } from "../studio/content-engine.service";
import { runAutonomousCycle } from "../studio/studio.service";

const ONBOARDING_STEPS = [
  "workspace",
  "connect",
  "discover",
  "report",
  "team",
  "permissions",
  "plan",
  "complete",
] as const;

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) {
    reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } });
    return null;
  }
  return m;
}

function buildRecommendedTeam(company: any, connectedProviders: string[], findings: any[]) {
  const contextText = [
    company?.productDescription || "",
    company?.businessStage || "",
    ...(Array.isArray(company?.goals) ? company.goals : []),
    ...(Array.isArray(company?.challenges) ? company.challenges : []),
    ...findings.map((f: any) => `${f.title || ""} ${f.summary || ""} ${f.suggestedOwnerRole || ""}`),
  ]
    .join(" ")
    .toLowerCase();

  const hasEng =
    connectedProviders.includes("github") ||
    connectedProviders.includes("gitlab") ||
    connectedProviders.includes("sentry") ||
    /code|architecture|engineering|bug|tech|ship|api|platform|product/.test(contextText);
  const hasMarketing =
    connectedProviders.includes("hubspot") ||
    connectedProviders.includes("posthog") ||
    /market|growth|customer|campaign|content|launch|gtm|sales|positioning/.test(contextText);
  const hasOps =
    connectedProviders.includes("linear") ||
    connectedProviders.includes("notion") ||
    connectedProviders.includes("slack") ||
    connectedProviders.includes("calendar") ||
    /operation|process|coordinat|roadmap|follow-up|support|execution/.test(contextText);

  return [
    {
      key: "CTO",
      name: "Alex",
      role: "Chief Technology Officer (CTO)",
      recommended: true,
      reason: hasEng
        ? "Recommended to own architecture, repository health, code reviews, technical debt, and engineering coordination."
        : "Core technical leader for product architecture and engineering execution.",
      suggestedIntegrations: ["github", "linear", "sentry", "slack"],
      knowledgeScopes: ["engineering", "product", "general"],
    },
    {
      key: "CMO",
      name: "Maya",
      role: "Chief Marketing Officer (CMO)",
      recommended: hasMarketing || (company?.goals || []).length > 0,
      reason: hasMarketing
        ? "Recommended based on your growth/positioning goals to drive GTM strategy, campaigns, and customer insights."
        : "Drives positioning, content strategy, launch campaigns, and growth analytics.",
      suggestedIntegrations: ["hubspot", "notion", "gmail", "slack"],
      knowledgeScopes: ["growth", "product", "general"],
    },
    {
      key: "COO",
      name: "Jordan",
      role: "Chief Operating Officer (COO)",
      recommended: hasOps || (company?.challenges || []).length > 0,
      reason: hasOps
        ? "Recommended to coordinate cross-functional execution, processes, calendar follow-ups, and blocker resolution."
        : "Manages operations, internal processes, task follow-ups, and execution cadence.",
      suggestedIntegrations: ["linear", "notion", "calendar", "gmail", "slack"],
      knowledgeScopes: ["operations", "product", "general"],
    },
    {
      key: "CFO",
      name: "Marcus",
      role: "Chief Financial Officer (CFO)",
      recommended: connectedProviders.includes("stripe") || /finance|revenue|runway|budget|pricing|billing/.test(contextText),
      reason: "Optional specialist for revenue tracking, unit economics, runway modeling, and spend governance.",
      suggestedIntegrations: ["stripe", "notion", "slack"],
      knowledgeScopes: ["growth", "operations", "general"],
    },
  ];
}

async function seedWorkspaceFacts(companyId: string, data: {
  websiteUrl?: string;
  productDescription: string;
  businessStage?: string;
  goals?: string[];
  challenges?: string[];
}) {
  const now = new Date();
  await prisma.companyFact.upsert({
    where: { companyId_key: { companyId, key: "product_description" } },
    create: {
      companyId,
      key: "product_description",
      content: data.productDescription,
      kind: "VERIFIED",
      confidence: 1.0,
      knowledgeDomain: "general",
      sourceVersion: "workspace-setup",
      evidence: [{ sourceDocumentId: "workspace", url: data.websiteUrl || "", path: "company.productDescription", retrievedAt: now, excerpt: data.productDescription.slice(0, 240), sourceVersion: "workspace-setup" }],
      lastVerifiedAt: now,
    },
    update: { content: data.productDescription, kind: "VERIFIED", confidence: 1.0, lastVerifiedAt: now },
  }).catch(() => null);

  if (data.businessStage) {
    await prisma.companyFact.upsert({
      where: { companyId_key: { companyId, key: "business_stage" } },
      create: {
        companyId,
        key: "business_stage",
        content: `Business stage: ${data.businessStage}`,
        kind: "VERIFIED",
        confidence: 1.0,
        knowledgeDomain: "general",
        sourceVersion: "workspace-setup",
        evidence: [{ sourceDocumentId: "workspace", url: "", path: "company.businessStage", retrievedAt: now, excerpt: data.businessStage, sourceVersion: "workspace-setup" }],
        lastVerifiedAt: now,
      },
      update: { content: `Business stage: ${data.businessStage}`, kind: "VERIFIED", confidence: 1.0, lastVerifiedAt: now },
    }).catch(() => null);
  }
}

export async function onboardingProgressRoutes(app: FastifyInstance) {
  // POST /companies/workspace — create or resume workspace (idempotent by name+owner or companyId)
  app.post("/workspace", { preHandler: [requireAuth] }, async (request, reply) => {
    const body = z.object({
      name: z.string().trim().min(2, "Company/product name must be at least 2 characters").max(80),
      websiteUrl: z.string().trim().url("Please enter a valid URL (e.g. https://example.com)").optional().or(z.literal("")),
      productDescription: z.string().trim().min(10, "Product description must be at least 10 characters").max(4000),
      businessStage: z.string().trim().max(80).optional(),
      goals: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
      challenges: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
      companySize: z.string().max(40).optional(),
      companyType: z.string().max(80).optional(),
      emailDomain: z.string().max(120).optional(),
      githubRepo: z.string().max(200).optional(),
      googleWorkspaceEmail: z.string().max(120).optional(),
      /** If provided, update this existing workspace instead of creating another */
      companyId: z.string().optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: body.error.issues[0]?.message || "Invalid workspace details",
          details: body.error.flatten().fieldErrors,
          requestId: request.id,
        },
      });
    }

    const data = body.data;
    const userId = request.user!.userId;

    // Resume / update existing workspace by explicit companyId
    if (data.companyId) {
      const membership = await guardCompanyAccess(data.companyId, userId, reply, request.id);
      if (!membership) return;

      const existing = await prisma.company.findUnique({ where: { id: data.companyId } });
      if (!existing) {
        return reply.status(404).send({
          success: false,
          error: { code: "NOT_FOUND", message: "Workspace not found", requestId: request.id },
        });
      }

      const updated = await prisma.company.update({
        where: { id: data.companyId },
        data: {
          name: data.name,
          websiteUrl: data.websiteUrl !== undefined ? data.websiteUrl : existing.websiteUrl,
          productDescription: data.productDescription,
          businessStage: data.businessStage || existing.businessStage || "early",
          goals: data.goals || existing.goals || [],
          challenges: data.challenges || existing.challenges || [],
          companySize: data.companySize || existing.companySize,
          companyType: data.companyType || existing.companyType,
          emailDomain: data.emailDomain || existing.emailDomain,
          githubRepo: data.githubRepo !== undefined ? data.githubRepo : existing.githubRepo,
          googleWorkspaceEmail: data.googleWorkspaceEmail !== undefined ? data.googleWorkspaceEmail : existing.googleWorkspaceEmail,
          onboardingStep: existing.onboardingCompleted
            ? existing.onboardingStep
            : existing.onboardingStep === "workspace"
            ? "connect"
            : existing.onboardingStep || "connect",
        },
      });

      await seedWorkspaceFacts(data.companyId, data);
      await prisma.auditLog.create({
        data: {
          companyId: data.companyId,
          userId,
          action: "WORKSPACE_UPDATED",
          resource: data.name,
          result: "SUCCESS",
        },
      }).catch(() => null);

      return reply.send({
        success: true,
        data: { company: updated, resumed: true },
        requestId: request.id,
      });
    }

    // Prevent duplicate workspaces on retries: reuse user's latest incomplete onboarding company or same-named company
    const memberships = await prisma.membership.findMany({ where: { userId } });
    for (const mem of memberships) {
      const cid = mem.companyId?.id || mem.companyId;
      if (!cid) continue;
      const c = await prisma.company.findUnique({ where: { id: String(cid) } });
      if (
        c &&
        ((!c.onboardingCompleted && c.onboardingStep !== "complete") ||
          String(c.name || "").trim().toLowerCase() === data.name.toLowerCase())
      ) {
        const updated = await prisma.company.update({
          where: { id: c.id },
          data: {
            name: data.name,
            websiteUrl: data.websiteUrl || c.websiteUrl || "",
            productDescription: data.productDescription,
            businessStage: data.businessStage || c.businessStage || "early",
            goals: data.goals || c.goals || [],
            challenges: data.challenges || c.challenges || [],
            companySize: data.companySize || c.companySize,
            companyType: data.companyType || c.companyType,
            emailDomain: data.emailDomain || c.emailDomain,
            githubRepo: data.githubRepo || c.githubRepo,
            googleWorkspaceEmail: data.googleWorkspaceEmail || c.googleWorkspaceEmail,
            onboardingStep: c.onboardingCompleted ? c.onboardingStep : c.onboardingStep === "workspace" ? "connect" : c.onboardingStep || "connect",
          },
        });
        await seedWorkspaceFacts(c.id, data);
        return reply.send({
          success: true,
          data: { company: updated, resumed: true },
          requestId: request.id,
        });
      }
    }

    const derivedDomain = (data.emailDomain || data.websiteUrl || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "")
      .trim();
    const slug = data.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") + "-" + Date.now();

    const company = await prisma.company.create({
      data: {
        name: data.name,
        slug,
        websiteUrl: data.websiteUrl || "",
        productDescription: data.productDescription,
        businessStage: data.businessStage || "early",
        goals: data.goals || [],
        challenges: data.challenges || [],
        companySize: data.companySize || "1-10",
        companyType: data.companyType || "Product / SaaS Platform",
        emailDomain: derivedDomain || "",
        githubRepo: data.githubRepo || "",
        googleWorkspaceEmail: data.googleWorkspaceEmail || "",
        onboardingCompleted: false,
        onboardingStep: "connect",
        discoveryStatus: "NOT_STARTED",
        onboardingDraft: {},
      },
    });

    const companyId = company.id || company._id?.toString();
    await prisma.membership.create({
      data: { userId, companyId, role: "OWNER" },
    });

    await seedWorkspaceFacts(companyId, data);

    await prisma.auditLog.create({
      data: {
        companyId,
        userId,
        action: "WORKSPACE_CREATED",
        resource: data.name,
        result: "SUCCESS",
      },
    }).catch(() => null);

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "WORKSPACE_CREATED",
        resource: data.name,
        status: "COMPLETED",
        details: `Created workspace "${data.name}" (${data.businessStage || "early"} stage).`,
      },
    }).catch(() => null);

    return reply.send({
      success: true,
      data: { company: { ...company, id: companyId }, resumed: false },
      requestId: request.id,
    });
  });

  // GET /companies/:companyId/onboarding — current progress for resume
  app.get("/:companyId/onboarding", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Company not found", requestId: request.id },
      });
    }

    const integrations = await prisma.connectedAccount.findMany({
      where: { companyId, status: "CONNECTED" },
    });
    const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
    const discovery = await prisma.discoveryRun.findFirst({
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
    const tasks = await prisma.task.findMany({
      where: { companyId },
      take: 30,
      orderBy: { createdAt: "desc" },
    });

    const connectedProviders = integrations.map((i: any) => ({
      id: i.id,
      provider: i.provider,
      accountName: i.accountName,
      accountEmail: i.accountEmail,
      permissionLevel: i.permissionLevel || "READ_ONLY",
      grantedScopes: i.grantedScopes || [],
      lastSyncAt: i.lastSyncAt || null,
      lastSyncStatus: i.lastSyncStatus || "NEVER",
      status: i.status,
    }));

    const recommendedTeam = buildRecommendedTeam(
      company,
      connectedProviders.map((c: any) => c.provider),
      findings
    );

    return reply.send({
      success: true,
      data: {
        company,
        step: company.onboardingStep || "workspace",
        steps: ONBOARDING_STEPS,
        connectedProviders,
        employees,
        employeeCount: employees.length,
        recommendedTeam,
        discoveryStatus: company.discoveryStatus,
        discoveryRun: discovery,
        hasReport: Boolean(report),
        report,
        findings,
        tasks,
        draft: company.onboardingDraft || {},
      },
      requestId: request.id,
    });
  });

  // PATCH /companies/:companyId/onboarding — save step + draft (resume support)
  app.patch("/:companyId/onboarding", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = z.object({
      step: z.enum(ONBOARDING_STEPS).optional(),
      draft: z.record(z.any()).optional(),
      markComplete: z.boolean().optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid onboarding progress update", requestId: request.id },
      });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Company not found", requestId: request.id },
      });
    }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: {
        ...(body.data.step ? { onboardingStep: body.data.step } : {}),
        ...(body.data.draft
          ? { onboardingDraft: { ...(company.onboardingDraft || {}), ...body.data.draft } }
          : {}),
        ...(body.data.markComplete
          ? { onboardingCompleted: true, onboardingStep: "complete" }
          : {}),
      },
    });

    if (body.data.markComplete) {
      await prisma.auditLog.create({
        data: {
          companyId,
          userId: request.user!.userId,
          action: "ONBOARDING_COMPLETED",
          resource: company.name,
          result: "SUCCESS",
        },
      }).catch(() => null);

      // Immediately launch Lloura's post-onboarding autonomous kickoff in the background:
      // seeds SOPs, runs CMO live market research + weekly content strategy, and starts autonomous execution!
      if (process.env.NODE_ENV !== "test") {
        kickoffPostOnboardingAutonomy(companyId)
          .then(() => runAutonomousCycle(companyId, { maxActions: 2, trigger: "AUTOPILOT" }))
          .catch((err) => console.warn("Post-onboarding autonomy kickoff error:", err?.message));
      }
    }

    return reply.send({ success: true, data: { company: updated }, requestId: request.id });
  });
}
