/**
 * Same-origin API prefix. The Next.js `/api/*` route proxies to the Fastify
 * backend so the `session` cookie is first-party (required in production —
 * browsers block third-party cookies across Vercel/Render hosts).
 */
export function getApiBaseUrl(): string {
  return "/api/v1";
}

const API_BASE = getApiBaseUrl();

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  isEmailVerified?: boolean;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  companySize?: string;
  companyType?: string;
  logoUrl?: string;
  websiteUrl?: string;
  emailDomain?: string;
  githubRepo?: string;
  googleWorkspaceEmail?: string;
  productDescription?: string;
  operationalContext?: Record<string, string>;
  onboardingCompleted?: boolean;
  onboardingStep?: string;
  businessStage?: string;
  goals?: string[];
  challenges?: string[];
  discoveryStatus?: "NOT_STARTED" | "RUNNING" | "PARTIAL" | "COMPLETED" | "FAILED";
  lastDiscoveryAt?: string;
  employees?: AIEmployee[];
  _count?: {
    tasks?: number;
    integrations?: number;
    approvals?: number;
  };
}

export interface EmployeePermission {
  toolName: string;
  requiresApproval: boolean;
  writeAccess: boolean;
}

export interface SolanaWalletToken {
  symbol: string;
  balance: number;
  usdValue: number;
}

export interface SolanaWalletData {
  address: string;
  solBalance: number;
  tokens?: SolanaWalletToken[];
  txLimitSol: number;
  autoApproveLimitSol: number;
  requiresApproval: boolean;
}

export interface SolanaTransaction {
  id?: string;
  companyId: string;
  cloneId: string;
  txHash: string;
  type: "TRANSFER" | "EXPENSE" | "BUDGET_RECEIPT" | "PAYROLL" | "STAKING" | "SWAP";
  recipient: string;
  amountSol: number;
  tokenSymbol?: string;
  purpose: string;
  status: "PENDING" | "APPROVED" | "EXECUTED" | "REJECTED";
  approvalRequestId?: string;
  executedAt?: string;
}

export interface SolanaWalletInfo {
  cloneId: string;
  cloneName: string;
  cloneRole: string;
  workEmail?: string;
  address: string;
  solBalance: number;
  tokens: SolanaWalletToken[];
  txLimitSol: number;
  autoApproveLimitSol: number;
  requiresApproval: boolean;
  transactions: SolanaTransaction[];
}

export interface AIEmployee {
  id: string;
  companyId: string;
  name: string;
  role: string;
  workEmail?: string;
  department?: string;
  avatarUrl?: string;
  shortDescription?: string;
  personality?: string;
  systemInstructions?: string;
  responsibilities?: string[];
  piat?: {
    personality?: string;
    identity?: any;
    authority?: any;
    teamConduct?: any;
  };
  solanaWallet?: SolanaWalletData;
  status: "ACTIVE" | "WORKING" | "IDLE" | "PAUSED";
  llmProvider?: string;
  llmModel?: string;
  maxMonthlySpend?: number;
  currentSpend?: number;
  connectedTools?: string[];
  permissions?: EmployeePermission[];
  team?: { id: string; name: string };
  createdAt?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  avatarUrl?: string;
  status: string;
}

export interface Team {
  id: string;
  companyId: string;
  name: string;
  description: string;
  instructions?: string;
  leadEmployeeId?: string;
  leadEmployee?: TeamMember;
  members: TeamMember[];
  memberCount: number;
  lead: string;
  status: string;
  createdAt?: string;
}

export interface Task {
  id: string;
  companyId: string;
  title: string;
  description: string;
  naturalPrompt?: string;
  status: "PENDING" | "IN_PROGRESS" | "WAITING_FOR_APPROVAL" | "COMPLETED" | "FAILED" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  approvalRequired?: boolean;
  assignedEmployee?: {
    id: string;
    name: string;
    role: string;
    avatarUrl?: string;
  };
  createdAt?: string;
  updatedAt?: string;
  executionLog?: Array<{
    stepIndex: number;
    state: string;
    timestamp: string;
    details: string;
    toolCall?: { toolName: string; args?: any; result?: any; approvalId?: string };
  }>;
  result?: string;
  error?: string;
  tokenUsage?: number;
  runCount?: number;
  startedAt?: string;
  completedAt?: string;
}

export interface ApprovalRequest {
  id: string;
  companyId: string;
  employeeId: string;
  taskId?: string;
  actionName: string;
  toolName: string;
  proposedParams?: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  riskReason?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  employee?: {
    id: string;
    name: string;
    role: string;
    avatarUrl?: string;
  };
  task?: {
    id: string;
    title: string;
  };
  createdAt?: string;
}

export interface ActivityLog {
  id: string;
  companyId: string;
  employeeId?: string;
  actorName: string;
  action: string;
  resource?: string;
  details?: string;
  timestamp?: string;
  createdAt?: string;
  employee?: {
    id: string;
    name: string;
    role: string;
    avatarUrl?: string;
  };
}

export interface ConnectedAccount {
  id: string;
  companyId: string;
  provider: string;
  accountName: string;
  accountEmail?: string;
  scopes?: string;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR";
  connectedAt?: string;
  createdAt?: string;
}

export interface ConversationItem {
  id: string;
  companyId: string;
  employeeId: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatMessageItem {
  id?: string;
  sender: "user" | "ai";
  text: string;
  time: string;
  model?: string;
  contextUsed?: string[];
  approvalRequired?: {
    approvalId: string;
    toolName: string;
    args: any;
    riskReason: string;
    status?: "PENDING" | "APPROVED" | "REJECTED";
  };
  actionExecuted?: { toolName: string; args: any; result: any };
}

export interface EmployeeSpeechResult {
  audioBase64: string;
  mimeType: string;
  model: string;
  provider: string;
  voicePreset: string;
}

export class ApiError extends Error {
  code: string;
  requestId?: string;
  constructor(message: string, code: string, requestId?: string) {
    super(message);
    this.code = code;
    this.requestId = requestId;
  }
}

function sanitizeApiResponse<T>(val: T): T {
  if (!val) return val;
  if (Array.isArray(val)) return val.map((item) => sanitizeApiResponse(item)) as unknown as T;
  if (typeof val === "object") {
    const keys = Object.keys(val as object);
    if (
      keys.length > 0 &&
      (val as any)[0] !== undefined &&
      typeof (val as any)[0] === "string" &&
      keys.every((k) => !isNaN(Number(k)))
    ) {
      return Object.values(val as object).join("") as unknown as T;
    }
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as object)) {
      out[k] = sanitizeApiResponse(v);
    }
    return out as T;
  }
  return val;
}

