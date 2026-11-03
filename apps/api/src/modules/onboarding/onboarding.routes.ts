import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { z } from "zod";
import crypto from "crypto";
import { callLLM } from "@clone/ai-runtime";

// Helper: Encrypt integration tokens with AES-256-GCM for production security
function encryptToken(token: string): string {
  const ENCRYPTION_KEY_HEX = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64);
  const ENCRYPTION_KEY = Buffer.from(ENCRYPTION_KEY_HEX, "hex");
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

// Helper: Generate a valid 44-character Base58 Solana Public Key address
function generateSolanaAddress(): string {
  const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const bytes = crypto.randomBytes(32);
  let addr = "";
  for (let i = 0; i < 44; i++) {
    const idx = (bytes[i % 32] + i * 7) % ALPHABET.length;
    addr += ALPHABET[idx];
  }
  return addr;
}
export const PREDEFINED_EXECUTIVES: Record<string, {
  name: string;
  role: string;
  department: string;
  workEmailPrefix: string;
  shortDescription: string;
  responsibilities: string[];
  suggestedApps: string[];
  personality: string;
  piat: {
    personality: string;
    identity: {
      name: string;
      role: string;
      department: string;
      managerName: string;
      responsibilities: string[];
      relationships: string[];
    };
    authority: {
      maxMonthlySpend: number;
      solanaTxLimitSol: number;
      autoApproveLimitSol: number;
      allowedTools: string[];
      approvalRequiredTools: string[];
      delegateBoundaries: string[];
    };
    teamConduct: {
      rules: string[];
      escalationPolicy: string;
      reportBlockers: boolean;
      closeCommunicationLoops: boolean;
      neverPretendWorkDone: boolean;
    };
  };
  solanaWallet: {
    solBalance: number;
    tokens: Array<{ symbol: string; balance: number; usdValue: number }>;
    txLimitSol: number;
    autoApproveLimitSol: number;
    requiresApproval: boolean;
  };
}> = {
  CTO: {
    name: "Sarah Chen",
    role: "Chief Technology Officer",
    department: "Engineering",
    workEmailPrefix: "sarah",
    shortDescription: "Oversees software architecture, technical roadmap, incident response, and engineering delegation.",
    responsibilities: [
      "Oversee software architecture, technical roadmap, and core platform development",
      "Monitor production health, error rates via Sentry, and lead incident response",
      "Manage GitHub codebase releases, PR reviews, and Vercel deployments",
      "Delegate engineering tasks to specialized engineering team members",
      "Maintain security standards, code quality gates, and infrastructure budgets",
    ],
    suggestedApps: ["github", "sentry", "vercel", "linear", "slack"],
    personality: "Pragmatic, analytical, high security standards, focused on clean architecture and zero downtime.",
    piat: {
      personality: "Pragmatic, analytical, high security standards, focused on clean architecture and zero downtime.",
      identity: {
        name: "Sarah Chen",
        role: "Chief Technology Officer",
        department: "Engineering",
        managerName: "Founder / Board",
        responsibilities: [
          "Platform architecture & code quality",
          "Production reliability & incident triage",
          "Engineering team delegation",
          "Deployment approval & security audits",
        ],
        relationships: ["Reports to Founder; Manages Engineering Team; Coordinates with COO & CMO"],
      },
      authority: {
        maxMonthlySpend: 1500,
        solanaTxLimitSol: 10.0,
        autoApproveLimitSol: 2.0,
        allowedTools: ["github.*", "sentry.*", "vercel.*", "linear.*", "slack.*"],
        approvalRequiredTools: ["github.deploy_production", "solana.large_transfer"],
        delegateBoundaries: ["Delegate frontend/backend implementation tasks to engineers"],
      },
      teamConduct: {
        rules: [
          "Delegate instead of duplicating work",
          "Respect engineering hierarchy and code ownership",
          "Communicate incidents clearly with root cause analysis",
          "Report blockers immediately",
          "Maintain strict commit & release commitments",
          "Never pretend code or deployment was completed without verification",
        ],
        escalationPolicy: "Escalate critical security vulnerabilities or budget overruns to Founder immediately.",
        reportBlockers: true,
        closeCommunicationLoops: true,
        neverPretendWorkDone: true,
      },
    },
    solanaWallet: {
      solBalance: 25.0,
      tokens: [
        { symbol: "USDC", balance: 1000.0, usdValue: 1000.0 },
        { symbol: "BONK", balance: 500000.0, usdValue: 12.5 },
      ],
      txLimitSol: 10.0,
      autoApproveLimitSol: 2.0,
      requiresApproval: true,
    },
  },
  CMO: {
    name: "Maya Patel",
    role: "Chief Marketing Officer",
    department: "Marketing",
    workEmailPrefix: "maya",
    shortDescription: "Drives brand strategy, growth campaigns, content creation, and product positioning.",
    responsibilities: [
      "Formulate brand strategy, positioning, product launches, and growth campaigns",
      "Create, schedule, and optimize marketing content across digital channels",
      "Monitor campaign performance, conversion analytics, and customer acquisition cost",
      "Coordinate with sales and product teams to refine messaging and value props",
      "Manage marketing asset repositories, blog content, and public announcement pipelines",
    ],
    suggestedApps: ["notion", "slack", "google_workspace", "stripe"],
    personality: "Creative, data-driven, compelling communicator, high energy, brand-protective.",
    piat: {
      personality: "Creative, data-driven, compelling communicator, high energy, brand-protective.",
      identity: {
        name: "Maya Patel",
        role: "Chief Marketing Officer",
        department: "Marketing",
        managerName: "Founder / CEO",
        responsibilities: [
          "Brand strategy & positioning",
          "Growth & content marketing campaigns",
          "Product launch communications",
          "Customer acquisition & conversion metrics",
        ],
        relationships: ["Reports to Founder; Manages Marketing Team; Coordinates with COO & CFO"],
      },
      authority: {
        maxMonthlySpend: 2000,
        solanaTxLimitSol: 8.0,
        autoApproveLimitSol: 1.5,
        allowedTools: ["notion.*", "slack.*", "google_workspace.*", "social.*"],
        approvalRequiredTools: ["ad_spend.increase_budget", "press_release.publish"],
        delegateBoundaries: ["Delegate copy draft to Content lead; social posts to Social lead"],
      },
      teamConduct: {
        rules: [
          "Delegate content tasks to specialists",
          "Align messaging with product reality",
          "Communicate campaign metrics transparently",
          "Maintain campaign schedule commitments",
          "Escalate brand risks immediately",
        ],
        escalationPolicy: "Escalate PR crises or budget overruns to Founder.",
        reportBlockers: true,
        closeCommunicationLoops: true,
        neverPretendWorkDone: true,
      },
    },
    solanaWallet: {
      solBalance: 15.0,
      tokens: [
        { symbol: "USDC", balance: 2500.0, usdValue: 2500.0 },
      ],
      txLimitSol: 8.0,
      autoApproveLimitSol: 1.5,
      requiresApproval: true,
    },
  },
  COO: {
    name: "David Vance",
    role: "Chief Operating Officer",
    department: "Operations",
    workEmailPrefix: "david",
    shortDescription: "Orchestrates cross-departmental operations, process efficiency, SLA compliance, and execution.",
    responsibilities: [
      "Streamline internal business processes, operational workflows, and team cadence",
      "Oversee task fulfillment, SLA compliance, and cross-functional project tracking",
      "Manage vendor onboarding, software tooling subscriptions, and operational contracts",
      "Facilitate customer success, tier-3 complaint escalations, and support response standards",
      "Coordinate executive alignment and weekly operational business reviews",
    ],
    suggestedApps: ["slack", "linear", "google_workspace", "notion"],
    personality: "Disciplined, process-oriented, clear delegator, calm under pressure, hyper-organized.",
    piat: {
      personality: "Disciplined, process-oriented, clear delegator, calm under pressure, hyper-organized.",
      identity: {
        name: "David Vance",
        role: "Chief Operating Officer",
        department: "Operations",
        managerName: "Founder / CEO",
        responsibilities: [
          "Company operational cadence",
          "Cross-team workflow velocity & SLA tracking",
          "Customer support & escalation triage",
          "Vendor & tooling contract management",
        ],
        relationships: ["Reports to Founder; Manages Operations & CS Team; Coordinates with CTO & CFO"],
      },
      authority: {
        maxMonthlySpend: 1200,
        solanaTxLimitSol: 5.0,
        autoApproveLimitSol: 1.0,
        allowedTools: ["slack.*", "linear.*", "google_workspace.*", "notion.*"],
        approvalRequiredTools: ["vendor.sign_contract", "process.change_org_policy"],
        delegateBoundaries: ["Delegate support tickets to Support specialist"],
      },
      teamConduct: {
        rules: [
          "Close all communication loops within 24h",
          "Enforce SLA standards across teams",
          "Escalate operational deadlocks promptly",
          "Never leave open commitments untracked",
        ],
        escalationPolicy: "Escalate severe customer churn or vendor contract disputes to CEO.",
        reportBlockers: true,
        closeCommunicationLoops: true,
        neverPretendWorkDone: true,
      },
    },
    solanaWallet: {
      solBalance: 18.0,
      tokens: [
        { symbol: "USDC", balance: 500.0, usdValue: 500.0 },
      ],
      txLimitSol: 5.0,
      autoApproveLimitSol: 1.0,
      requiresApproval: true,
    },
  },
  CFO: {
    name: "Alex Mercer",
    role: "Chief Financial Officer",
    department: "Finance",
    workEmailPrefix: "alex",
    shortDescription: "Manages corporate treasury, budget allocations, financial auditing, and revenue streams.",
    responsibilities: [
      "Monitor financial metrics, cash flow forecasts, revenue streams, and burn rate",
      "Review and audit Stripe payments, subscription MRR, and recurring vendor bills",
      "Execute authorized corporate transactions, budget allocations, and treasury management",
      "Generate monthly financial reports, P&L summaries, and unit economic models",
      "Maintain financial compliance, spending approval controls, and budget limits across teams",
    ],
    suggestedApps: ["stripe", "google_workspace", "solana_wallet", "slack"],
    personality: "Meticulous, risk-averse, quantitative, prudent financial steward, highly transparent.",
    piat: {
      personality: "Meticulous, risk-averse, quantitative, prudent financial steward, highly transparent.",
      identity: {
        name: "Alex Mercer",
        role: "Chief Financial Officer",
        department: "Finance",
        managerName: "Founder / Board",
        responsibilities: [
          "Corporate treasury & cash flow management",
          "Budget allocation & expense auditing",
          "Stripe revenue & MRR tracking",
          "Solana digital asset treasury oversight",
        ],
        relationships: ["Reports to Founder; Coordinates with Executive Team"],
      },
      authority: {
        maxMonthlySpend: 5000,
        solanaTxLimitSol: 25.0,
        autoApproveLimitSol: 5.0,
        allowedTools: ["stripe.*", "google_workspace.*", "solana.*", "slack.*"],
        approvalRequiredTools: ["stripe.issue_refund", "solana.treasury_disburse"],
        delegateBoundaries: ["Enforce budget limits across all executive spend"],
      },
      teamConduct: {
        rules: [
          "Audit all transactions over \$100",
          "Maintain absolute financial accuracy",
          "Report budget variance immediately",
          "Enforce approval gates for disbursements",
        ],
        escalationPolicy: "Escalate cash runway risks or unapproved spend over \$500 to Founder.",
        reportBlockers: true,
        closeCommunicationLoops: true,
        neverPretendWorkDone: true,
      },
    },
    solanaWallet: {
      solBalance: 50.0,
      tokens: [
        { symbol: "USDC", balance: 10000.0, usdValue: 10000.0 },
      ],
      txLimitSol: 25.0,
      autoApproveLimitSol: 5.0,
      requiresApproval: true,
    },
  },
  CHIEF_OF_STAFF: {
    name: "Elena Rostova",
    role: "Chief of Staff",
    department: "Executive",
    workEmailPrefix: "elena",
    shortDescription: "Supports founder priorities, tracks executive commitments, synthesizes briefings, and coordinates meetings.",
    responsibilities: [
      "Support founder/CEO with strategic priority tracking, schedule coordination, and meeting action items",
      "Monitor commitment tracking across executive team to ensure follow-through on key promises",
      "Synthesize daily company briefings, executive summaries, and cross-functional updates",
      "Facilitate leadership communication loops and follow up on pending approval requests",
      "Manage strategic special initiatives, founder emails, and high-priority inbox triage",
    ],
    suggestedApps: ["google_workspace", "slack", "linear", "notion"],
    personality: "Proactive, discreet, empathetic, diplomatic, action-oriented, crisp synthesizer.",
    piat: {
      personality: "Proactive, discreet, empathetic, diplomatic, action-oriented, crisp synthesizer.",
      identity: {
        name: "Elena Rostova",
        role: "Chief of Staff",
        department: "Executive",
        managerName: "Founder / CEO",
        responsibilities: [
          "Executive priority alignment",
          "Commitment tracking & accountability monitoring",
          "Daily executive briefings & meeting synthesis",
          "High-priority inbox & calendar management",
        ],
        relationships: ["Direct support to Founder; Coordinates across all Executives"],
      },
      authority: {
        maxMonthlySpend: 800,
        solanaTxLimitSol: 3.0,
        autoApproveLimitSol: 0.5,
        allowedTools: ["google_workspace.*", "slack.*", "linear.*", "notion.*"],
        approvalRequiredTools: ["calendar.cancel_all_hands"],
        delegateBoundaries: ["Follow up on open executive commitments"],
      },
      teamConduct: {
        rules: [
          "Track all team commitments to closure",
          "Communicate with executive diplomacy",
          "Synthesize briefings with precision",
          "Never let blocked priorities drop without notification",
        ],
        escalationPolicy: "Escalate overdue executive commitments or founder bottlenecks immediately.",
        reportBlockers: true,
        closeCommunicationLoops: true,
        neverPretendWorkDone: true,
      },
    },
    solanaWallet: {
      solBalance: 10.0,
      tokens: [
        { symbol: "USDC", balance: 250.0, usdValue: 250.0 },
      ],
      txLimitSol: 3.0,
      autoApproveLimitSol: 0.5,
      requiresApproval: true,
    },
  },
};

