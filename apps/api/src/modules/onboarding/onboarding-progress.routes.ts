import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import crypto from "crypto";
import { PREDEFINED_EXECUTIVES } from "./onboarding.routes";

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

export async function onboardingProgressRoutes(app: FastifyInstance) {
  // POST /companies/workspace — create or resume workspace (idempotent by name+owner)
  app.post("/workspace", { preHandler: [requireAuth] }, async (request, reply) => {
    const body = z.object({
      name: z.string().min(2).max(80),
      websiteUrl: z.string().url().optional().or(z.literal("")),
      productDescription: z.string().min(10).max(4000),
      businessStage: z.string().max(80).optional(),
      goals: z.array(z.string().max(200)).max(10).optional(),
      challenges: z.array(z.string().max(200)).max(10).optional(),
      companySize: z.string().max(40).optional(),
      companyType: z.string().max(80).optional(),
      emailDomain: z.string().max(120).optional(),
      /** If provided, update this existing incomplete workspace instead of creating another */
      companyId: z.string().optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid workspace details", requestId: request.id },
      });
    }

    const data = body.data;
    const userId = request.user!.userId;

    // Resume / update existing incomplete workspace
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
          websiteUrl: data.websiteUrl || existing.websiteUrl,
          productDescription: data.productDescription,
          businessStage: data.businessStage || existing.businessStage,
          goals: data.goals || existing.goals || [],
          challenges: data.challenges || existing.challenges || [],
          companySize: data.companySize || existing.companySize,
          companyType: data.companyType || existing.companyType,
          emailDomain: data.emailDomain || existing.emailDomain,
          onboardingStep: existing.onboardingCompleted ? existing.onboardingStep : "connect",
        },
      });

      return reply.send({
        success: true,
        data: { company: updated, resumed: true },
        requestId: request.id,
      });
    }

    // Prevent duplicate bare workspaces: reuse user's latest incomplete onboarding company
    const memberships = await prisma.membership.findMany({ where: { userId } });
    for (const mem of memberships) {
      const cid = mem.companyId?.id || mem.companyId;
      if (!cid) continue;
      const c = await prisma.company.findUnique({ where: { id: String(cid) } });
      if (c && !c.onboardingCompleted && c.onboardingStep !== "complete") {
        const updated = await prisma.company.update({
          where: { id: c.id },
          data: {
            name: data.name,
            websiteUrl: data.websiteUrl || undefined,
            productDescription: data.productDescription,
            businessStage: data.businessStage,
            goals: data.goals || [],
            challenges: data.challenges || [],
            companySize: data.companySize,
            companyType: data.companyType,
            emailDomain: data.emailDomain,
            onboardingStep: "connect",
          },
        });
        return reply.send({
          success: true,
          data: { company: updated, resumed: true },
          requestId: request.id,
        });
      }
    }

    const emailDomain = (data.emailDomain || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "") || undefined;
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
        emailDomain: emailDomain || "",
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

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "WORKSPACE_CREATED",
        resource: data.name,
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

    return reply.send({
      success: true,
      data: {
        company,
        step: company.onboardingStep || "workspace",
        steps: ONBOARDING_STEPS,
        connectedProviders: integrations.map((i: any) => ({
          provider: i.provider,
          accountName: i.accountName,
          accountEmail: i.accountEmail,
          status: i.status,
        })),
        employeeCount: employees.length,
        discoveryStatus: company.discoveryStatus,
        discoveryRun: discovery,
        hasReport: Boolean(report),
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

    return reply.send({ success: true, data: { company: updated }, requestId: request.id });
  });

  // POST /companies/:companyId/onboarding/team — idempotent Clone provisioning
  app.post("/:companyId/onboarding/team", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!(await guardCompanyAccess(companyId, request.user!.userId, reply, request.id))) return;

    const body = z.object({
      selectedExecutives: z.array(z.string()).min(1).max(8),
      customClones: z.array(z.object({
        name: z.string().min(2).max(80),
        role: z.string().min(2).max(80),
        department: z.string().optional(),
        responsibilities: z.array(z.string()).optional(),
        personality: z.string().optional(),
        requiredIntegrations: z.array(z.string()).optional(),
      })).optional(),
    }).safeParse(request.body || {});

    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Select at least one AI employee", requestId: request.id },
      });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return reply.status(404).send({
        success: false,
        error: { code: "NOT_FOUND", message: "Company not found", requestId: request.id },
      });
    }

    const emailDomain = (company.emailDomain || "company.com").replace(/^https?:\/\//, "").replace(/\/.*$/, "") || "company.com";
    const existing = await prisma.aIEmployee.findMany({ where: { companyId } });
    const created: any[] = [];
    const reused: any[] = [];

    const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    const solAddress = () => {
      const bytes = crypto.randomBytes(32);
      let addr = "";
      for (let i = 0; i < 44; i++) addr += alphabet[(bytes[i % 32] + i * 7) % alphabet.length];
      return addr;
    };

    for (const key of body.data.selectedExecutives) {
      const exec = PREDEFINED_EXECUTIVES[key];
      if (!exec) continue;
      const already = existing.find((e: any) =>
        String(e.role || "").toLowerCase() === exec.role.toLowerCase() ||
        String(e.name || "").toLowerCase() === exec.name.toLowerCase()
      );
      if (already) {
        reused.push(already);
        continue;
      }

      const workEmail = `${exec.workEmailPrefix}@${emailDomain}`;
      const empDoc = await prisma.aIEmployee.create({
        data: {
          companyId,
          name: exec.name,
          role: exec.role,
          department: exec.department,
          workEmail,
          shortDescription: exec.shortDescription,
          personality: exec.personality,
          systemInstructions: `You are ${exec.name}, ${exec.role} at ${company.name}. Responsibilities: ${exec.responsibilities.join("; ")}. Never pretend work was done without empirical proof.`,
          responsibilities: exec.responsibilities,
          piat: {
            personality: exec.piat.personality,
            identity: { ...exec.piat.identity, workEmail },
            authority: exec.piat.authority,
            teamConduct: exec.piat.teamConduct,
          },
          solanaWallet: {
            address: solAddress(),
            solBalance: exec.solanaWallet.solBalance,
            tokens: exec.solanaWallet.tokens,
            txLimitSol: exec.solanaWallet.txLimitSol,
            autoApproveLimitSol: exec.solanaWallet.autoApproveLimitSol,
            requiresApproval: exec.solanaWallet.requiresApproval,
          },
          status: "ACTIVE",
          maxMonthlySpend: exec.piat.authority.maxMonthlySpend,
          permissions: exec.suggestedApps.map((app) => ({
            toolName: `${app}.*`,
            requiresApproval: ["stripe", "vercel"].includes(app),
            writeAccess: true,
          })),
        },
      });
      const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
      created.push({ ...empObj, id: empObj.id || empObj._id?.toString() });
    }

    for (const custom of body.data.customClones || []) {
      const already = existing.find((e: any) =>
        String(e.name || "").toLowerCase() === custom.name.toLowerCase() &&
        String(e.role || "").toLowerCase() === custom.role.toLowerCase()
      );
      if (already) {
        reused.push(already);
        continue;
      }
      const empDoc = await prisma.aIEmployee.create({
        data: {
          companyId,
          name: custom.name,
          role: custom.role,
          department: custom.department || "Operations",
          workEmail: `${custom.name.toLowerCase().replace(/\s+/g, ".")}@${emailDomain}`,
          shortDescription: `Custom teammate: ${custom.role}`,
          personality: custom.personality || "Diligent, adaptive, clear communicator.",
          systemInstructions: `You are ${custom.name}, ${custom.role} at ${company.name}.`,
          responsibilities: custom.responsibilities || [],
          piat: {
            personality: custom.personality || "Diligent, adaptive, clear communicator.",
            identity: { name: custom.name, role: custom.role, department: custom.department || "Operations" },
            authority: { allowedTools: (custom.requiredIntegrations || []).map((a) => `${a}.*`), approvalRequiredTools: [] },
            teamConduct: { neverPretendWorkDone: true, reportBlockers: true },
          },
          status: "ACTIVE",
          permissions: (custom.requiredIntegrations || []).map((app) => ({
            toolName: `${app.toLowerCase()}.*`,
            requiresApproval: false,
            writeAccess: true,
          })),
        },
      });
      const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
      created.push({ ...empObj, id: empObj.id || empObj._id?.toString() });
    }

    await prisma.company.update({
      where: { id: companyId },
      data: { onboardingStep: "permissions" },
    });

    const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
    return reply.send({
      success: true,
      data: { employees, createdCount: created.length, reusedCount: reused.length },
      requestId: request.id,
    });
  });
}