async function request<T>(endpoint: string, options: RequestInit = {}, timeoutMs: number = 180000): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  if (typeof window !== "undefined") {
    const storedToken = localStorage.getItem("clone_auth_token");
    if (storedToken && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${storedToken}`;
    }
  }

  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const json = await response.json().catch(() => ({}));

    if (!response.ok || json.success === false) {
      const errorMsg = json?.error?.message || response.statusText || "Request failed";
      const errorCode = json?.error?.code || `HTTP_${response.status}`;
      throw new ApiError(errorMsg, errorCode, json?.error?.requestId);
    }

    return sanitizeApiResponse<T>(json.data as T);
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === "AbortError") {
      throw new ApiError(`Request timed out after ${timeoutMs / 1000}s`, "TIMEOUT_ERROR");
    }
    throw err;
  }
}

export const api = {
  // Auth
  async login(credentials: { email: string; password: string }): Promise<{ user: User; token?: string }> {
    const res = await request<{ user: User; token?: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (typeof window !== "undefined" && res.token) {
      localStorage.setItem("clone_auth_token", res.token);
    }
    return res;
  },

  async register(data: { email: string; password: string; fullName: string }): Promise<{ user: User; token?: string }> {
    const res = await request<{ user: User; token?: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (typeof window !== "undefined" && res.token) {
      localStorage.setItem("clone_auth_token", res.token);
    }
    return res;
  },

  async logout(): Promise<{ message: string }> {
    if (typeof window !== "undefined") {
      localStorage.removeItem("clone_auth_token");
    }
    return request<{ message: string }>("/auth/logout", {
      method: "POST",
    });
  },

  async getSession(): Promise<{ user: User; token?: string }> {
    const res = await request<{ user: User; token?: string }>("/auth/session");
    if (typeof window !== "undefined" && res.token) {
      localStorage.setItem("clone_auth_token", res.token);
    }
    return res;
  },

  // Companies / Workspaces
  async getCompanies(): Promise<{ companies: Company[] }> {
    return request<{ companies: Company[] }>("/companies");
  },

  async createCompany(data: { name: string; companySize?: string; companyType?: string }): Promise<{ company: Company }> {
    return request<{ company: Company }>("/companies", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async onboardWorkspace(data: {
    name: string;
    websiteUrl?: string;
    emailDomain?: string;
    githubRepo?: string;
    googleWorkspaceEmail?: string;
    productDescription?: string;
    companySize?: string;
    companyType?: string;
    connectedApps?: Array<{ provider: string; scope?: string; accountName?: string; accountEmail?: string }>;
    selectedExecutives?: string[];
    selectedTeams?: string[];
    customClones?: Array<{ name: string; role: string; department?: string; responsibilities?: string[]; personality?: string; requiredIntegrations?: string[]; workEmail?: string; solanaBalanceSol?: number }>;
  }): Promise<{ company: Company; employees: AIEmployee[]; teams: Team[] }> {
    return request<{ company: Company; employees: AIEmployee[]; teams: Team[] }>("/companies/onboard", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async createWorkspace(data: {
    name: string;
    websiteUrl?: string;
    productDescription: string;
    businessStage?: string;
    goals?: string[];
    challenges?: string[];
    companySize?: string;
    companyType?: string;
    emailDomain?: string;
    companyId?: string;
  }): Promise<{ company: Company; resumed: boolean }> {
    return request<{ company: Company; resumed: boolean }>("/companies/workspace", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getOnboardingProgress(companyId: string): Promise<{
    company: Company;
    step: string;
    steps: string[];
    connectedProviders: Array<{
      id?: string;
      provider: string;
      accountName?: string;
      accountEmail?: string;
      permissionLevel?: string;
      grantedScopes?: string[];
      lastSyncAt?: string | null;
      lastSyncStatus?: string;
      status: string;
    }>;
    employees?: AIEmployee[];
    employeeCount: number;
    recommendedTeam?: Array<{
      key: string;
      name: string;
      role: string;
      recommended: boolean;
      reason: string;
      suggestedIntegrations: string[];
      knowledgeScopes: string[];
    }>;
    discoveryStatus?: string;
    discoveryRun?: any;
    hasReport: boolean;
    report?: any;
    findings?: any[];
    tasks?: Task[];
    draft?: Record<string, unknown>;
  }> {
    return request(`/companies/${companyId}/onboarding`);
  },

  async saveOnboardingProgress(companyId: string, data: {
    step?: string;
    draft?: Record<string, unknown>;
    markComplete?: boolean;
  }): Promise<{ company: Company }> {
    return request(`/companies/${companyId}/onboarding`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async startDiscovery(companyId: string, data?: { sources?: string[]; idempotencyKey?: string; awaitCompletion?: boolean; force?: boolean }): Promise<{ run: any; report?: any; deduplicated?: boolean }> {
    return request(`/companies/${companyId}/discovery/runs`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async cancelDiscovery(companyId: string, runId: string): Promise<{ run: any }> {
    return request(`/companies/${companyId}/discovery/runs/${runId}/cancel`, {
      method: "POST",
    });
  },

  async getDiscoveryStatus(companyId: string): Promise<{ run: any; report: any; findings: any[]; facts: any[]; sourceCount?: number; sources?: any[] }> {
    return request(`/companies/${companyId}/discovery/status`);
  },

  async searchKnowledge(companyId: string, q: string, options?: { employeeId?: string; role?: string; limit?: number }): Promise<{ chunks: any[]; facts: any[]; allowedDomains: string[] }> {
    const params = new URLSearchParams({ q });
    if (options?.employeeId) params.set("employeeId", options.employeeId);
    if (options?.role) params.set("role", options.role);
    if (options?.limit) params.set("limit", String(options.limit));
    return request(`/companies/${companyId}/knowledge/search?${params.toString()}`);
  },

  async getIntelligenceReport(companyId: string): Promise<{ report: any; findings: any[]; facts: any[]; sources?: any[] }> {
    return request(`/companies/${companyId}/intelligence/report`);
  },

  async updateFinding(companyId: string, findingId: string, data: {
    status?: string;
    priority?: number;
    title?: string;
    summary?: string;
    suggestedOwnerRole?: string;
    expectedOutcome?: string;
    dependencies?: string[];
    requiredIntegrations?: string[];
    approvalRequired?: boolean;
  }): Promise<{ finding: any }> {
    return request(`/companies/${companyId}/intelligence/findings/${findingId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async approveStartingPlan(
    companyId: string,
    findingIds: string[],
    activate = true,
    customTasks?: Array<{
      title: string;
      description?: string;
      expectedOutcome?: string;
      suggestedOwnerRole?: string;
      assignedEmployeeId?: string;
      ownerType?: "CLONE" | "HUMAN";
      humanOwnerName?: string;
      dependencies?: string[];
      requiredIntegrations?: string[];
      requiredPermissions?: string[];
      approvalRequired?: boolean;
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    }>
  ): Promise<{ tasks: Task[]; count: number; queuedExecutions?: any[]; pendingApprovals?: any[] }> {
    return request(`/companies/${companyId}/intelligence/starting-plan`, {
      method: "POST",
      body: JSON.stringify({ findingIds, activate, customTasks }),
    });
  },

  async getNoraOverview(companyId: string): Promise<any> {
    return request(`/companies/${companyId}/nora/overview`);
  },

  async chatWithNora(
    companyId: string,
    message: string,
    history?: Array<{ role: "user" | "assistant"; content: string }>,
    pageContext?: string
  ): Promise<{ response: string; model: string; evidenceUsed?: any; actionExecuted?: any }> {
    return request(`/companies/${companyId}/nora/chat`, {
      method: "POST",
      body: JSON.stringify({ message, history, pageContext }),
    });
  },

  // ─── Autonomous CMO / Explee-style GTM Engine ──────────────────────────────
  async getMarketingOverview(companyId: string): Promise<{
    company: { id: string; name: string; websiteUrl: string; productDescription: string } | null;
    cmo: { id: string; name: string; role: string; status: string } | null;
    connectedChannels: { gmail: boolean; hubspot: boolean; x: boolean; linkedin: boolean; calendar: boolean; slack: boolean };
    campaigns: any[];
    activeCampaign: any | null;
    prospects: any[];
  }> {
    return request(`/companies/${companyId}/marketing/campaigns`);
  },

  async getMarketingCampaign(companyId: string, campaignId: string): Promise<{ campaign: any; prospects: any[] }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}`);
  },

  async analyzeMarketingSite(
    companyId: string,
    data: { websiteUrl?: string; extraContext?: string; campaignId?: string; campaignName?: string; bookingUrl?: string }
  ): Promise<{ campaign: any; analysis: any; socialDrafts: any[] }> {
    return request(`/companies/${companyId}/marketing/analyze`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async runMarketingAutopilot(
    companyId: string,
    data: {
      websiteUrl?: string;
      icpQuery?: string;
      bookingUrl?: string;
      maxLeads?: number;
      autoDraftGmail?: boolean;
      autoSyncHubspot?: boolean;
      seedUrls?: string[];
    }
  ): Promise<{ campaign: any; prospects: any[]; socialDrafts: any[]; gmailSummary?: any; hubspotSummary?: any }> {
    return request(`/companies/${companyId}/marketing/autopilot`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async discoverMarketingProspects(
    companyId: string,
    campaignId: string,
    data: { icpQuery: string; maxLeads?: number; seedUrls?: string[] }
  ): Promise<{ prospects: any[]; searchQueries: string[]; stats: any }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/prospects/discover`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async addMarketingProspect(
    companyId: string,
    campaignId: string,
    data: { websiteUrl?: string; email?: string; companyName?: string; contactName?: string; contactRole?: string }
  ): Promise<{ prospect: any }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/prospects`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateMarketingProspect(
    companyId: string,
    campaignId: string,
    prospectId: string,
    data: { email?: string; contactName?: string; contactRole?: string; outreachStatus?: string; emailSequence?: any[] }
  ): Promise<{ prospect: any }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/prospects/${prospectId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteMarketingProspect(companyId: string, campaignId: string, prospectId: string): Promise<{ deleted: boolean }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/prospects/${prospectId}`, {
      method: "DELETE",
    });
  },

  async generateMarketingSequences(
    companyId: string,
    campaignId: string,
    data?: { prospectIds?: string[]; bookingUrl?: string; senderName?: string }
  ): Promise<{ prospects: any[]; stats: any }> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/sequences/generate`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async executeMarketingAction(
    companyId: string,
    campaignId: string,
    data: {
      action: "draft_gmail" | "send_gmail" | "sync_hubspot" | "publish_social" | "scan_replies";
      prospectIds?: string[];
      stepNumber?: number;
      platform?: "x" | "linkedin";
      content?: string;
      bookingUrl?: string;
    }
  ): Promise<any> {
    return request(`/companies/${companyId}/marketing/campaigns/${campaignId}/execute`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // ─── Dynamic Role-Adaptive Lloura Studio & Autonomous Product Brain ────────
  async getStudioOverview(companyId: string, employeeId?: string): Promise<any> {
    const qs = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : "";
    return request(`/companies/${companyId}/studio/overview${qs}`);
  },

  async updateStudioAutonomy(
    companyId: string,
    data: { autonomyMode?: "OFF" | "COPILOT" | "AUTOPILOT"; autonomyIntervalMinutes?: number }
  ): Promise<{ autonomyMode: "OFF" | "COPILOT" | "AUTOPILOT"; autonomyIntervalMinutes: number; lastAutonomyRunAt: string | null }> {
    return request(`/companies/${companyId}/studio/autonomy`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async planStudioNextActions(companyId: string, employeeId?: string): Promise<{ actions: any[] }> {
    return request(`/companies/${companyId}/studio/plan`, {
      method: "POST",
      body: JSON.stringify({ employeeId }),
    });
  },

  async runStudioAutonomousCycle(
    companyId: string,
    data?: { maxActions?: number; employeeId?: string }
  ): Promise<{ plannedCount: number; plannedActions: any[]; executed: any[]; escalatedApprovals: any[] }> {
    return request(`/companies/${companyId}/studio/cycle`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async executeStudioAction(
    companyId: string,
    data: {
      employeeId: string;
      actionType: string;
      title?: string;
      whyNow?: string;
      params?: Record<string, any>;
      trigger?: "AUTOPILOT" | "MANUAL_CYCLE" | "PLAYBOOK" | "CUSTOM_DIRECTIVE";
    }
  ): Promise<{ execution: any }> {
    return request(`/companies/${companyId}/studio/execute`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async kickoffStudioAutonomy(companyId: string): Promise<{ kickoff: any; cycle?: any }> {
    return request(`/companies/${companyId}/studio/kickoff`, { method: "POST", body: JSON.stringify({}) });
  },

  async runStudioMarketResearch(companyId: string, data?: { employeeId?: string; focusTopic?: string }): Promise<{ items: any[]; executiveBrief: string; queries: string[]; execution: any }> {
    return request(`/companies/${companyId}/studio/research/run`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async generateStudioWeeklyContent(
    companyId: string,
    data?: { employeeId?: string; platforms?: string[]; focusGoal?: string }
  ): Promise<{ items: any[]; strategyOverview: string; execution: any }> {
    return request(`/companies/${companyId}/studio/content/weekly-strategy`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async createStudioContentItem(companyId: string, data: Record<string, any>): Promise<{ item: any }> {
    return request(`/companies/${companyId}/studio/content`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateStudioContentItem(companyId: string, contentId: string, data: Record<string, any>): Promise<{ item: any }> {
    return request(`/companies/${companyId}/studio/content/${contentId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteStudioContentItem(companyId: string, contentId: string): Promise<{ deleted: boolean }> {
    return request(`/companies/${companyId}/studio/content/${contentId}`, { method: "DELETE" });
  },

  async publishStudioContentItem(companyId: string, contentId: string): Promise<{ item: any }> {
    return request(`/companies/${companyId}/studio/content/${contentId}/publish`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async studyStudioAnalytics(companyId: string, data?: { employeeId?: string }): Promise<{ syncedCount: number; summary: string; rules: string[]; markdown: string; execution: any }> {
    return request(`/companies/${companyId}/studio/analytics/study`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async generateStudioSOP(companyId: string, data?: { employeeId?: string; title?: string; category?: string; triggerSchedule?: string }): Promise<{ sop: any }> {
    return request(`/companies/${companyId}/studio/sops/generate`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async provisionOnboardingTeam(companyId: string, data: {
    selectedExecutives: string[];
    executiveCustomizations?: Record<string, {
      name?: string;
      role?: string;
      department?: string;
      responsibilities?: string[];
      goals?: string[];
      reportingToRole?: string;
      personality?: string;
      allowedIntegrations?: string[];
      knowledgeScopes?: string[];
      maxMonthlySpend?: number;
      piat?: Record<string, unknown>;
    }>;
    customClones?: Array<{ name: string; role: string; department?: string; responsibilities?: string[]; personality?: string; requiredIntegrations?: string[]; workEmail?: string }>;
  }): Promise<{ employees: AIEmployee[]; count: number; createdCount: number; reusedCount: number }> {
    return request(`/companies/${companyId}/onboarding/team`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getOnboardingPermissions(companyId: string): Promise<{
    employees: Array<{
      employeeId: string;
      name: string;
      role: string;
      department?: string;
      reportingToRole?: string;
      knowledgeScopes: string[];
      allowedIntegrations: string[];
      maxMonthlySpend: number;
      permissions: Array<{
        toolName: string;
        requiresApproval: boolean;
        writeAccess: boolean;
        category?: "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED";
      }>;
      categorizedPermissions: {
        READ: any[];
        WRITE: any[];
        EXECUTE: any[];
        FINANCIAL: any[];
        APPROVAL_REQUIRED: any[];
      };
      safetyGuarantees: string[];
    }>;
    connectedProviders: Array<{ provider: string; permissionLevel: string; status: string }>;
  }> {
    return request(`/companies/${companyId}/onboarding/permissions`);
  },

  async updateOnboardingPermissions(
    companyId: string,
    employeePermissions: Array<{
      employeeId: string;
      maxMonthlySpend?: number;
      allowedIntegrations?: string[];
      knowledgeScopes?: string[];
      permissions: Array<{
        toolName: string;
        requiresApproval: boolean;
        writeAccess: boolean;
        category?: "READ" | "WRITE" | "EXECUTE" | "FINANCIAL" | "APPROVAL_REQUIRED";
      }>;
    }>
  ): Promise<{ employees: AIEmployee[] }> {
    return request(`/companies/${companyId}/onboarding/permissions`, {
      method: "PUT",
      body: JSON.stringify({ employeePermissions }),
    });
  },

  async parseCustomClone(prompt: string, emailDomain?: string): Promise<{ profile: any }> {
    return request<{ profile: any }>("/companies/parse-custom-clone", {
      method: "POST",
      body: JSON.stringify({ prompt, emailDomain }),
    });
  },

  async transactSolana(companyId: string, data: {
    cloneId: string;
    recipient: string;
    amountSol: number;
    tokenSymbol?: string;
    purpose: string;
    type?: string;
  }): Promise<{ executed: boolean; status: string; txHash?: string; approvalRequestId?: string; newBalance?: number; message?: string; transaction: SolanaTransaction }> {
    return request<any>(`/companies/${companyId}/solana/transact`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getSolanaWallets(companyId: string): Promise<{ wallets: SolanaWalletInfo[] }> {
    return request<{ wallets: SolanaWalletInfo[] }>(`/companies/${companyId}/solana/wallets`);
  },

  async getCompany(companyId: string): Promise<{ company: Company }> {
    return request<{ company: Company }>(`/companies/${companyId}`);
  },

  // AI Employees
  async getEmployees(companyId: string): Promise<{ employees: AIEmployee[] }> {
    return request<{ employees: AIEmployee[] }>(`/companies/${companyId}/employees`);
  },

  async createEmployee(
    companyId: string,
    data: {
      name: string;
      role: string;
      shortDescription: string;
      personality: string;
      systemInstructions: string;
      teamId?: string;
      avatarUrl?: string;
      maxMonthlySpend?: number;
    }
  ): Promise<{ employee: AIEmployee }> {
    return request<{ employee: AIEmployee }>(`/companies/${companyId}/employees`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async pauseEmployee(companyId: string, employeeId: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/companies/${companyId}/employees/${employeeId}/pause`, {
      method: "POST",
    });
  },

  async resumeEmployee(companyId: string, employeeId: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/companies/${companyId}/employees/${employeeId}/resume`, {
      method: "POST",
    });
  },

  async patchEmployee(
    companyId: string,
    employeeId: string,
    data: { name?: string; systemInstructions?: string; personality?: string; maxMonthlySpend?: number; avatarUrl?: string | null }
  ): Promise<{ updated: boolean }> {
    return request<{ updated: boolean }>(`/companies/${companyId}/employees/${employeeId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async updateEmployeePermissions(
    companyId: string,
    employeeId: string,
    permissions: EmployeePermission[]
  ): Promise<{ permissions: EmployeePermission[] }> {
    return request<{ permissions: EmployeePermission[] }>(`/companies/${companyId}/employees/${employeeId}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    });
  },

  async chatWithEmployee(
    companyId: string,
    employeeId: string,
    message: string,
    history?: Array<{ role: "user" | "assistant"; content: string }>,
    conversationId?: string
  ): Promise<{
    conversationId?: string;
    response: string;
    model: string;
    provider: string;
    contextUsed?: string[];
    actionExecuted?: { toolName: string; args: any; result: any };
    approvalRequired?: { approvalId: string; toolName: string; args: any; riskReason: string };
  }> {
    return request<{
      conversationId?: string;
      response: string;
      model: string;
      provider: string;
      contextUsed?: string[];
      actionExecuted?: { toolName: string; args: any; result: any };
      approvalRequired?: { approvalId: string; toolName: string; args: any; riskReason: string };
    }>(`/companies/${companyId}/employees/${employeeId}/chat`, {
      method: "POST",
      body: JSON.stringify({ message, history, conversationId }),
    });
  },

  async synthesizeEmployeeSpeech(
    companyId: string,
    employeeId: string,
    text: string,
    voicePreset?: string
  ): Promise<EmployeeSpeechResult> {
    const cleaned = text
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/[_#>-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const truncated = cleaned.slice(0, 600);
    return request<EmployeeSpeechResult>(`/companies/${companyId}/employees/${employeeId}/voice`, {
      method: "POST",
      body: JSON.stringify({ text: truncated, voicePreset }),
    });
  },

  async getConversations(companyId: string, employeeId: string): Promise<{ conversations: ConversationItem[] }> {
    return request<{ conversations: ConversationItem[] }>(`/companies/${companyId}/employees/${employeeId}/conversations`);
  },

  async createConversation(companyId: string, employeeId: string, title?: string): Promise<{ conversation: ConversationItem }> {
    return request<{ conversation: ConversationItem }>(`/companies/${companyId}/employees/${employeeId}/conversations`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },

  async getConversationMessages(companyId: string, employeeId: string, conversationId: string): Promise<{ messages: ChatMessageItem[] }> {
    return request<{ messages: ChatMessageItem[] }>(`/companies/${companyId}/employees/${employeeId}/conversations/${conversationId}/messages`);
  },

  async deleteConversation(companyId: string, employeeId: string, conversationId: string): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/companies/${companyId}/employees/${employeeId}/conversations/${conversationId}`, {
      method: "DELETE",
    });
  },

  // Tasks
  async getTasks(companyId: string, query: { status?: string; employeeId?: string } = {}): Promise<{ tasks: Task[] }> {
    const params = new URLSearchParams(query as Record<string, string>).toString();
    const qs = params ? `?${params}` : "";
    return request<{ tasks: Task[] }>(`/companies/${companyId}/tasks${qs}`);
  },

  async createTask(
    companyId: string,
    data: {
      title: string;
      description: string;
      naturalPrompt?: string;
      assignedEmployeeId?: string;
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
      approvalRequired?: boolean;
    }
  ): Promise<{ task: Task }> {
    return request<{ task: Task }>(`/companies/${companyId}/tasks`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getTask(companyId: string, taskId: string): Promise<{ task: Task }> {
    return request<{ task: Task }>(`/companies/${companyId}/tasks/${taskId}`);
  },

  async executeTask(companyId: string, taskId: string, employeeId?: string): Promise<{ task: Task }> {
    return request<{ task: Task }>(`/companies/${companyId}/tasks/${taskId}/execute`, {
      method: "POST",
      body: JSON.stringify(employeeId ? { employeeId } : {}),
    });
  },

  async cancelTask(companyId: string, taskId: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/companies/${companyId}/tasks/${taskId}/cancel`, { method: "POST" });
  },

  // Approvals
  async getApprovals(companyId: string, status?: string): Promise<{ approvals: ApprovalRequest[] }> {
    const qs = status ? `?status=${status}` : "";
    return request<{ approvals: ApprovalRequest[] }>(`/companies/${companyId}/approvals${qs}`);
  },

  async approveAction(companyId: string, approvalId: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/companies/${companyId}/approvals/${approvalId}/approve`, {
      method: "POST",
    });
  },

  async rejectAction(companyId: string, approvalId: string, reason: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/companies/${companyId}/approvals/${approvalId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // Activity
  async getActivity(companyId: string, limit: number = 50): Promise<{ activities: ActivityLog[] }> {
    return request<{ activities: ActivityLog[] }>(`/companies/${companyId}/activity?limit=${limit}`);
  },

  // Integrations
  async getIntegrations(companyId: string): Promise<{ connections: ConnectedAccount[]; catalog?: any[] }> {
    return request<{ connections: ConnectedAccount[]; catalog?: any[] }>(`/companies/${companyId}/integrations`);
  },

  async connectIntegration(companyId: string, provider: string, options?: { returnTo?: string }): Promise<{ authorizationUrl: string }> {
    return request<{ authorizationUrl: string }>(`/companies/${companyId}/integrations/${provider}/connect`, {
      method: "POST",
      body: JSON.stringify(options || {}),
    });
  },

  async validateIntegration(companyId: string, connectionId: string): Promise<{ connection: ConnectedAccount; valid: boolean }> {
    return request<{ connection: ConnectedAccount; valid: boolean }>(`/companies/${companyId}/integrations/${connectionId}/validate`, {
      method: "POST",
    });
  },

  async disconnectIntegration(companyId: string, connectionId: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/companies/${companyId}/integrations/${connectionId}/disconnect`, {
      method: "POST",
    });
  },

  // Teams
  async getTeams(companyId: string): Promise<{ teams: Team[] }> {
    return request<{ teams: Team[] }>(`/companies/${companyId}/teams`);
  },

  async createTeam(
    companyId: string,
    data: { name: string; description?: string; instructions?: string; leadEmployeeId?: string; memberIds?: string[] }
  ): Promise<{ team: Team }> {
    return request<{ team: Team }>(`/companies/${companyId}/teams`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getTeam(companyId: string, teamId: string): Promise<{ team: Team }> {
    return request<{ team: Team }>(`/companies/${companyId}/teams/${teamId}`);
  },

  async updateTeam(
    companyId: string,
    teamId: string,
    data: { name?: string; description?: string; instructions?: string; leadEmployeeId?: string }
  ): Promise<{ team: Team }> {
    return request<{ team: Team }>(`/companies/${companyId}/teams/${teamId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async assignTeamMembers(companyId: string, teamId: string, employeeIds: string[]): Promise<{ message: string }> {
    return request<{ message: string }>(`/companies/${companyId}/teams/${teamId}/members`, {
      method: "POST",
      body: JSON.stringify({ employeeIds }),
    });
  },

  async removeTeamMember(companyId: string, teamId: string, employeeId: string): Promise<{ message: string }> {
    return request<{ message: string }>(`/companies/${companyId}/teams/${teamId}/members/${employeeId}`, {
      method: "DELETE",
    });
  },

  async setTeamLead(companyId: string, teamId: string, leadEmployeeId: string): Promise<{ team: Team }> {
    return request<{ team: Team }>(`/companies/${companyId}/teams/${teamId}/lead`, {
      method: "PATCH",
      body: JSON.stringify({ leadEmployeeId }),
    });
  },

  // Channels & Clone Communication
  async getChannels(companyId: string): Promise<{ channels: Channel[] }> {
    return request<{ channels: Channel[] }>(`/companies/${companyId}/channels`);
  },

  async createChannel(
    companyId: string,
    data: { name: string; type: "TEAM" | "DIRECT" | "CROSS_TEAM"; teamId?: string; topic?: string; memberIds?: string[] }
  ): Promise<{ channel: Channel }> {
    return request<{ channel: Channel }>(`/companies/${companyId}/channels`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getChannelMessages(companyId: string, channelId: string): Promise<{ messages: ChannelMessage[] }> {
    return request<{ messages: ChannelMessage[] }>(`/companies/${companyId}/channels/${channelId}/messages`);
  },

  async sendMessage(
    companyId: string,
    channelId: string,
    data: {
      senderId?: string;
      senderType: "HUMAN" | "CLONE" | "SYSTEM";
      humanSenderName?: string;
      content: string;
      messageType?: "DISCUSSION" | "TASK_REQUEST" | "DELEGATION" | "DECISION" | "STATUS_UPDATE";
      mentions?: string[];
      parentMessageId?: string;
      createTaskIfRequested?: boolean;
    }
  ): Promise<{ message: ChannelMessage }> {
    return request<{ message: ChannelMessage }>(`/companies/${companyId}/channels/${channelId}/messages`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Workflows
  async getWorkflows(companyId: string): Promise<{ workflows: Workflow[] }> {
    return request<{ workflows: Workflow[] }>(`/companies/${companyId}/workflows`);
  },

  async getWorkflow(companyId: string, workflowId: string): Promise<{ workflow: Workflow }> {
    return request<{ workflow: Workflow }>(`/companies/${companyId}/workflows/${workflowId}`);
  },

  async createWorkflow(companyId: string, data: {
    name: string;
    description?: string;
    triggerType: Workflow["triggerType"];
    steps: Array<{ stepOrder: number; employeeId?: string; actionType: WorkflowStep["actionType"]; configJson: Record<string, unknown> }>;
    canvasJson?: Record<string, unknown>;
  }): Promise<{ workflow: Workflow }> {
    return request<{ workflow: Workflow }>(`/companies/${companyId}/workflows`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateWorkflow(companyId: string, workflowId: string, data: {
    name?: string; description?: string; triggerType?: Workflow["triggerType"]; isActive?: boolean; canvasJson?: Record<string, unknown>;
  }): Promise<{ workflow: Workflow }> {
    return request<{ workflow: Workflow }>(`/companies/${companyId}/workflows/${workflowId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteWorkflow(companyId: string, workflowId: string): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/companies/${companyId}/workflows/${workflowId}`, { method: "DELETE" });
  },

  async saveWorkflowCanvas(companyId: string, workflowId: string, nodes: unknown[], edges: unknown[]): Promise<{ saved: boolean }> {
    return request<{ saved: boolean }>(`/companies/${companyId}/workflows/${workflowId}/canvas`, {
      method: "PUT",
      body: JSON.stringify({ nodes, edges }),
    });
  },

  async triggerWorkflow(companyId: string, workflowId: string, context?: Record<string, unknown>): Promise<{
    runId: string; workflowId: string; stepResults: Array<{ step: number; actionType: string; status: string; output: string }>; completedSteps: number;
  }> {
    return request<any>(`/companies/${companyId}/workflows/${workflowId}/trigger`, {
      method: "POST",
      body: JSON.stringify(context || {}),
    });
  },

  async duplicateWorkflow(companyId: string, workflowId: string): Promise<{ workflow: Workflow }> {
    return request<{ workflow: Workflow }>(`/companies/${companyId}/workflows/${workflowId}/duplicate`, { method: "POST" });
  },

  // ─── Lloura AI Marketing & Sales Operating Platform ────────────────────────
  async getLlouraDashboard(companyId: string): Promise<any> {
    return request(`/companies/${companyId}/lloura/dashboard`);
  },

  async updateLlouraBrain(
    companyId: string,
    data: {
      brandVoice?: string;
      targetMarket?: string;
      pricingNotes?: string;
      bookingUrl?: string;
      salesProcess?: string;
      productDescription?: string;
      websiteUrl?: string;
    }
  ): Promise<{ company: any }> {
    return request(`/companies/${companyId}/lloura/brain`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // Division 1: Marketing Studio
  async getLlouraMarketingAssets(companyId: string): Promise<{ assets: any[]; contentItems: any[]; campaigns: any[] }> {
    return request(`/companies/${companyId}/lloura/marketing/assets`);
  },

  async generateLlouraMarketingAsset(
    companyId: string,
    data: {
      assetType: "SOCIAL_POST" | "BLOG" | "AD_COPY" | "IMAGE_GRAPHIC" | "UGC_VIDEO" | "VIDEO_AD" | "REPURPOSED_BUNDLE";
      topic: string;
      channel?: string;
      targetAudience?: string;
      sourceContent?: string;
      format?: "landscape" | "square";
      campaignId?: string;
    }
  ): Promise<{ asset: any }> {
    return request(`/companies/${companyId}/lloura/marketing/assets/generate`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async requestLlouraAssetPublishApproval(companyId: string, assetId: string): Promise<{ asset: any; approval: any }> {
    return request(`/companies/${companyId}/lloura/marketing/assets/${assetId}/request-publish`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async deleteLlouraMarketingAsset(companyId: string, assetId: string): Promise<{ deleted: boolean }> {
    return request(`/companies/${companyId}/lloura/marketing/assets/${assetId}`, { method: "DELETE" });
  },

  // Social Media & Web Lead Discovery Engine (Phases 2-4)
  async getLlouraLeads(
    companyId: string,
    filters?: {
      q?: string;
      platform?: string;
      emailStatus?: string;
      leadStatus?: string;
      tag?: string;
      listName?: string;
      minScore?: number;
      savedOnly?: boolean;
    }
  ): Promise<{ leads: any[]; total: number }> {
    const params = new URLSearchParams();
    if (filters?.q) params.set("q", filters.q);
    if (filters?.platform && filters.platform !== "ALL") params.set("platform", filters.platform);
    if (filters?.emailStatus && filters.emailStatus !== "ALL") params.set("emailStatus", filters.emailStatus);
    if (filters?.leadStatus && filters.leadStatus !== "ALL") params.set("leadStatus", filters.leadStatus);
    if (filters?.tag && filters.tag !== "ALL") params.set("tag", filters.tag);
    if (filters?.listName && filters.listName !== "ALL") params.set("listName", filters.listName);
    if (filters?.minScore && filters.minScore > 0) params.set("minScore", String(filters.minScore));
    if (filters?.savedOnly) params.set("savedOnly", "true");
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request(`/companies/${companyId}/lloura/leads${qs}`);
  },

  async discoverLlouraLeads(
    companyId: string,
    data: {
      query: string;
      platforms?: Array<"web" | "linkedin" | "instagram" | "facebook" | "x" | "tiktok" | "youtube">;
      location?: string;
      maxLeads?: number;
    }
  ): Promise<{ leads: any[]; campaignId: string; structuredFilters?: any; stats: any }> {
    return request(`/companies/${companyId}/lloura/leads/discover`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async importLlouraLeadsCsv(
    companyId: string,
    data: { csvText: string; listName?: string }
  ): Promise<{ imported: number; skippedDuplicates: number; verifiedEmails: number; listName: string }> {
    return request(`/companies/${companyId}/lloura/leads/import-csv`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateLlouraLead(
    companyId: string,
    leadId: string,
    data: {
      saved?: boolean;
      notes?: string;
      contactName?: string;
      contactRole?: string;
      email?: string;
      phone?: string;
      location?: string;
      leadStatus?: string;
      tags?: string[];
      listNames?: string[];
    }
  ): Promise<{ lead: any }> {
    return request(`/companies/${companyId}/lloura/leads/${leadId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async launchLlouraLeadOutreach(
    companyId: string,
    data: { leadIds: string[]; senderName?: string; campaignName?: string }
  ): Promise<{ approval: any; recipientCount: number; skippedNoEmail: number; skippedSuppressed?: number }> {
    return request(`/companies/${companyId}/lloura/leads/outreach`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getLlouraSavedSearches(companyId: string): Promise<{ searches: any[] }> {
    return request(`/companies/${companyId}/lloura/saved-searches`);
  },

  async saveLlouraSearch(
    companyId: string,
    data: { name?: string; query: string; location?: string; platforms?: string[]; structuredFilters?: any; lastResultCount?: number }
  ): Promise<{ search: any }> {
    return request(`/companies/${companyId}/lloura/saved-searches`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async deleteLlouraSavedSearch(companyId: string, searchId: string): Promise<{ deleted: boolean }> {
    return request(`/companies/${companyId}/lloura/saved-searches/${searchId}`, { method: "DELETE" });
  },

  async getLlouraOutreachSummary(companyId: string): Promise<{ campaigns: any[]; metrics: any; suppressed: any[] }> {
    return request(`/companies/${companyId}/lloura/outreach/summary`);
  },

  async runLlouraDueFollowUps(companyId: string): Promise<{ sentCount: number; skippedCount: number }> {
    return request(`/companies/${companyId}/lloura/outreach/follow-ups/run`, { method: "POST", body: JSON.stringify({}) });
  },

  async addLlouraSuppression(companyId: string, email: string, reason?: string): Promise<{ entry: any }> {
    return request(`/companies/${companyId}/lloura/outreach/suppression`, {
      method: "POST",
      body: JSON.stringify({ email, reason }),
    });
  },

  async removeLlouraSuppression(companyId: string, entryId: string): Promise<{ deleted: boolean }> {
    return request(`/companies/${companyId}/lloura/outreach/suppression/${entryId}`, { method: "DELETE" });
  },

  async getLlouraUsage(companyId: string): Promise<any> {
    return request(`/companies/${companyId}/lloura/usage`);
  },

  // Division 2: Customer Acquisition
  async getLlouraVoiceCalls(companyId: string): Promise<{ calls: any[] }> {
    return request(`/companies/${companyId}/lloura/acquisition/calls`);
  },

  async generateLlouraLinkedInSequence(companyId: string, prospectId: string): Promise<{ prospect: any; linkedinSequence: any }> {
    return request(`/companies/${companyId}/lloura/acquisition/linkedin-sequence`, {
      method: "POST",
      body: JSON.stringify({ prospectId }),
    });
  },

  async prepareLlouraVoiceCall(
    companyId: string,
    data: {
      prospectId?: string;
      campaignId?: string;
      companyName: string;
      contactName?: string;
      phoneNumber: string;
      objective?: string;
    }
  ): Promise<{ voiceCall: any; approval: any }> {
    return request(`/companies/${companyId}/lloura/acquisition/calls/prepare`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async executeLlouraVoiceCall(companyId: string, callId: string): Promise<{ call: any }> {
    return request(`/companies/${companyId}/lloura/acquisition/calls/${callId}/execute`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async requestLlouraOutreachApproval(
    companyId: string,
    data: { campaignId: string; prospectIds?: string[] }
  ): Promise<{ approval: any; recipientCount: number }> {
    return request(`/companies/${companyId}/lloura/acquisition/outreach/request-approval`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async scheduleLlouraMeeting(
    companyId: string,
    data: {
      title: string;
      contactName: string;
      contactEmail?: string;
      companyName?: string;
      startTime: string;
      durationMinutes?: number;
      dealId?: string;
    }
  ): Promise<{ deal: any; calendarLink: string; startTime: string; endTime: string }> {
    return request(`/companies/${companyId}/lloura/acquisition/meetings`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Division 3: Sales & Conversion
  async getLlouraSalesOverview(companyId: string): Promise<{ conversations: any[]; deals: any[]; quotes: any[] }> {
    return request(`/companies/${companyId}/lloura/sales/overview`);
  },

  async ingestLlouraInboundMessage(
    companyId: string,
    data: {
      channel: "WHATSAPP" | "EMAIL" | "WEBSITE";
      contactName: string;
      contactEmail?: string;
      contactPhone?: string;
      companyName?: string;
      message: string;
      segment?: "NEW" | "QUALIFIED" | "HOT" | "CUSTOMER" | "DORMANT";
    }
  ): Promise<{ conversation: any }> {
    return request(`/companies/${companyId}/lloura/sales/inbox/inbound`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async syncLlouraGmailInbox(companyId: string): Promise<{ synced: number; scanned: number }> {
    return request(`/companies/${companyId}/lloura/sales/inbox/sync-gmail`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async draftLlouraAiReply(companyId: string, conversationId: string): Promise<{ conversation: any }> {
    return request(`/companies/${companyId}/lloura/sales/inbox/${conversationId}/draft-ai`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async sendLlouraConversationReply(
    companyId: string,
    conversationId: string,
    data: { text: string; sender?: "OWNER" | "AI"; subject?: string }
  ): Promise<{ conversation: any; deliveryStatus: string; externalId?: string }> {
    return request(`/companies/${companyId}/lloura/sales/inbox/${conversationId}/reply`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateLlouraConversation(
    companyId: string,
    conversationId: string,
    data: { segment?: string; status?: string }
  ): Promise<{ conversation: any }> {
    return request(`/companies/${companyId}/lloura/sales/inbox/${conversationId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async createLlouraDeal(
    companyId: string,
    data: {
      title: string;
      contactName?: string;
      contactEmail?: string;
      contactPhone?: string;
      companyName?: string;
      stage?: string;
      value?: number;
      currency?: string;
      source?: string;
      nextStep?: string;
    }
  ): Promise<{ deal: any }> {
    return request(`/companies/${companyId}/lloura/sales/deals`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateLlouraDeal(
    companyId: string,
    dealId: string,
    data: { title?: string; value?: number; stage?: string; nextStep?: string }
  ): Promise<{ deal: any }> {
    return request(`/companies/${companyId}/lloura/sales/deals/${dealId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async generateLlouraQuote(
    companyId: string,
    data: {
      dealId?: string;
      clientName: string;
      clientEmail?: string;
      clientCompany?: string;
      title?: string;
      scopeNotes: string;
      discountPercent?: number;
      taxPercent?: number;
      currency?: string;
    }
  ): Promise<{ quote: any; approval: any }> {
    return request(`/companies/${companyId}/lloura/sales/quotes`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async recordLlouraQuotePayment(
    companyId: string,
    quoteId: string,
    data: { paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE"; paidAmount?: number; paymentReference?: string }
  ): Promise<{ quote: any }> {
    return request(`/companies/${companyId}/lloura/sales/quotes/${quoteId}/payment`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async createLlouraReactivationCampaign(
    companyId: string,
    data: { segment?: string; offerNotes?: string }
  ): Promise<{ approval: any; targetCount: number; subject: string; body: string }> {
    return request(`/companies/${companyId}/lloura/sales/reactivation`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Explee-Style 6-Stage Autonomous Website-to-Outreach Pipeline
  async autoSetupStage1Research(
    companyId: string,
    data: { websiteUrl: string; country?: string; businessName?: string }
  ): Promise<{ profile: any }> {
    return request(`/companies/${companyId}/lloura/auto-setup/stage-1-research`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async autoSetupStage2Competitors(companyId: string): Promise<{ competitors: any[] }> {
    return request(`/companies/${companyId}/lloura/auto-setup/stage-2-competitors`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async autoSetupStage3Campaigns(
    companyId: string,
    data?: { customSegmentPrompt?: string }
  ): Promise<{ campaign: any; segments: any[] }> {
    return request(`/companies/${companyId}/lloura/auto-setup/stage-3-campaigns`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async autoSetupStage4Customers(
    companyId: string,
    data: { campaignId?: string; segmentName?: string; icpQuery: string; maxLeads?: number }
  ): Promise<{ campaignId: string; prospects: any[]; stats?: any }> {
    return request(`/companies/${companyId}/lloura/auto-setup/stage-4-customers`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async autoSetupStage5Emails(
    companyId: string,
    data: { campaignId: string; senderName?: string }
  ): Promise<{ campaignId: string; prospects: any[]; stats?: any }> {
    return request(`/companies/${companyId}/lloura/auto-setup/stage-5-emails`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async autoSetupLaunchOutreach(
    companyId: string,
    data: { campaignId: string; prospectIds?: string[] }
  ): Promise<{ approval: any; recipientCount: number }> {
    return request(`/companies/${companyId}/lloura/auto-setup/launch`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Human-in-the-Loop Approvals, Onboarding, Ask Lloura, Automations, Analytics
  async analyzeLlouraOnboardingWebsite(
    companyId: string,
    data: { websiteUrl: string; businessName?: string; industry?: string; location?: string }
  ): Promise<{
    websiteAnalyzed: boolean;
    pageTitle: string;
    businessCategory: string;
    productsAndServices: string;
    idealCustomerProfile: string;
    targetAudience: string;
    brandVoice: string;
  }> {
    return request(`/companies/${companyId}/lloura/onboarding/analyze-website`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async completeLlouraOnboarding(
    companyId: string,
    data: {
      businessName: string;
      websiteUrl?: string;
      location?: string;
      industry?: string;
      businessCategory?: string;
      productsAndServices?: string;
      idealCustomerProfile?: string;
      targetAudience?: string;
      goals?: string[];
      connectedChannels?: Record<string, boolean>;
      approvalPreferences?: {
        leadResearch: "AUTO" | "APPROVAL";
        contentGeneration: "AUTO_DRAFT_APPROVE_PUBLISH" | "APPROVAL";
        coldOutreach: "AUTO" | "APPROVAL";
        customerResponses: "AUTO" | "APPROVAL";
        followUps: "AUTO" | "APPROVAL";
      };
    }
  ): Promise<{ company: any; preferences: any }> {
    return request(`/companies/${companyId}/lloura/onboarding/complete`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async askLloura(
    companyId: string,
    prompt: string,
    pageContext?: string
  ): Promise<{
    reply: string;
    actionTaken: string | null;
    approvalCreated: { id: string; actionName: string } | null;
    suggestedLink: { label: string; href: string } | null;
  }> {
    return request(`/companies/${companyId}/lloura/ask`, {
      method: "POST",
      body: JSON.stringify({ prompt, pageContext }),
    });
  },

  async updateLlouraApprovalDraft(
    companyId: string,
    approvalId: string,
    editedParams: Record<string, any>
  ): Promise<{ approval: any }> {
    return request(`/companies/${companyId}/lloura/approvals/${approvalId}`, {
      method: "PATCH",
      body: JSON.stringify({ editedParams }),
    });
  },

  async resolveLlouraApproval(
    companyId: string,
    approvalId: string,
    decision: "APPROVED" | "REJECTED",
    note?: string,
    editedParams?: Record<string, any>
  ): Promise<{ approval: any; executionResult: any }> {
    return request(`/companies/${companyId}/lloura/approvals/${approvalId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ decision, note, editedParams }),
    });
  },

  async getLlouraAutomations(companyId: string): Promise<{ rules: any[] }> {
    return request(`/companies/${companyId}/lloura/automations`);
  },

  async updateLlouraAutomation(
    companyId: string,
    ruleId: string,
    data: { enabled?: boolean; executionMode?: "AUTO" | "APPROVAL" }
  ): Promise<{ rule: any }> {
    return request(`/companies/${companyId}/lloura/automations/${ruleId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async runLlouraAutomation(companyId: string, ruleId: string): Promise<{ rule: any; result: any }> {
    return request(`/companies/${companyId}/lloura/automations/${ruleId}/run`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async getLlouraAnalytics(companyId: string): Promise<any> {
    return request(`/companies/${companyId}/lloura/analytics`);
  },
};

export interface Channel {
  id: string;
  companyId: string;
  teamId?: { id: string; name: string } | string;
  name: string;
  type: "TEAM" | "DIRECT" | "CROSS_TEAM";
  topic?: string;
  members?: AIEmployee[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ChannelMessage {
  id: string;
  companyId: string;
  channelId: string;
  /** Populated AIEmployee object — only present for CLONE / SYSTEM messages. */
  senderId?: AIEmployee;
  /** Explicit sender discriminator — never infer identity from content strings. */
  senderType: "HUMAN" | "CLONE" | "SYSTEM";
  /** Display name of the human sender — only present when senderType === "HUMAN". */
  humanSenderName?: string;
  content: string;
  messageType: "DISCUSSION" | "TASK_REQUEST" | "DELEGATION" | "DECISION" | "STATUS_UPDATE";
  mentions?: AIEmployee[];
  taskId?: Task;
  parentMessageId?: string;
  createdAt: string;
}

export interface WorkflowStep {
  id: string;
  workflowId: string;
  stepOrder: number;
  employeeId?: string;
  actionType: "FETCH_CONTEXT" | "PLAN" | "EXECUTE_TOOL" | "HUMAN_APPROVAL" | "NOTIFY_SLACK" | "SEND_EMAIL";
  configJson?: string;
  status?: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED" | "WAITING_FOR_APPROVAL";
}

export interface Workflow {
  id: string;
  companyId: string;
  name: string;
  description?: string;
  triggerType: "EMAIL" | "GITHUB_ISSUE" | "LINEAR_ISSUE" | "SLACK_MESSAGE" | "SCHEDULE" | "WEBHOOK" | "MANUAL";
  isActive: boolean;
  lastRunAt?: string;
  runCount?: number;
  canvasJson?: Record<string, unknown>;
  steps?: WorkflowStep[];
  createdAt?: string;
  updatedAt?: string;
}