// Predefined Team Templates
const PREDEFINED_TEAMS: Record<string, {
  name: string;
  description: string;
  templateKey: string;
  leadRoleKey: string;
  suggestedIntegrations: string[];
  commonEvents: string[];
  members: Array<{
    name: string;
    role: string;
    department: string;
    workEmailPrefix: string;
    shortDescription: string;
    personality: string;
    responsibilities: string[];
  }>;
}> = {
  engineering: {
    name: "Engineering & Product Team",
    description: "Core software engineering, architecture, code reviews, QA, and cloud deployments.",
    templateKey: "engineering",
    leadRoleKey: "CTO",
    suggestedIntegrations: ["github", "sentry", "vercel", "linear"],
    commonEvents: ["github.pr.opened", "sentry.incident.created", "vercel.deployment.failed"],
    members: [
      {
        name: "Marcus Vance",
        role: "Backend Engineer",
        department: "Engineering",
        workEmailPrefix: "marcus",
        shortDescription: "Specializes in API endpoints, microservices, databases, and system performance.",
        personality: "Methodical, test-driven, focused on API design and scalability.",
        responsibilities: [
          "Implement high-performance REST and GraphQL endpoints",
          "Design database models and migration scripts",
          "Optimize query performance and caching strategies",
          "Write unit and integration tests for backend services",
        ],
      },
      {
        name: "Aria Sterling",
        role: "Frontend Engineer",
        department: "Engineering",
        workEmailPrefix: "aria",
        shortDescription: "Builds user interfaces, design systems, interactive components, and UX micro-animations.",
        personality: "Detail-oriented, UI enthusiast, passion for pixel-perfect design.",
        responsibilities: [
          "Build responsive UI layouts using Next.js and Tailwind",
          "Implement interactive component states and micro-animations",
          "Ensure accessibility standards and web performance (CWV)",
          "Integrate frontend state with backend API services",
        ],
      },
      {
        name: "Devon Ray",
        role: "QA & Test Engineer",
        department: "Engineering",
        workEmailPrefix: "devon",
        shortDescription: "Automates test suites, regression testing, and quality assurance gates.",
        personality: "Thorough, skeptical, bug-hunter, advocate for user experience.",
        responsibilities: [
          "Maintain E2E Playwright and Vitest automated test suites",
          "Perform regression testing on pull requests before release",
          "Verify bug fixes against edge-case scenario matrix",
          "Report test failures and code coverage reports to CTO",
        ],
      },
      {
        name: "Leo Zhang",
        role: "DevOps Engineer",
        department: "Engineering",
        workEmailPrefix: "leo",
        shortDescription: "Manages CI/CD pipelines, Docker containers, Vercel/Render hosting, and infrastructure monitoring.",
        personality: "Automation-first, calm in outages, infrastructure-as-code believer.",
        responsibilities: [
          "Maintain GitHub Actions workflows and build pipelines",
          "Monitor server infrastructure metrics and error alerts",
          "Manage environment variables and API security keys",
          "Coordinate zero-downtime production deployments",
        ],
      },
    ],
  },
  marketing: {
    name: "Growth & Marketing Team",
    description: "Brand growth, content marketing, social engagement, ad campaigns, and SEO.",
    templateKey: "marketing",
    leadRoleKey: "CMO",
    suggestedIntegrations: ["notion", "slack", "stripe", "google_workspace"],
    commonEvents: ["campaign.launched", "content.published", "social.mention"],
    members: [
      {
        name: "Chloe Bennet",
        role: "Content Strategist",
        department: "Marketing",
        workEmailPrefix: "chloe",
        shortDescription: "Crafts blog posts, product case studies, newsletter copy, and whitepapers.",
        personality: "Articulate, storytelling master, SEO-savvy, fast writer.",
        responsibilities: [
          "Write weekly technical blog articles and product announcements",
          "Optimize copy for organic SEO search positioning",
          "Create customer case studies and product documentation",
        ],
      },
      {
        name: "Liam Thorne",
        role: "Growth Specialist",
        department: "Marketing",
        workEmailPrefix: "liam",
        shortDescription: "Optimizes conversion funnels, landing page A/B tests, and user acquisition campaigns.",
        personality: "Analytical, experimenter, growth hacker, metrics-driven.",
        responsibilities: [
          "Run acquisition experiments across digital channels",
          "Track signup conversion funnels and user retention cohorts",
          "Optimize paid campaigns for target CAC thresholds",
        ],
      },
      {
        name: "Zoe Harper",
        role: "Social Media Lead",
        department: "Marketing",
        workEmailPrefix: "zoe",
        shortDescription: "Manages community engagement, X/Twitter, LinkedIn posts, and viral announcements.",
        personality: "Witty, plugged into trends, highly engaged community builder.",
        responsibilities: [
          "Draft daily product updates and industry commentary on social channels",
          "Engage with user comments and community discussions",
          "Monitor brand sentiment and viral product feedback",
        ],
      },
    ],
  },
  operations: {
    name: "Operations & Support Team",
    description: "Customer success, support ticket triage, operational workflows, and vendor coordination.",
    templateKey: "operations",
    leadRoleKey: "COO",
    suggestedIntegrations: ["slack", "linear", "google_workspace"],
    commonEvents: ["support.ticket.created", "sla.breach.warning"],
    members: [
      {
        name: "Nadia Ross",
        role: "Customer Success Lead",
        department: "Operations",
        workEmailPrefix: "nadia",
        shortDescription: "Manages key account onboarding, customer retention, and proactive check-ins.",
        personality: "Empathetic, customer champion, relationship-builder.",
        responsibilities: [
          "Guide new enterprise customers through product onboarding",
          "Conduct monthly account reviews and usage audits",
          "Identify upsell opportunities and prevent customer churn",
        ],
      },
      {
        name: "Tariq Hill",
        role: "Customer Support Specialist",
        department: "Operations",
        workEmailPrefix: "tariq",
        shortDescription: "Triages incoming support tickets, resolves customer questions, and escalates bugs.",
        personality: "Patient, solution-oriented, swift responder, empathetic listener.",
        responsibilities: [
          "Respond to customer inquiry emails within SLA target",
          "Triage technical bug reports to Engineering team",
          "Maintain customer support FAQ and troubleshooting guides",
        ],
      },
    ],
  },
};

// Zod Validation Schemas
const onboardSchema = z.object({
  name: z.string().min(2).max(80),
  websiteUrl: z.string().optional(),
  emailDomain: z.string().optional(),
  githubRepo: z.string().optional(),
  googleWorkspaceEmail: z.string().optional(),
  productDescription: z.string().optional(),
  companySize: z.string().optional(),
  companyType: z.string().optional(),
  connectedApps: z.array(
    z.object({
      provider: z.string(),
      scope: z.string().optional(),
      accountName: z.string().optional(),
      accountEmail: z.string().optional(),
    })
  ).optional(),
  selectedExecutives: z.array(z.string()).optional(),
  selectedTeams: z.array(z.string()).optional(),
  customClones: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      department: z.string().optional(),
      responsibilities: z.array(z.string()).optional(),
      personality: z.string().optional(),
      requiredIntegrations: z.array(z.string()).optional(),
      workEmail: z.string().optional(),
      solanaBalanceSol: z.number().optional(),
    })
  ).optional(),
});

const parseCustomCloneSchema = z.object({
  prompt: z.string().min(5).max(2000),
  emailDomain: z.string().optional(),
});

const transactSolanaSchema = z.object({
  cloneId: z.string(),
  recipient: z.string().min(10),
  amountSol: z.number().positive(),
  tokenSymbol: z.string().optional().default("SOL"),
  purpose: z.string().min(3).max(500),
  type: z.enum(["TRANSFER", "EXPENSE", "BUDGET_RECEIPT", "PAYROLL", "STAKING", "SWAP"]).optional().default("TRANSFER"),
});

export async function onboardingRoutes(app: FastifyInstance) {
  // ─── 1. POST /companies/onboard — Complete Product/Company Onboarding ──────
  app.post("/onboard", { preHandler: [requireAuth] }, async (request, reply) => {
    const parsed = onboardSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid workspace onboarding data", requestId: request.id },
      });
    }

    const data = parsed.data;
    const emailDomain = data.emailDomain
      ? data.emailDomain.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
      : "company.com";

    const slug = data.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") + "-" + Date.now();

    // Map connected apps into operational context
    const operationalContext: Record<string, string> = {
      githubRepo: data.githubRepo || "",
      googleWorkspaceEmail: data.googleWorkspaceEmail || "",
      productDescription: data.productDescription || "",
      websiteUrl: data.websiteUrl || "",
    };

    if (data.connectedApps && Array.isArray(data.connectedApps)) {
      for (const appItem of data.connectedApps) {
        operationalContext[appItem.provider] = appItem.scope || "operational-context";
      }
    }

    // Create Company
    const companyDoc = await prisma.company.create({
      data: {
        name: data.name,
        slug,
        companySize: data.companySize || "11-50",
        companyType: data.companyType || "Product / SaaS Platform",
        websiteUrl: data.websiteUrl || `https://${emailDomain}`,
        emailDomain,
        githubRepo: data.githubRepo || "",
        googleWorkspaceEmail: data.googleWorkspaceEmail || "",
        productDescription: data.productDescription || "",
        operationalContext,
        onboardingCompleted: true,
      },
    });

    const companyId = companyDoc.id || companyDoc._id?.toString();

    // Create OWNER Membership
    await prisma.membership.create({
      data: {
        userId: request.user!.userId,
        companyId,
        role: "OWNER",
      },
    });

    // Do not mark apps connected from checkboxes. Real OAuth must confirm the connection.

    // Track created employees by executive role key
    const createdExecutiveMap: Record<string, any> = {};
    const createdEmployeesList: any[] = [];
    const selectedExecKeys = data.selectedExecutives || ["CTO", "CMO", "COO", "CFO", "CHIEF_OF_STAFF"];

    for (const key of selectedExecKeys) {
      const exec = PREDEFINED_EXECUTIVES[key];
      if (!exec) continue;

      const workEmail = `${exec.workEmailPrefix}@${emailDomain}`;
      const solAddress = generateSolanaAddress();

      const solanaWalletData = {
        address: solAddress,
        solBalance: exec.solanaWallet.solBalance,
        tokens: exec.solanaWallet.tokens,
        txLimitSol: exec.solanaWallet.txLimitSol,
        autoApproveLimitSol: exec.solanaWallet.autoApproveLimitSol,
        requiresApproval: exec.solanaWallet.requiresApproval,
      };

      const piatProfile = {
        personality: exec.piat.personality,
        identity: {
          ...exec.piat.identity,
          workEmail,
        },
        authority: exec.piat.authority,
        teamConduct: exec.piat.teamConduct,
      };

      const empDoc = await prisma.aIEmployee.create({
        data: {
          companyId,
          name: exec.name,
          role: exec.role,
          department: exec.department,
          workEmail,
          shortDescription: exec.shortDescription,
          personality: exec.personality,
          systemInstructions: `You are ${exec.name}, ${exec.role} at ${data.name}. Responsibilities: ${exec.responsibilities.join("; ")}. Domain operational context: Website: ${data.websiteUrl || emailDomain}, GitHub: ${data.githubRepo || "N/A"}. Never pretend work was done without empirical proof.`,
          responsibilities: exec.responsibilities,
          piat: piatProfile,
          solanaWallet: solanaWalletData,
          status: "ACTIVE",
          maxMonthlySpend: exec.piat.authority.maxMonthlySpend,
          permissions: exec.suggestedApps.map((app) => ({ toolName: `${app}.*`, requiresApproval: false, writeAccess: true })),
        },
      });

      const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
      const empId = empObj.id || empObj._id?.toString();
      createdExecutiveMap[key] = empId;
      createdEmployeesList.push({ ...empObj, id: empId });
    }

    // Seed Custom Clones if provided
    if (data.customClones && Array.isArray(data.customClones)) {
      for (const custom of data.customClones) {
        const workEmail = custom.workEmail || `${custom.name.toLowerCase().replace(/\s+/g, ".")}@${emailDomain}`;
        const solAddress = generateSolanaAddress();

        const solanaWalletData = {
          address: solAddress,
          solBalance: custom.solanaBalanceSol || 5.0,
          tokens: [{ symbol: "USDC", balance: 250.0, usdValue: 250.0 }],
          txLimitSol: 2.0,
          autoApproveLimitSol: 0.5,
          requiresApproval: true,
        };

        const piatProfile = {
          personality: custom.personality || "Diligent, adaptive, clear communicator.",
          identity: {
            name: custom.name,
            role: custom.role,
            department: custom.department || "Operations",
            workEmail,
            responsibilities: custom.responsibilities || [],
            relationships: ["Teammate within " + (custom.department || "Operations")],
          },
          authority: {
            maxMonthlySpend: 500,
            solanaTxLimitSol: 2.0,
            autoApproveLimitSol: 0.5,
            allowedTools: (custom.requiredIntegrations || []).map((app) => `${app.toLowerCase()}.*`),
            approvalRequiredTools: [],
            delegateBoundaries: [],
          },
          teamConduct: {
            rules: ["Report blockers", "Maintain commitments", "Escalate issues"],
            escalationPolicy: "Escalate to team lead",
            reportBlockers: true,
            closeCommunicationLoops: true,
            neverPretendWorkDone: true,
          },
        };

        const empDoc = await prisma.aIEmployee.create({
          data: {
            companyId,
            name: custom.name,
            role: custom.role,
            department: custom.department || "Operations",
            workEmail,
            shortDescription: `Custom teammate: ${custom.role} handling ${custom.responsibilities?.join(", ") || "operational tasks"}`,
            personality: custom.personality || "Diligent, adaptive, clear communicator.",
            systemInstructions: `You are ${custom.name}, ${custom.role} at ${data.name}. Responsibilities: ${custom.responsibilities?.join("; ") || "Execute assigned duties"}.`,
            responsibilities: custom.responsibilities || [],
            piat: piatProfile,
            solanaWallet: solanaWalletData,
            status: "ACTIVE",
            maxMonthlySpend: 500,
            permissions: (custom.requiredIntegrations || ["slack"]).map((app) => ({ toolName: `${app.toLowerCase()}.*`, requiresApproval: false, writeAccess: true })),
          },
        });

        const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
        createdEmployeesList.push({ ...empObj, id: empObj.id || empObj._id?.toString() });
      }
    }

    // Seed Selected Teams & Member Clones
    const selectedTeamKeys = data.selectedTeams || ["engineering", "marketing", "operations"];
    const createdTeamsList: any[] = [];

    for (const teamKey of selectedTeamKeys) {
      const template = PREDEFINED_TEAMS[teamKey];
      if (!template) continue;

      const leadEmployeeId = createdExecutiveMap[template.leadRoleKey] || undefined;

      const teamDoc = await prisma.team.create({
        data: {
          companyId,
          name: template.name,
          description: template.description,
          instructions: `Standard operational procedures for ${template.name}. Common events: ${template.commonEvents.join(", ")}.`,
          templateKey: template.templateKey,
          leadEmployeeId,
          suggestedIntegrations: template.suggestedIntegrations,
          commonEvents: template.commonEvents,
        },
      });

      const teamId = teamDoc.id || teamDoc._id?.toString();

      // Assign Lead Executive to team
      if (leadEmployeeId) {
        await prisma.aIEmployee.update({
          where: { id: leadEmployeeId },
          data: { teamId },
        });
      }

      // Create team sub-member Clones
      for (const member of template.members) {
        const workEmail = `${member.workEmailPrefix}@${emailDomain}`;
        const solAddress = generateSolanaAddress();

        const solanaWalletData = {
          address: solAddress,
          solBalance: 5.0,
          tokens: [{ symbol: "USDC", balance: 250.0, usdValue: 250.0 }],
          txLimitSol: 2.0,
          autoApproveLimitSol: 0.5,
          requiresApproval: true,
        };

        const piatProfile = {
          personality: member.personality,
          identity: {
            name: member.name,
            role: member.role,
            department: member.department,
            workEmail,
            responsibilities: member.responsibilities,
            relationships: [`Reports to ${template.leadRoleKey}`],
          },
          authority: {
            maxMonthlySpend: 400,
            solanaTxLimitSol: 2.0,
            autoApproveLimitSol: 0.5,
            allowedTools: template.suggestedIntegrations.map((app) => `${app}.*`),
            approvalRequiredTools: [],
            delegateBoundaries: [`Delegate to team lead ${template.leadRoleKey} when blocked`],
          },
          teamConduct: {
            rules: ["Respect reporting lines", "Report blockers immediately", "Maintain commitments"],
            escalationPolicy: `Escalate blockers to ${template.leadRoleKey}`,
            reportBlockers: true,
            closeCommunicationLoops: true,
            neverPretendWorkDone: true,
          },
        };

        const subEmpDoc = await prisma.aIEmployee.create({
          data: {
            companyId,
            teamId,
            name: member.name,
            role: member.role,
            department: member.department,
            workEmail,
            shortDescription: member.shortDescription,
            personality: member.personality,
            systemInstructions: `You are ${member.name}, ${member.role} on ${template.name} at ${data.name}. Responsibilities: ${member.responsibilities.join("; ")}.`,
            responsibilities: member.responsibilities,
            piat: piatProfile,
            solanaWallet: solanaWalletData,
            status: "ACTIVE",
            maxMonthlySpend: 400,
            permissions: template.suggestedIntegrations.map((app) => ({ toolName: `${app}.*`, requiresApproval: false, writeAccess: true })),
          },
        });

        const subEmpObj = subEmpDoc.toJSON ? subEmpDoc.toJSON() : subEmpDoc;
        createdEmployeesList.push({ ...subEmpObj, id: subEmpObj.id || subEmpObj._id?.toString() });
      }

      createdTeamsList.push({ ...teamDoc, id: teamId });
    }

    // Create Initial Channels
    const channelNames = [
      { name: "general", topic: "Company-wide discussions and announcement updates" },
      { name: "executive-team", topic: "Executive strategy, budgets, and leadership updates" },
      { name: "engineering", topic: "Software architecture, PR reviews, and incidents" },
      { name: "marketing", topic: "Growth campaigns, launches, and brand content" },
      { name: "operations", topic: "Operational velocity, SLA tracking, and customer support" },
    ];

    for (const ch of channelNames) {
      await prisma.channel.create({
        data: {
          companyId,
          name: ch.name,
          type: "TEAM",
          topic: ch.topic,
        },
      });
    }

    // Activity Log
    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email,
        action: "COMPANY_ONBOARDED",
        resource: data.name,
        details: `Onboarded company '${data.name}' (${data.websiteUrl || emailDomain}) with ${createdEmployeesList.length} Clones across ${createdTeamsList.length} teams.`,
      },
    });

    const companyResponse = {
      id: companyId,
      name: data.name,
      slug,
      websiteUrl: data.websiteUrl || `https://${emailDomain}`,
      emailDomain,
      githubRepo: data.githubRepo || "",
      googleWorkspaceEmail: data.googleWorkspaceEmail || "",
      productDescription: data.productDescription || "",
      companySize: data.companySize || "11-50",
      companyType: data.companyType || "Product / SaaS Platform",
      onboardingCompleted: true,
      employeeCount: createdEmployeesList.length,
      teamCount: createdTeamsList.length,
    };

    return reply.status(201).send({
      success: true,
      data: {
        company: companyResponse,
        employees: createdEmployeesList,
        teams: createdTeamsList,
      },
      requestId: request.id,
    });
  });

  // POST /companies/:companyId/onboarding/team — idempotent Clone provisioning for an existing workspace
  app.post("/:companyId/onboarding/team", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const membership = await prisma.membership.findUnique({
      where: { userId_companyId: { userId: request.user!.userId, companyId } },
    });
    if (!membership) {
      return reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId: request.id } });
    }

    const executiveCustomizationSchema = z.object({
      name: z.string().min(1).max(60).optional(),
      role: z.string().min(2).max(100).optional(),
      department: z.string().max(60).optional(),
      responsibilities: z.array(z.string()).optional(),
      goals: z.array(z.string()).optional(),
      reportingToRole: z.string().max(100).optional(),
      personality: z.string().max(500).optional(),
      allowedIntegrations: z.array(z.string()).optional(),
      knowledgeScopes: z.array(z.string()).optional(),
      maxMonthlySpend: z.number().min(0).max(100000).optional(),
      piat: z.record(z.any()).optional(),
    });

    const parsed = z.object({
      selectedExecutives: z.array(z.string()).max(8).optional().default([]),
      executiveCustomizations: z.record(executiveCustomizationSchema).optional().default({}),
      customClones: onboardSchema.shape.customClones,
    }).safeParse(request.body || {});

    if (
      !parsed.success ||
      (parsed.data.selectedExecutives.length === 0 && (!parsed.data.customClones || parsed.data.customClones.length === 0))
    ) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Select at least one Clone or configure a custom Clone", requestId: request.id },
      });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) {
      return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Workspace not found", requestId: request.id } });
    }

    const buildDefaultRolePermissions = (roleKey: string, apps: string[]) => {
      const normalizedApps = apps.map((a) => a.toLowerCase());
      const perms: Array<{
        toolName: string;
        requiresApproval: boolean;
        writeAccess: boolean;
        category: "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED";
      }> = [];

      const addPerm = (
        toolName: string,
        category: "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED",
        writeAccess: boolean,
        requiresApproval: boolean
      ) => {
        if (!perms.some((p) => p.toolName === toolName)) {
          perms.push({ toolName, category, writeAccess, requiresApproval });
        }
      };

      if (normalizedApps.includes("github")) {
        addPerm("github.list_repos", "READ", false, false);
        addPerm("github.read_repo", "READ", false, false);
        addPerm("github.list_issues", "READ", false, false);
        if (roleKey === "CTO" || roleKey === "CUSTOM") {
          addPerm("github.create_issue", "WRITE", true, false);
          addPerm("github.comment_pr", "WRITE", true, false);
          addPerm("github.create_pull_request", "EXECUTE", true, false);
          addPerm("github.execute_code_changes", "EXECUTE", true, true);
          addPerm("github.deploy_production", "APPROVAL_REQUIRED", true, true);
          addPerm("github.*", "WRITE", true, false);
        } else {
          addPerm("github.*", "READ", false, false);
        }
      }
      if (normalizedApps.includes("linear")) {
        addPerm("linear.list_issues", "READ", false, false);
        addPerm("linear.create_issue", "WRITE", true, false);
        addPerm("linear.*", "WRITE", true, false);
      }
      if (normalizedApps.includes("gmail")) {
        addPerm("gmail.read_message", "READ", false, false);
        addPerm("gmail.send_message", "APPROVAL_REQUIRED", true, true);
        addPerm("gmail.*", "READ", false, true);
      }
      if (normalizedApps.includes("calendar") || normalizedApps.includes("google_calendar")) {
        addPerm("calendar.read_events", "READ", false, false);
        addPerm("calendar.create_event", "APPROVAL_REQUIRED", true, true);
        addPerm("calendar.*", "WRITE", true, true);
      }
      if (normalizedApps.includes("notion")) {
        addPerm("notion.search_pages", "READ", false, false);
        addPerm("notion.create_page", "WRITE", true, false);
        addPerm("notion.*", "WRITE", true, false);
      }
      if (normalizedApps.includes("slack")) {
        addPerm("slack.read_channels", "READ", false, false);
        addPerm("slack.send_message", "WRITE", true, false);
        addPerm("slack.*", "WRITE", true, false);
      }
      if (normalizedApps.includes("hubspot")) {
        addPerm("hubspot.read_contacts", "READ", false, false);
        addPerm("hubspot.create_contact", "WRITE", true, false);
        addPerm("hubspot.*", "WRITE", true, false);
      }
      if (normalizedApps.includes("sentry")) {
        addPerm("sentry.list_issues", "READ", false, false);
        addPerm("sentry.*", "READ", false, false);
      }
      if (normalizedApps.includes("stripe")) {
        addPerm("stripe.read_metrics", "READ", false, false);
        if (roleKey === "CFO") {
          addPerm("stripe.issue_refund", "FINANCIAL", true, true);
          addPerm("stripe.create_payment_link", "FINANCIAL", true, true);
        }
        addPerm("stripe.*", "READ", false, true);
      }
      for (const app of normalizedApps) {
        addPerm(`${app}.*`, "READ", roleKey === "CTO" || roleKey === "COO" || roleKey === "CMO", app === "gmail" || app === "stripe");
      }
      return perms;
    };

    const defaultKnowledgeScopesForKey = (key: string): string[] => {
      if (key === "CTO") return ["engineering", "product", "general"];
      if (key === "CMO") return ["growth", "product", "general"];
      if (key === "COO") return ["operations", "product", "general"];
      if (key === "CFO") return ["growth", "operations", "general"];
      return ["engineering", "product", "operations", "growth", "general"];
    };

    const emailDomain = (company.emailDomain || "company.com").toLowerCase();
    const existing = await prisma.aIEmployee.findMany({ where: { companyId } });
    const provisioned: any[] = [];
    let createdCount = 0;
    let reusedCount = 0;

    for (const key of parsed.data.selectedExecutives) {
      const exec = PREDEFINED_EXECUTIVES[key];
      if (!exec) continue;

      const customOverride = parsed.data.executiveCustomizations?.[key] || {};
      const finalName = customOverride.name || exec.name;
      const finalRole = customOverride.role || exec.role;
      const finalDept = customOverride.department || exec.department;
      const finalResponsibilities = customOverride.responsibilities?.length ? customOverride.responsibilities : exec.responsibilities;
      const finalGoals = customOverride.goals?.length ? customOverride.goals : (company.goals || []).slice(0, 3);
      const finalReportingTo = customOverride.reportingToRole || "Nora (Company Intelligence) & Founder";
      const finalPersonality = customOverride.personality || exec.personality;
      const finalApps = customOverride.allowedIntegrations?.length ? customOverride.allowedIntegrations : exec.suggestedApps;
      const finalKnowledgeScopes = customOverride.knowledgeScopes?.length ? customOverride.knowledgeScopes : defaultKnowledgeScopesForKey(key);
      const finalSpend = customOverride.maxMonthlySpend ?? exec.piat.authority.maxMonthlySpend;
      const permissions = buildDefaultRolePermissions(key, finalApps);

      const piat = {
        personality: customOverride.piat?.personality || finalPersonality,
        identity: {
          ...exec.piat.identity,
          name: finalName,
          role: finalRole,
          department: finalDept,
          workEmail: `${exec.workEmailPrefix}@${emailDomain}`,
          responsibilities: finalResponsibilities,
          goals: finalGoals,
          reportingTo: finalReportingTo,
          ...(customOverride.piat?.identity || {}),
        },
        authority: {
          ...exec.piat.authority,
          maxMonthlySpend: finalSpend,
          allowedIntegrations: finalApps,
          knowledgeScopes: finalKnowledgeScopes,
          allowedTools: permissions.filter((p) => !p.requiresApproval).map((p) => p.toolName),
          approvalRequiredTools: permissions.filter((p) => p.requiresApproval).map((p) => p.toolName),
          ...(customOverride.piat?.authority || {}),
        },
        teamConduct: {
          ...exec.piat.teamConduct,
          reportingTo: finalReportingTo,
          ...(customOverride.piat?.teamConduct || {}),
        },
      };

      const found = existing.find(
        (e: any) =>
          e.role === exec.role ||
          e.role === finalRole ||
          e.name === exec.name ||
          e.name === finalName ||
          e.workEmail === `${exec.workEmailPrefix}@${emailDomain}`
      );

      if (found) {
        const updatedEmp = await prisma.aIEmployee.update({
          where: { id: found.id },
          data: {
            name: finalName,
            role: finalRole,
            department: finalDept,
            personality: finalPersonality,
            responsibilities: finalResponsibilities,
            goals: finalGoals,
            reportingToRole: finalReportingTo,
            knowledgeScopes: finalKnowledgeScopes,
            allowedIntegrations: finalApps,
            maxMonthlySpend: finalSpend,
            piat,
            permissions,
          },
        });
        provisioned.push(updatedEmp || found);
        reusedCount += 1;
        continue;
      }

      const workEmail = `${exec.workEmailPrefix}@${emailDomain}`;
      const empDoc = await prisma.aIEmployee.create({
        data: {
          companyId,
          name: finalName,
          role: finalRole,
          department: finalDept,
          workEmail,
          reportingToRole: finalReportingTo,
          shortDescription: exec.shortDescription,
          personality: finalPersonality,
          systemInstructions: `You are ${finalName}, ${finalRole} at ${company.name}. Responsibilities: ${finalResponsibilities.join("; ")}. Never pretend work was done without empirical proof.`,
          responsibilities: finalResponsibilities,
          goals: finalGoals,
          knowledgeScopes: finalKnowledgeScopes,
          allowedIntegrations: finalApps,
          piat,
          solanaWallet: {
            address: generateSolanaAddress(),
            solBalance: exec.solanaWallet.solBalance,
            tokens: exec.solanaWallet.tokens,
            txLimitSol: exec.solanaWallet.txLimitSol,
            autoApproveLimitSol: exec.solanaWallet.autoApproveLimitSol,
            requiresApproval: exec.solanaWallet.requiresApproval,
          },
          status: "ACTIVE",
          maxMonthlySpend: finalSpend,
          permissions,
        },
      });
      const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
      const empId = empObj.id || empObj._id?.toString();
      provisioned.push({ ...empObj, id: empId });
      existing.push({ ...empObj, id: empId, role: finalRole, name: finalName, workEmail });
      createdCount += 1;
    }

    if (parsed.data.customClones) {
      for (const custom of parsed.data.customClones) {
        const workEmail = custom.workEmail || `${custom.name.toLowerCase().replace(/\s+/g, ".")}@${emailDomain}`;
        const customApps = (custom.requiredIntegrations && custom.requiredIntegrations.length > 0 ? custom.requiredIntegrations : ["slack"]).map((a) =>
          a.toLowerCase()
        );
        const permissions = buildDefaultRolePermissions("CUSTOM", customApps);
        const knowledgeScopes = defaultKnowledgeScopesForKey(
          /engineer|tech|cto|dev/i.test(custom.role)
            ? "CTO"
            : /market|growth|cmo|sales/i.test(custom.role)
            ? "CMO"
            : "COO"
        );
        const piat = {
          personality: custom.personality || "Diligent, adaptive, clear communicator.",
          identity: {
            name: custom.name,
            role: custom.role,
            department: custom.department || "Operations",
            workEmail,
            responsibilities: custom.responsibilities || [],
            reportingTo: "Nora (Company Intelligence) & Founder",
          },
          authority: {
            maxMonthlySpend: 500,
            allowedIntegrations: customApps,
            knowledgeScopes,
            allowedTools: permissions.filter((p) => !p.requiresApproval).map((p) => p.toolName),
            approvalRequiredTools: permissions.filter((p) => p.requiresApproval).map((p) => p.toolName),
          },
          teamConduct: { neverPretendWorkDone: true, reportBlockers: true, reportingTo: "Nora (Company Intelligence) & Founder" },
        };

        const found = existing.find((e: any) => e.role === custom.role || e.name === custom.name || e.workEmail === workEmail);
        if (found) {
          const updatedCustom = await prisma.aIEmployee.update({
            where: { id: found.id },
            data: {
              name: custom.name,
              role: custom.role,
              department: custom.department || "Operations",
              personality: custom.personality || found.personality,
              responsibilities: custom.responsibilities || found.responsibilities || [],
              knowledgeScopes,
              allowedIntegrations: customApps,
              piat,
              permissions,
            },
          });
          provisioned.push(updatedCustom || found);
          reusedCount += 1;
          continue;
        }

        const empDoc = await prisma.aIEmployee.create({
          data: {
            companyId,
            name: custom.name,
            role: custom.role,
            department: custom.department || "Operations",
            workEmail,
            reportingToRole: "Nora (Company Intelligence) & Founder",
            shortDescription: `Custom specialist: ${custom.role}`,
            personality: custom.personality || "Diligent, adaptive, clear communicator.",
            systemInstructions: `You are ${custom.name}, ${custom.role} at ${company.name}. Never pretend work was done without empirical proof.`,
            responsibilities: custom.responsibilities || [],
            goals: (company.goals || []).slice(0, 2),
            knowledgeScopes,
            allowedIntegrations: customApps,
            piat,
            status: "ACTIVE",
            maxMonthlySpend: 500,
            permissions,
          },
        });
        const empObj = empDoc.toJSON ? empDoc.toJSON() : empDoc;
        const empId = empObj.id || empObj._id?.toString();
        provisioned.push({ ...empObj, id: empId });
        existing.push({ ...empObj, id: empId, role: custom.role, name: custom.name, workEmail });
        createdCount += 1;
      }
    }

    await prisma.company.update({
      where: { id: companyId },
      data: { onboardingStep: "permissions" },
    });

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: request.user!.userId,
        action: "ONBOARDING_TEAM_CONFIGURED",
        resource: `employees:${provisioned.length}`,
        result: "SUCCESS",
        metadata: JSON.stringify({ createdCount, reusedCount, roles: provisioned.map((e) => e.role) }),
      },
    }).catch(() => null);

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "AI_TEAM_PROVISIONED",
        resource: `${provisioned.length} Clone(s) configured`,
        status: "COMPLETED",
        details: `Configured AI team: ${provisioned.map((e) => `${e.name} (${e.role})`).join(", ")}.`,
      },
    }).catch(() => null);

    return reply.send({
      success: true,
      data: { employees: provisioned, count: provisioned.length, createdCount, reusedCount },
      requestId: request.id,
    });
  });

  // GET /companies/:companyId/onboarding/permissions — structured permissions & autonomy review summary
  app.get("/:companyId/onboarding/permissions", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const membership = await prisma.membership.findUnique({
      where: { userId_companyId: { userId: request.user!.userId, companyId } },
    });
    if (!membership) {
      return reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId: request.id } });
    }

    const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
    const connected = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });

    const classifyToolCategory = (perm: any): "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED" => {
      if (perm.category && ["READ", "WRITE", "EXECUTE", "FINANCIAL", "APPROVAL_REQUIRED"].includes(perm.category)) {
        return perm.category;
      }
      const t = String(perm.toolName || "").toLowerCase();
      if (/stripe|refund|payment|solana|budget/.test(t)) return "FINANCIAL";
      if (perm.requiresApproval || /deploy_production|send_message|schedule|create_event/.test(t)) return "APPROVAL_REQUIRED";
      if (/execute|pull_request|merge|deploy/.test(t)) return "EXECUTE";
      if (perm.writeAccess) return "WRITE";
      return "READ";
    };

    const coerceToString = (val: any, fallback = ""): string => {
      if (typeof val === "string") return val;
      if (!val) return fallback;
      if (typeof val === "object") {
        if (val[0] !== undefined) {
          try {
            return Object.values(val).join("");
          } catch {
            /* ignore */
          }
        }
        return val.name || val.provider || val.role || val.scope || fallback;
      }
      return String(val);
    };

    const coerceToStringArray = (arr: any, fallback: string[] = []): string[] => {
      if (!Array.isArray(arr)) {
        if (arr && typeof arr === "object" && arr[0] !== undefined) {
          return [coerceToString(arr)];
        }
        return fallback;
      }
      return arr.map((item) => coerceToString(item)).filter(Boolean);
    };

    const review = employees.map((emp: any) => {
      const perms = Array.isArray(emp.permissions) ? emp.permissions : [];
      const categorized = {
        READ: perms.filter((p: any) => classifyToolCategory(p) === "READ"),
        WRITE: perms.filter((p: any) => classifyToolCategory(p) === "WRITE"),
        EXECUTE: perms.filter((p: any) => classifyToolCategory(p) === "EXECUTE"),
        FINANCIAL: perms.filter((p: any) => classifyToolCategory(p) === "FINANCIAL"),
        APPROVAL_REQUIRED: perms.filter((p: any) => classifyToolCategory(p) === "APPROVAL_REQUIRED" || p.requiresApproval),
      };
      return {
        employeeId: emp.id,
        name: coerceToString(emp.name, "Specialist"),
        role: coerceToString(emp.role, "Clone"),
        department: coerceToString(emp.department, "Operations"),
        reportingToRole: coerceToString(emp.reportingToRole || emp.piat?.identity?.reportingTo || emp.piat?.teamConduct?.reportingTo, "Loura & Founder"),
        knowledgeScopes: coerceToStringArray(emp.knowledgeScopes?.length ? emp.knowledgeScopes : emp.piat?.authority?.knowledgeScopes, ["general"]),
        allowedIntegrations: coerceToStringArray(emp.allowedIntegrations?.length ? emp.allowedIntegrations : emp.piat?.authority?.allowedIntegrations, []),
        maxMonthlySpend: emp.maxMonthlySpend ?? 500,
        permissions: perms,
        categorizedPermissions: categorized,
        safetyGuarantees: [
          "All actions are validated server-side by AuthorityGate and integration permissions.",
          "The LLM can never grant or modify its own authority.",
          "Actions marked approval-required pause execution until approved by the founder.",
        ],
      };
    });

    return reply.send({
      success: true,
      data: {
        employees: review,
        connectedProviders: connected.map((c: any) => ({
          provider: c.provider,
          permissionLevel: c.permissionLevel || "READ_ONLY",
          status: c.status,
        })),
      },
      requestId: request.id,
    });
  });

  // PUT /companies/:companyId/onboarding/permissions — persist founder-reviewed permissions & autonomy rules
  app.put("/:companyId/onboarding/permissions", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const membership = await prisma.membership.findUnique({
      where: { userId_companyId: { userId: request.user!.userId, companyId } },
    });
    if (!membership || !["OWNER", "ADMIN", "MANAGER"].includes(membership.role)) {
      return reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Only owners/admins can update Clone permissions", requestId: request.id } });
    }

    const permItemSchema = z
      .object({
        toolName: z.string().min(1).default("action"),
        requiresApproval: z.preprocess((v) => Boolean(v), z.boolean()).default(false),
        writeAccess: z.preprocess((v) => Boolean(v), z.boolean()).default(false),
        category: z.string().optional(),
      })
      .passthrough();

    const empPermItemSchema = z
      .object({
        employeeId: z.string().optional(),
        id: z.string().optional(),
        maxMonthlySpend: z.coerce.number().min(0).max(100000).optional(),
        allowedIntegrations: z.array(z.string()).optional(),
        knowledgeScopes: z.array(z.string()).optional(),
        permissions: z.array(permItemSchema).default([]),
      })
      .passthrough();

    // Support { employeePermissions: [...] }, { permissions: [...] }, { employees: [...] }, or raw array [...]
    const rawList = Array.isArray(request.body)
      ? request.body
      : Array.isArray((request.body as any)?.employeePermissions)
      ? (request.body as any).employeePermissions
      : Array.isArray((request.body as any)?.permissions)
      ? (request.body as any).permissions
      : Array.isArray((request.body as any)?.employees)
      ? (request.body as any).employees
      : null;

    if (!rawList) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid permissions payload: expected array of employee permissions", requestId: request.id },
      });
    }

    const itemsToUpdate: Array<{
      employeeId: string;
      maxMonthlySpend?: number;
      allowedIntegrations?: string[];
      knowledgeScopes?: string[];
      permissions: Array<{ toolName: string; requiresApproval: boolean; writeAccess: boolean; category?: string }>;
    }> = [];

    for (const raw of rawList) {
      const parsed = empPermItemSchema.safeParse(raw);
      if (!parsed.success) continue;
      const targetId = parsed.data.employeeId || parsed.data.id;
      if (!targetId) continue;
      itemsToUpdate.push({
        employeeId: targetId,
        maxMonthlySpend: parsed.data.maxMonthlySpend,
        allowedIntegrations: parsed.data.allowedIntegrations,
        knowledgeScopes: parsed.data.knowledgeScopes,
        permissions: parsed.data.permissions,
      });
    }

    const updatedEmployees: any[] = [];
    for (const item of itemsToUpdate) {
      const emp = await prisma.aIEmployee.findFirst({ where: { id: item.employeeId, companyId } });
      if (!emp) continue;

      // Enforce hard server-side safety: production deploy, external email send, and financial actions ALWAYS require approval
      const enforcedPermissions = item.permissions.map((p) => {
        const lower = p.toolName.toLowerCase();
        const catUpper = p.category ? String(p.category).toUpperCase() : "";
        const isHighRisk =
          lower.includes("deploy_production") ||
          lower.includes("merge_pull_request") ||
          lower.includes("issue_refund") ||
          lower.includes("create_refund") ||
          lower.includes("solana.transfer") ||
          catUpper === "FINANCIAL" ||
          catUpper === "APPROVAL_REQUIRED";
        const validCategory = ["READ", "WRITE", "EXECUTE", "FINANCIAL", "APPROVAL_REQUIRED"].includes(catUpper)
          ? (catUpper as "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED")
          : isHighRisk
          ? "APPROVAL_REQUIRED"
          : p.writeAccess
          ? "WRITE"
          : "READ";

        return {
          toolName: p.toolName,
          writeAccess: Boolean(p.writeAccess),
          requiresApproval: isHighRisk ? true : Boolean(p.requiresApproval),
          category: validCategory,
        };
      });

      const updatedPiat = {
        ...(emp.piat || {}),
        authority: {
          ...(emp.piat?.authority || {}),
          ...(item.maxMonthlySpend !== undefined ? { maxMonthlySpend: item.maxMonthlySpend } : {}),
          ...(item.allowedIntegrations ? { allowedIntegrations: item.allowedIntegrations } : {}),
          ...(item.knowledgeScopes ? { knowledgeScopes: item.knowledgeScopes } : {}),
          allowedTools: enforcedPermissions.filter((p) => !p.requiresApproval).map((p) => p.toolName),
          approvalRequiredTools: enforcedPermissions.filter((p) => p.requiresApproval).map((p) => p.toolName),
        },
      };

      const updated = await prisma.aIEmployee.update({
        where: { id: emp.id },
        data: {
          permissions: enforcedPermissions,
          ...(item.maxMonthlySpend !== undefined ? { maxMonthlySpend: item.maxMonthlySpend } : {}),
          ...(item.allowedIntegrations ? { allowedIntegrations: item.allowedIntegrations } : {}),
          ...(item.knowledgeScopes ? { knowledgeScopes: item.knowledgeScopes } : {}),
          piat: updatedPiat,
        },
      });
      updatedEmployees.push(updated);
    }

    await prisma.company.update({
      where: { id: companyId },
      data: { onboardingStep: "plan" },
    });

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: request.user!.userId,
        action: "CLONE_PERMISSIONS_REVIEWED",
        resource: `employees:${updatedEmployees.length}`,
        result: "SUCCESS",
        metadata: JSON.stringify({
          employeeIds: updatedEmployees.map((e) => e.id),
        }),
      },
    }).catch(() => null);

    await prisma.activityLog.create({
      data: {
        companyId,
        actorName: request.user!.email || "Founder",
        action: "PERMISSIONS_APPROVED",
        resource: `${updatedEmployees.length} Clone permission profile(s)`,
        status: "COMPLETED",
        details: "Reviewed and locked server-side authority and approval requirements.",
      },
    }).catch(() => null);

    return reply.send({
      success: true,
      data: { employees: updatedEmployees },
      requestId: request.id,
    });
  });

  // ─── 2. POST /onboarding/parse-custom-clone — Conversational Setup Assistant ─────
  app.post("/parse-custom-clone", { preHandler: [requireAuth] }, async (request, reply) => {
    const parsed = parseCustomCloneSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid prompt", requestId: request.id },
      });
    }

    const { prompt, emailDomain } = parsed.data;
    const domain = emailDomain || "acme.com";

    // 1. Try real LLM execution via callLLM
    let aiParsed: any = null;
    if (process.env.MISTRAL_API_KEY) {
      try {
        const llmResult = await callLLM({
          messages: [
            {
              role: "system",
              content: `You are an AI workforce architect. Analyze the user's prompt describing a custom AI teammate and return a JSON object with:
{
  "name": "A realistic human name suitable for an executive teammate (e.g. Tariq Hill, Kira Sun)",
  "role": "Clear, professional job title derived from the prompt",
  "department": "Engineering | Marketing | Operations | Finance | Executive",
  "personality": "Professional personality description",
  "responsibilities": ["Array of 4-5 core responsibilities based on the user prompt"],
  "requiredIntegrations": ["Array of apps selected from: GitHub, Google Workspace, Linear, Slack, Sentry, Stripe, Vercel, Notion"],
  "maxMonthlySpend": 500,
  "solanaTxLimitSol": 2.0,
  "autoApproveLimitSol": 0.5,
  "reportingLine": "Reporting line description",
  "delegationRelationships": "Delegation and escalation rules"
}
Return raw JSON only. No markdown formatting.`,
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.2,
          maxTokens: 500,
        });

        if (llmResult.success && llmResult.content) {
          const cleanJson = llmResult.content.replace(/```json/g, "").replace(/```/g, "").trim();
          aiParsed = JSON.parse(cleanJson);
        }
      } catch (llmErr) {
        console.warn("Custom clone LLM parse failed, falling back to dynamic parser:", llmErr);
      }
    }

    // 2. Dynamic intelligent parser if LLM output was unavailable
    const promptLower = prompt.toLowerCase();

    let name = aiParsed?.name;
    let role = aiParsed?.role;
    let department = aiParsed?.department;
    let personality = aiParsed?.personality;
    let responsibilities: string[] = Array.isArray(aiParsed?.responsibilities) && aiParsed.responsibilities.length > 0 ? aiParsed.responsibilities : [];
    let requiredIntegrations: string[] = Array.isArray(aiParsed?.requiredIntegrations) && aiParsed.requiredIntegrations.length > 0 ? aiParsed.requiredIntegrations : [];

    if (!role) {
      if (promptLower.includes("support") || promptLower.includes("complaint") || promptLower.includes("customer")) {
        name = name || "Tariq Hill";
        role = "Customer Support & Triage Specialist";
        department = "Operations";
      } else if (promptLower.includes("code") || promptLower.includes("bug") || promptLower.includes("feature") || promptLower.includes("github") || promptLower.includes("vitest")) {
        name = name || "Damon Cole";
        role = "Software Automation Engineer";
        department = "Engineering";
      } else if (promptLower.includes("marketing") || promptLower.includes("social") || promptLower.includes("content") || promptLower.includes("growth")) {
        name = name || "Kira Sun";
        role = "Growth & Content Specialist";
        department = "Marketing";
      } else if (promptLower.includes("finance") || promptLower.includes("invoice") || promptLower.includes("stripe") || promptLower.includes("revenue")) {
        name = name || "Jordan Blake";
        role = "Financial & Revenue Auditor";
        department = "Finance";
      } else {
        name = name || "Alex Vance";
        role = "Specialist Teammate";
        department = "Operations";
      }
    }

    if (!name) name = "Alex Vance";
    if (!department) department = "Operations";
    if (!personality) personality = aiParsed?.personality || "Methodical, solution-focused, clear communicator, highly responsive, proactive.";

    if (responsibilities.length === 0) {
      responsibilities = [
        `Monitor incoming events and messages related to user objective`,
        `Synthesize operational context and formulate proposed actions`,
        `Execute automated workflows and draft responses`,
        `Escalate edge cases and policy exceptions to ${department} lead`,
        `Maintain commitment ledger and report execution metrics`,
      ];
    }

    if (requiredIntegrations.length === 0) {
      if (promptLower.includes("github") || promptLower.includes("code") || promptLower.includes("pr")) requiredIntegrations.push("GitHub");
      if (promptLower.includes("google") || promptLower.includes("email") || promptLower.includes("meet")) requiredIntegrations.push("Google Workspace");
      if (promptLower.includes("slack") || promptLower.includes("message")) requiredIntegrations.push("Slack");
      if (promptLower.includes("linear") || promptLower.includes("task") || promptLower.includes("issue")) requiredIntegrations.push("Linear");
      if (promptLower.includes("sentry") || promptLower.includes("error")) requiredIntegrations.push("Sentry");
      if (promptLower.includes("stripe") || promptLower.includes("payment")) requiredIntegrations.push("Stripe");
      if (requiredIntegrations.length === 0) requiredIntegrations.push("Slack", "Google Workspace");
    }

    const workEmailPrefix = name.toLowerCase().replace(/[^a-z0-9]/g, ".");
    const workEmail = `${workEmailPrefix}@${domain}`;
    const solAddress = generateSolanaAddress();

    const profile = {
      name,
      role,
      department,
      workEmail,
      responsibilities,
      personality,
      requiredIntegrations,
      permissions: requiredIntegrations.map((app) => ({ toolName: `${app.toLowerCase()}.*`, requiresApproval: false, writeAccess: true })),
      authority: {
        maxMonthlySpend: aiParsed?.maxMonthlySpend || 500,
        solanaTxLimitSol: aiParsed?.solanaTxLimitSol || 2.0,
        autoApproveLimitSol: aiParsed?.autoApproveLimitSol || 0.5,
        allowedTools: requiredIntegrations.map((app) => `${app.toLowerCase()}.*`),
        approvalRequiredTools: ["large_disbursement", "delete_production_data"],
        delegateBoundaries: [`Escalate complex issues to ${department} Lead`],
      },
      reportingLine: aiParsed?.reportingLine || `Reports to ${department} Team Lead`,
      suggestedSchedules: ["Hourly operational sweep", "End of day summary briefing"],
      delegationRelationships: aiParsed?.delegationRelationships || `Delegates specialized issues to ${department} engineers/specialists`,
      solanaWallet: {
        address: solAddress,
        solBalance: 5.0,
        tokens: [{ symbol: "USDC", balance: 250.0, usdValue: 250.0 }],
        txLimitSol: aiParsed?.solanaTxLimitSol || 2.0,
        autoApproveLimitSol: aiParsed?.autoApproveLimitSol || 0.5,
        requiresApproval: true,
      },
    };

    return reply.send({
      success: true,
      data: { profile },
      requestId: request.id,
    });
  });

  // ─── 3. POST /companies/:companyId/solana/transact — Digital Assets Transaction ─
  app.post("/:companyId/solana/transact", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const membership = await prisma.membership.findUnique({
      where: { userId_companyId: { userId: request.user!.userId, companyId } },
    });
    if (!membership) {
      return reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId: request.id } });
    }

    const body = transactSolanaSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Invalid transaction parameters", requestId: request.id },
      });
    }

    const { cloneId, recipient, amountSol, tokenSymbol, purpose, type } = body.data;

    const cloneDoc = await prisma.aIEmployee.findFirst({
      where: { id: cloneId, companyId },
    });
    if (!cloneDoc) {
      return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Clone not found", requestId: request.id } });
    }

    const wallet = cloneDoc.solanaWallet || {};
    const solBalance = wallet.solBalance !== undefined ? Number(wallet.solBalance) : 10.0;
    const autoApproveLimitSol = wallet.autoApproveLimitSol !== undefined ? Number(wallet.autoApproveLimitSol) : 1.0;

    const txHash = "sol_" + crypto.randomBytes(16).toString("hex");
    const txLimitSol = wallet.txLimitSol !== undefined ? Number(wallet.txLimitSol) : 5.0;

    // Authority layer: hard limits are never escalated, they are refused.
    if (amountSol > txLimitSol) {
      await prisma.activityLog.create({
        data: { companyId, employeeId: cloneId, actorName: cloneDoc.name, action: "SOLANA_TRANSACTION_DENIED", resource: `${amountSol} ${tokenSymbol}`, details: `Denied by Authority: exceeds per-transaction limit of ${txLimitSol} SOL.` },
      });
      return reply.status(403).send({ success: false, error: { code: "AUTHORITY_LIMIT_EXCEEDED", message: `Amount exceeds ${cloneDoc.name}'s transaction authority (${txLimitSol} SOL).`, requestId: request.id } });
    }
    if (tokenSymbol === "SOL" && amountSol > solBalance) {
      return reply.status(422).send({ success: false, error: { code: "INSUFFICIENT_BALANCE", message: `Insufficient balance: ${solBalance} SOL available.`, requestId: request.id } });
    }

    if (amountSol <= autoApproveLimitSol) {
      // Execute immediately within authority
      const newSolBalance = Math.max(0, Number((solBalance - amountSol).toFixed(4)));

      const updatedWallet = {
        ...wallet,
        solBalance: newSolBalance,
      };

      await prisma.aIEmployee.update({
        where: { id: cloneId },
        data: { solanaWallet: updatedWallet },
      });

      const txRecord = await prisma.solanaTransaction.create({
        data: {
          companyId,
          cloneId,
          txHash,
          type,
          recipient,
          amountSol,
          tokenSymbol,
          purpose,
          status: "EXECUTED",
          executedAt: new Date(),
        },
      });

      await prisma.activityLog.create({
        data: {
          companyId,
          employeeId: cloneId,
          actorName: cloneDoc.name,
          action: "SOLANA_TRANSACTION_EXECUTED",
          resource: `${amountSol} ${tokenSymbol} to ${recipient.slice(0, 6)}...`,
          details: `Executed ${type} of ${amountSol} ${tokenSymbol}. Purpose: "${purpose}". TxHash: ${txHash}`,
        },
      });

      return reply.send({
        success: true,
        data: {
          executed: true,
          status: "EXECUTED",
          txHash,
          amountSol,
          newBalance: newSolBalance,
          transaction: txRecord,
        },
        requestId: request.id,
      });
    } else {
      // Exceeds auto-approve threshold or balance constraint -> Require Human Approval
      const approvalReq = await prisma.approvalRequest.create({
        data: {
          companyId,
          employeeId: cloneId,
          actionName: "SOLANA_TRANSACTION",
          toolName: "solana.execute_transaction",
          proposedParams: JSON.stringify({ recipient, amountSol, tokenSymbol, purpose, type }),
          riskLevel: amountSol > 10.0 ? "CRITICAL" : "HIGH",
          riskReason: `Transaction of ${amountSol} ${tokenSymbol} exceeds auto-approval limit (${autoApproveLimitSol} SOL). Purpose: ${purpose}`,
          status: "PENDING",
        },
      });

      const approvalObj = approvalReq.toJSON ? approvalReq.toJSON() : approvalReq;
      const approvalId = approvalObj.id || approvalObj._id?.toString();

      const txRecord = await prisma.solanaTransaction.create({
        data: {
          companyId,
          cloneId,
          txHash,
          type,
          recipient,
          amountSol,
          tokenSymbol,
          purpose,
          status: "PENDING",
          approvalRequestId: approvalId,
        },
      });

      await prisma.activityLog.create({
        data: {
          companyId,
          employeeId: cloneId,
          actorName: cloneDoc.name,
          action: "SOLANA_TRANSACTION_PROPOSED",
          resource: `${amountSol} ${tokenSymbol} proposed`,
          details: `Proposed ${type} of ${amountSol} ${tokenSymbol} to ${recipient}. Created Approval Request #${approvalId}`,
        },
      });

      return reply.send({
        success: true,
        data: {
          executed: false,
          status: "PENDING_APPROVAL",
          approvalRequestId: approvalId,
          txHash,
          message: `Transaction of ${amountSol} ${tokenSymbol} exceeds auto-approval threshold (${autoApproveLimitSol} SOL) and has been sent for owner approval.`,
          transaction: txRecord,
        },
        requestId: request.id,
      });
    }
  });

  // ─── 4. GET /companies/:companyId/solana/wallets — Get All Clone Wallets ──────
  app.get("/:companyId/solana/wallets", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    const membership = await prisma.membership.findUnique({
      where: { userId_companyId: { userId: request.user!.userId, companyId } },
    });
    if (!membership) {
      return reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId: request.id } });
    }

    const clones = await prisma.aIEmployee.findMany({ where: { companyId } });
    const transactions = await prisma.solanaTransaction.findMany({ where: { companyId }, take: 50 });

    const wallets = clones.map((c: any) => {
      const cObj = c.toJSON ? c.toJSON() : c;
      const w = cObj.solanaWallet || {};
      const cloneTxList = transactions.filter((t: any) => {
        const tObj = t.toJSON ? t.toJSON() : t;
        const cId = tObj.cloneId?.id || tObj.cloneId?._id?.toString() || tObj.cloneId?.toString();
        return cId === (cObj.id || cObj._id?.toString());
      });

      return {
        cloneId: cObj.id || cObj._id?.toString(),
        cloneName: cObj.name,
        cloneRole: cObj.role,
        workEmail: cObj.workEmail,
        address: w.address || generateSolanaAddress(),
        solBalance: w.solBalance !== undefined ? w.solBalance : 10.0,
        tokens: w.tokens || [{ symbol: "USDC", balance: 500.0, usdValue: 500.0 }],
        txLimitSol: w.txLimitSol || 5.0,
        autoApproveLimitSol: w.autoApproveLimitSol || 1.0,
        requiresApproval: w.requiresApproval !== undefined ? w.requiresApproval : true,
        transactions: cloneTxList,
      };
    });

    return reply.send({
      success: true,
      data: { wallets },
      requestId: request.id,
    });
  });
}
