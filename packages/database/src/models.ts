import mongoose, { Schema, Document } from "mongoose";

// Enums
export enum Role {
  OWNER = "OWNER",
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
}

export enum EmployeeStatus {
  IDLE = "IDLE",
  WORKING = "WORKING",
  ACTIVE = "ACTIVE",
  PAUSED = "PAUSED",
}

export enum TaskStatus {
  BACKLOG = "BACKLOG",
  PLANNED = "PLANNED",
  PENDING = "PENDING",
  IN_PROGRESS = "IN_PROGRESS",
  BLOCKED = "BLOCKED",
  WAITING_FOR_APPROVAL = "WAITING_FOR_APPROVAL",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

export enum TaskPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export enum RiskLevel {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

export enum ApprovalStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

// 1. User
const UserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true },
    isEmailVerified: { type: Boolean, default: false },
    avatarUrl: { type: String },
  },
  { timestamps: true }
);

// 2. Company
const CompanySchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    companySize: { type: String },
    companyType: { type: String },
    logoUrl: { type: String },
    websiteUrl: { type: String },
    emailDomain: { type: String },
    githubRepo: { type: String },
    googleWorkspaceEmail: { type: String },
    productDescription: { type: String },
    businessStage: { type: String },
    goals: [{ type: String }],
    challenges: [{ type: String }],
    operationalContext: { type: Schema.Types.Mixed, default: {} },
    onboardingCompleted: { type: Boolean, default: false },
    /** Guided Nora onboarding progress: workspace | connect | discover | report | team | permissions | plan | complete */
    onboardingStep: { type: String, default: "workspace" },
    onboardingDraft: { type: Schema.Types.Mixed, default: {} },
    discoveryStatus: {
      type: String,
      enum: ["NOT_STARTED", "RUNNING", "PARTIAL", "COMPLETED", "FAILED"],
      default: "NOT_STARTED",
    },
    lastDiscoveryAt: { type: Date },
    autonomyMode: {
      type: String,
      enum: ["OFF", "COPILOT", "AUTOPILOT"],
      default: "COPILOT",
    },
    autonomyIntervalMinutes: { type: Number, default: 30 },
    lastAutonomyRunAt: { type: Date },
    // Lloura SMB Core Business Brain & Human-in-the-Loop Policy
    location: { type: String, default: "" },
    industry: { type: String, default: "" },
    businessCategory: { type: String, default: "" },
    idealCustomerProfile: { type: String, default: "" },
    targetAudience: { type: String, default: "" },
    brandVoice: { type: String, default: "Clear, helpful, confident, and consultative" },
    targetMarket: { type: String, default: "" },
    pricingNotes: { type: String, default: "" },
    bookingUrl: { type: String, default: "" },
    salesProcess: { type: String, default: "" },
    approvalPreferences: { type: Schema.Types.Mixed, default: {} },
    connectedChannels: { type: Schema.Types.Mixed, default: {} },
    automationRules: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// 3. Membership
const MembershipSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    role: { type: String, enum: Object.values(Role), default: Role.MEMBER },
  },
  { timestamps: true }
);
MembershipSchema.index({ userId: 1, companyId: 1 }, { unique: true });

// 4. Team
const TeamSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    leadEmployeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    name: { type: String, required: true },
    description: { type: String },
    instructions: { type: String },
    templateKey: { type: String },
    reportingLines: { type: Schema.Types.Mixed },
    suggestedIntegrations: [{ type: String }],
    piaProfile: { type: Schema.Types.Mixed },
    commonEvents: [{ type: String }],
  },
  { timestamps: true }
);

// 5. ConnectedAccount
const ConnectedAccountSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    provider: { type: String, required: true },
    accountName: { type: String, required: true },
    accountEmail: { type: String },
    encryptedToken: { type: String, required: true },
    refreshToken: { type: String },
    scopes: { type: String },
    grantedScopes: [{ type: String }],
    permissionLevel: {
      type: String,
      enum: ["READ_ONLY", "READ_WRITE", "EXECUTE"],
      default: "READ_ONLY",
    },
    status: { type: String, default: "CONNECTED" },
    operationalScope: { type: String },
    lastSyncAt: { type: Date },
    lastSyncStatus: {
      type: String,
      enum: ["NEVER", "SYNCING", "OK", "FAILED"],
      default: "NEVER",
    },
    validatedAt: { type: Date },
    lastError: { type: String },
  },
  { timestamps: true }
);

// 6. AIEmployee
const AIEmployeeSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team" },
    name: { type: String, required: true },
    role: { type: String, required: true },
    workEmail: { type: String },
    department: { type: String },
    managerId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    reportingToRole: { type: String },
    avatarUrl: { type: String },
    shortDescription: { type: String },
    personality: { type: String },
    systemInstructions: { type: String },
    responsibilities: [{ type: String }],
    goals: [{ type: String }],
    knowledgeScopes: [{ type: String }],
    allowedIntegrations: [{ type: String }],
    piat: { type: Schema.Types.Mixed, default: {} },
    solanaWallet: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: Object.values(EmployeeStatus), default: EmployeeStatus.ACTIVE },
    llmProvider: { type: String, default: "mistral" },
    llmModel: { type: String, default: "mistral-large-latest" },
    maxMonthlySpend: { type: Number, default: 500.0 },
    currentSpend: { type: Number, default: 0.0 },
    permissions: [
      {
        toolName: String,
        requiresApproval: Boolean,
        writeAccess: Boolean,
        category: {
          type: String,
          enum: ["READ", "WRITE", "EXECUTE", "FINANCIAL", "APPROVAL_REQUIRED"],
          default: "READ",
        },
      },
    ],
  },
  { timestamps: true }
);

// 6b. Project
const ProjectSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    name: { type: String, required: true },
    description: { type: String },
    repository: { type: String },
    status: { type: String, default: "ACTIVE" },
  },
  { timestamps: true }
);

// 7. Task
const TaskSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    teamId: { type: Schema.Types.ObjectId, ref: "Team" },
    assignedEmployeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    ownerType: { type: String, enum: ["CLONE", "HUMAN"], default: "CLONE" },
    humanOwnerName: { type: String },
    title: { type: String, required: true },
    description: { type: String },
    naturalPrompt: { type: String },
    status: { type: String, enum: Object.values(TaskStatus), default: TaskStatus.PENDING },
    priority: { type: String, enum: Object.values(TaskPriority), default: TaskPriority.MEDIUM },
    approvalRequired: { type: Boolean, default: false },
    dueDate: { type: Date },
    // Execution tracking — populated when a Clone runs the task
    executionLog: [
      {
        stepIndex: Number,
        state: String,
        timestamp: Date,
        details: String,
        toolCall: Schema.Types.Mixed,
      },
    ],
    result: { type: String },
    error: { type: String },
    tokenUsage: { type: Number, default: 0 },
    runCount: { type: Number, default: 0 },
    startedAt: { type: Date },
    completedAt: { type: Date },
    /** Evidence / plan metadata from onboarding or Nora */
    evidence: { type: Schema.Types.Mixed, default: {} },
    dependencies: [{ type: String }],
    requiredIntegrations: [{ type: String }],
    requiredPermissions: [{ type: String }],
    expectedOutcome: { type: String },
    sourceRecommendationId: { type: String },
    runtimeExecutionId: { type: String },
    verifiedAt: { type: Date },
    verificationEvidence: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

// 8. ApprovalRequest
const ApprovalRequestSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    taskId: { type: Schema.Types.ObjectId, ref: "Task" },
    actionName: { type: String, required: true },
    toolName: { type: String, required: true },
    proposedParams: { type: String },
    riskLevel: { type: String, enum: Object.values(RiskLevel), default: RiskLevel.MEDIUM },
    riskReason: { type: String },
    status: { type: String, enum: Object.values(ApprovalStatus), default: ApprovalStatus.PENDING },
  },
  { timestamps: true }
);

// 9. EmployeeMemory
const EmployeeMemorySchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    scope: { type: String, default: "COMPANY" },
    key: { type: String, required: true },
    content: { type: String, required: true },
    confidence: { type: Number, default: 1.0 },
    source: { type: String },
    vectorEmbedding: [Number],
  },
  { timestamps: true }
);

// 10. ActivityLog
const ActivityLogSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    executionId: { type: String, default: null, index: true },
    eventId: { type: String, default: null, index: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    resource: { type: String },
    status: { type: String, default: "COMPLETED" },
    evidence: { type: String, default: null },
    details: { type: String },
  },
  { timestamps: true }
);

// 11. Channel
const ChannelSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    teamId: { type: Schema.Types.ObjectId, ref: "Team" },
    name: { type: String, required: true },
    type: { type: String, enum: ["TEAM", "DIRECT", "CROSS_TEAM"], default: "TEAM" },
    topic: { type: String },
    members: [{ type: Schema.Types.ObjectId, ref: "AIEmployee" }],
  },
  { timestamps: true }
);

// 12. ChannelMessage
const ChannelMessageSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    // senderId always references the AIEmployee who sent or responded.
    // For HUMAN messages senderId is omitted/null; identity comes from senderType + humanSenderName.
    senderId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    // Explicit sender type — never infer from content strings.
    senderType: { type: String, enum: ["HUMAN", "CLONE", "SYSTEM"], default: "CLONE" },
    // For HUMAN messages: the logged-in user's display name (stored at send time).
    humanSenderName: { type: String },
    content: { type: String, required: true },
    messageType: { type: String, enum: ["DISCUSSION", "TASK_REQUEST", "DELEGATION", "DECISION", "STATUS_UPDATE"], default: "DISCUSSION" },
    mentions: [{ type: Schema.Types.ObjectId, ref: "AIEmployee" }],
    taskId: { type: Schema.Types.ObjectId, ref: "Task" },
    parentMessageId: { type: Schema.Types.ObjectId, ref: "ChannelMessage" },
    attachments: [
      {
        fileName: String,
        fileUrl: String,
        fileType: String,
      },
    ],
  },
  { timestamps: true }
);

// 13. OAuthState
const OAuthStateSchema = new Schema(
  {
    stateToken: { type: String, required: true, unique: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    provider: { type: String, required: true },
    redirectUri: { type: String, required: true },
    returnTo: { type: String },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// 14. AuditLog
const AuditLogSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    ipAddress: { type: String },
    requestId: { type: String },
    result: { type: String, default: "SUCCESS" },
    metadata: { type: String },
  },
  { timestamps: true }
);

// 15. Conversation
const ConversationSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    title: { type: String, required: true, default: "New Conversation" },
  },
  { timestamps: true }
);

// 16. ConversationMessage
const ConversationMessageSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: String, enum: ["user", "ai"], required: true },
    text: { type: String, required: true },
    time: { type: String },
    model: { type: String },
    contextUsed: [{ type: String }],
    approvalRequired: { type: Schema.Types.Mixed },
    actionExecuted: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

// ─── Runtime Engine Enums ────────────────────────────────────────────────────

export enum TriggerType {
  EVENT = "EVENT",
  CRON = "CRON",
  INTERVAL = "INTERVAL",
  DEADLINE = "DEADLINE",
  CONDITION = "CONDITION",
  MANUAL = "MANUAL",
}

export enum RuntimeExecutionStatus {
  QUEUED = "QUEUED",
  PLANNING = "PLANNING",
  WAITING_FOR_AUTHORITY = "WAITING_FOR_AUTHORITY",
  WAITING_FOR_APPROVAL = "WAITING_FOR_APPROVAL",
  EXECUTING = "EXECUTING",
  VERIFYING = "VERIFYING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

export enum CommitmentStatus {
  OPEN = "OPEN",
  IN_PROGRESS = "IN_PROGRESS",
  BLOCKED = "BLOCKED",
  COMPLETED = "COMPLETED",
  OVERDUE = "OVERDUE",
  CANCELLED = "CANCELLED",
}

export enum EscalationSeverity {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

export enum EscalationStatus {
  OPEN = "OPEN",
  ACKNOWLEDGED = "ACKNOWLEDGED",
  RESOLVED = "RESOLVED",
  ESCALATED = "ESCALATED",
}

// ─── 17. RuntimeEvent ────────────────────────────────────────────────────────
// Inbound events from integrations or internal signals
const RuntimeEventSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    source: { type: String, required: true },           // "sentry", "github", "linear", "manual", etc.
    eventType: { type: String, required: true },         // "incident.created", "pr.opened", etc.
    payload: { type: Schema.Types.Mixed, default: {} },
    deduplicationKey: { type: String },                  // prevents double-processing
    processedAt: { type: Date },
  },
  { timestamps: true }
);
RuntimeEventSchema.index({ companyId: 1, createdAt: -1 });
RuntimeEventSchema.index({ deduplicationKey: 1 }, { sparse: true, unique: true });

// ─── 18. RuntimeTrigger ──────────────────────────────────────────────────────
// Compiled trigger rules for a Clone — generated by RuntimeCompiler
const RuntimeTriggerSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    name: { type: String, required: true },
    description: { type: String },
    triggerType: {
      type: String,
      enum: Object.values(TriggerType),
      required: true,
    },
    source: { type: String },               // integration provider, e.g. "sentry"
    eventType: { type: String },            // e.g. "incident.created"
    schedule: { type: String },             // cron expression or ISO interval
    condition: { type: Schema.Types.Mixed },
    enabled: { type: Boolean, default: true },
    priority: { type: Number, default: 5 }, // 1=highest, 10=lowest
  },
  { timestamps: true }
);
RuntimeTriggerSchema.index({ companyId: 1, cloneId: 1 });
RuntimeTriggerSchema.index({ companyId: 1, source: 1, eventType: 1 });

// ─── 19. RuntimeAction ───────────────────────────────────────────────────────
// Available actions for a Clone, derived from integrations + permissions
const RuntimeActionSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    name: { type: String, required: true },
    description: { type: String },
    actionType: { type: String },         // "integration", "delegation", "approval_request", "memory", etc.
    toolName: { type: String, required: true },
    riskLevel: { type: String, enum: Object.values(RiskLevel), default: RiskLevel.LOW },
    requiresApproval: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);
RuntimeActionSchema.index({ companyId: 1, cloneId: 1 });

// ─── 20. RuntimeExecution ────────────────────────────────────────────────────
// A single execution lifecycle — from trigger to completion
const RuntimeExecutionSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    triggerId: { type: Schema.Types.ObjectId, ref: "RuntimeTrigger" },
    actionId: { type: Schema.Types.ObjectId, ref: "RuntimeAction" },
    status: {
      type: String,
      enum: Object.values(RuntimeExecutionStatus),
      default: RuntimeExecutionStatus.QUEUED,
    },
    triggerSource: { type: String },      // "sentry.incident.created", "cron:0 8 * * 1-5", "manual", etc.
    input: { type: Schema.Types.Mixed },
    plan: { type: Schema.Types.Mixed },   // LLM-generated execution plan
    result: { type: Schema.Types.Mixed },
    error: { type: String },
    stepLog: [
      {
        step: Number,
        state: String,
        timestamp: Date,
        details: String,
        toolCall: Schema.Types.Mixed,
      },
    ],
    delegatedTo: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);
RuntimeExecutionSchema.index({ companyId: 1, cloneId: 1, createdAt: -1 });
RuntimeExecutionSchema.index({ companyId: 1, status: 1 });

// ─── 21. RuntimeSchedule ─────────────────────────────────────────────────────
// Persistent schedules for Clones — CRON, INTERVAL, DEADLINE, ONE_TIME
const RuntimeScheduleSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    name: { type: String, required: true },
    triggerType: {
      type: String,
      enum: Object.values(TriggerType),
      default: TriggerType.CRON,
    },
    cronExpression: { type: String },     // for CRON triggers
    intervalMs: { type: Number },         // for INTERVAL triggers
    timezone: { type: String, default: "UTC" },
    taskType: { type: String },           // e.g. "daily_briefing", "commitment_check"
    taskPayload: { type: Schema.Types.Mixed },
    enabled: { type: Boolean, default: true },
    nextRunAt: { type: Date },
    lastRunAt: { type: Date },
    lastRunStatus: { type: String },
  },
  { timestamps: true }
);
RuntimeScheduleSchema.index({ companyId: 1, cloneId: 1 });
RuntimeScheduleSchema.index({ enabled: 1, nextRunAt: 1 });

// ─── 22. RuntimeCommitment ───────────────────────────────────────────────────
// Promises/obligations a Clone has made — tracked by CommitmentMonitor
const RuntimeCommitmentSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    title: { type: String, required: true },
    description: { type: String },
    source: { type: String },              // "execution", "delegation", "channel_message", "manual"
    sourceId: { type: String },            // executionId or messageId that created it
    ownerCloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    dueAt: { type: Date },
    status: {
      type: String,
      enum: Object.values(CommitmentStatus),
      default: CommitmentStatus.OPEN,
    },
    priority: { type: String, enum: Object.values(TaskPriority), default: TaskPriority.MEDIUM },
    reminderSentAt: { type: Date },
    escalatedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);
RuntimeCommitmentSchema.index({ companyId: 1, cloneId: 1, status: 1 });
RuntimeCommitmentSchema.index({ status: 1, dueAt: 1 });

// ─── 23. RuntimeEscalation ───────────────────────────────────────────────────
// Escalation records — when a Clone cannot proceed and needs human/lead attention
const RuntimeEscalationSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    executionId: { type: Schema.Types.ObjectId, ref: "RuntimeExecution" },
    commitmentId: { type: Schema.Types.ObjectId, ref: "RuntimeCommitment" },
    reason: { type: String, required: true },
    severity: {
      type: String,
      enum: Object.values(EscalationSeverity),
      default: EscalationSeverity.MEDIUM,
    },
    targetType: { type: String, enum: ["CLONE", "HUMAN", "TEAM_LEAD"], required: true },
    targetId: { type: String, required: true }, // cloneId, userId, or teamId
    status: {
      type: String,
      enum: Object.values(EscalationStatus),
      default: EscalationStatus.OPEN,
    },
    resolvedAt: { type: Date },
    resolvedBy: { type: String },
    notes: { type: String },
  },
  { timestamps: true }
);
RuntimeEscalationSchema.index({ companyId: 1, status: 1 });
RuntimeEscalationSchema.index({ companyId: 1, cloneId: 1, createdAt: -1 });

// ─── 24. CompiledRuntimeState ─────────────────────────────────────────────────
// Cached output of RuntimeCompiler.compileRuntime() — updated when Clone config changes
const CompiledRuntimeStateSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true, unique: true },
    relevantEvents: [String],
    availableActions: [String],
    approvalRequirements: [String],
    delegationTargets: [
      {
        employeeId: String,
        reason: String,
      },
    ],
    scheduleNames: [String],
    compiledAt: { type: Date, required: true },
    connectedProviders: [String],
  },
  { timestamps: true }
);
CompiledRuntimeStateSchema.index({ companyId: 1 });

// ─── 25. Workflow ─────────────────────────────────────────────────────────────
const WorkflowSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    name: { type: String, required: true },
    description: { type: String },
    triggerType: {
      type: String,
      enum: ["EMAIL", "GITHUB_ISSUE", "LINEAR_ISSUE", "SLACK_MESSAGE", "SCHEDULE", "WEBHOOK", "MANUAL"],
      default: "MANUAL",
    },
    isActive: { type: Boolean, default: true },
    lastRunAt: { type: Date },
    runCount: { type: Number, default: 0 },
    // Canvas layout serialised as JSON (nodes + edges from React Flow)
    canvasJson: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);
WorkflowSchema.index({ companyId: 1, createdAt: -1 });

// ─── 26. WorkflowStep ─────────────────────────────────────────────────────────
const WorkflowStepSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    workflowId: { type: Schema.Types.ObjectId, ref: "Workflow", required: true },
    stepOrder: { type: Number, required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    actionType: {
      type: String,
      enum: ["FETCH_CONTEXT", "PLAN", "EXECUTE_TOOL", "HUMAN_APPROVAL", "NOTIFY_SLACK", "SEND_EMAIL"],
      required: true,
    },
    configJson: { type: String },
    status: { type: String, enum: ["PENDING", "RUNNING", "COMPLETED", "FAILED", "SKIPPED"], default: "PENDING" },
  },
  { timestamps: true }
);
WorkflowStepSchema.index({ workflowId: 1, stepOrder: 1 });

// ─── 27. SolanaTransaction ────────────────────────────────────────────────────
const SolanaTransactionSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    cloneId: { type: Schema.Types.ObjectId, ref: "AIEmployee", required: true },
    txHash: { type: String, required: true },
    type: {
      type: String,
      enum: ["TRANSFER", "EXPENSE", "BUDGET_RECEIPT", "PAYROLL", "STAKING", "SWAP"],
      default: "TRANSFER",
    },
    recipient: { type: String, required: true },
    amountSol: { type: Number, required: true },
    tokenSymbol: { type: String, default: "SOL" },
    purpose: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "EXECUTED", "REJECTED"],
      default: "EXECUTED",
    },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    executedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
SolanaTransactionSchema.index({ companyId: 1, cloneId: 1, createdAt: -1 });

// ─── Product Discovery & Company Knowledge (Nora onboarding) ─────────────────

const DiscoveryRunSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    initiatedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: ["QUEUED", "RUNNING", "PARTIAL", "COMPLETED", "FAILED", "CANCELLED"],
      default: "QUEUED",
    },
    sources: [{ type: String }],
    progress: {
      totalSteps: { type: Number, default: 0 },
      completedSteps: { type: Number, default: 0 },
      currentStep: { type: String, default: "" },
      percent: { type: Number, default: 0 },
    },
    sourceResults: [
      {
        provider: String,
        status: { type: String, enum: ["PENDING", "OK", "SKIPPED", "FAILED"], default: "PENDING" },
        documentsFound: { type: Number, default: 0 },
        error: String,
        retrievedAt: Date,
      },
    ],
    error: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);
DiscoveryRunSchema.index({ companyId: 1, createdAt: -1 });
DiscoveryRunSchema.index({ companyId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

const SourceDocumentSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    discoveryRunId: { type: Schema.Types.ObjectId, ref: "DiscoveryRun" },
    provider: { type: String, required: true },
    externalId: { type: String },
    title: { type: String },
    url: { type: String },
    path: { type: String },
    contentType: { type: String, default: "text" },
    content: { type: String },
    contentHash: { type: String },
    knowledgeDomain: { type: String, default: "general" },
    metadata: { type: Schema.Types.Mixed, default: {} },
    retrievedAt: { type: Date, default: Date.now },
    sourceVersion: { type: String },
  },
  { timestamps: true }
);
SourceDocumentSchema.index({ companyId: 1, provider: 1, contentHash: 1 });
SourceDocumentSchema.index({ companyId: 1, externalId: 1 });

const KnowledgeChunkSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    sourceDocumentId: { type: Schema.Types.ObjectId, ref: "SourceDocument", required: true },
    chunkIndex: { type: Number, default: 0 },
    text: { type: String, required: true },
    embedding: [{ type: Number }],
    keywords: [{ type: String }],
    knowledgeDomain: { type: String, default: "general" },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
KnowledgeChunkSchema.index({ companyId: 1, sourceDocumentId: 1, chunkIndex: 1 });

const CompanyFactSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    key: { type: String, required: true },
    content: { type: String, required: true },
    kind: {
      type: String,
      enum: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "UNKNOWN"],
      default: "INFERENCE",
    },
    confidence: { type: Number, default: 0.5 },
    knowledgeDomain: { type: String, default: "general" },
    sourceVersion: { type: String },
    evidence: [
      {
        sourceDocumentId: String,
        url: String,
        path: String,
        retrievedAt: Date,
        excerpt: String,
        sourceVersion: String,
      },
    ],
    lastVerifiedAt: { type: Date },
  },
  { timestamps: true }
);
CompanyFactSchema.index({ companyId: 1, key: 1 }, { unique: true });

const ProductFindingSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    discoveryRunId: { type: Schema.Types.ObjectId, ref: "DiscoveryRun" },
    category: {
      type: String,
      enum: ["ARCHITECTURE", "ACTIVITY", "BUG", "RISK", "OPPORTUNITY", "GAP", "INSIGHT"],
      default: "INSIGHT",
    },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    kind: {
      type: String,
      enum: ["VERIFIED", "INFERENCE", "HYPOTHESIS", "PROPOSED_ACTION", "UNKNOWN"],
      default: "INFERENCE",
    },
    confidence: { type: Number, default: 0.5 },
    evidence: [
      {
        sourceDocumentId: String,
        url: String,
        path: String,
        retrievedAt: Date,
        excerpt: String,
        sourceVersion: String,
      },
    ],
    suggestedOwnerRole: { type: String },
    dependencies: [{ type: String }],
    requiredIntegrations: [{ type: String }],
    requiredPermissions: [{ type: String }],
    approvalRequired: { type: Boolean, default: false },
    expectedOutcome: { type: String },
    lastVerifiedAt: { type: Date },
    status: {
      type: String,
      enum: ["OPEN", "APPROVED", "REJECTED", "REPRIORITIZED", "CONVERTED"],
      default: "OPEN",
    },
    priority: { type: Number, default: 50 },
  },
  { timestamps: true }
);
ProductFindingSchema.index({ companyId: 1, status: 1, priority: 1 });

const IntelligenceReportSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    discoveryRunId: { type: Schema.Types.ObjectId, ref: "DiscoveryRun" },
    status: {
      type: String,
      enum: ["DRAFT", "READY", "APPROVED", "SUPERSEDED"],
      default: "DRAFT",
    },
    productSummary: { type: String },
    architectureSummary: { type: String },
    activitySummary: { type: String },
    limitations: [{ type: String }],
    sections: { type: Schema.Types.Mixed, default: {} },
    findingIds: [{ type: Schema.Types.ObjectId, ref: "ProductFinding" }],
    recommendationIds: [{ type: Schema.Types.ObjectId, ref: "ProductFinding" }],
    generatedAt: { type: Date },
    approvedAt: { type: Date },
    approvedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
IntelligenceReportSchema.index({ companyId: 1, createdAt: -1 });

// ─── Autonomous CMO / Explee-style GTM Campaigns & Prospects ─────────────────

const MarketingCampaignSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    name: { type: String, required: true },
    status: {
      type: String,
      enum: ["DRAFT", "ANALYZING", "PROSPECTING", "READY", "ACTIVE", "PAUSED", "COMPLETED"],
      default: "DRAFT",
    },
    websiteUrl: { type: String, default: "" },
    icpQuery: { type: String, default: "" },
    bookingUrl: { type: String, default: "" },
    analysis: { type: Schema.Types.Mixed, default: {} },
    socialDrafts: { type: Schema.Types.Mixed, default: [] },
    stats: {
      prospectsFound: { type: Number, default: 0 },
      emailsVerified: { type: Number, default: 0 },
      sequencesReady: { type: Number, default: 0 },
      draftsCreated: { type: Number, default: 0 },
      emailsSent: { type: Number, default: 0 },
      crmSynced: { type: Number, default: 0 },
      hotReplies: { type: Number, default: 0 },
    },
    executionLog: { type: Schema.Types.Mixed, default: [] },
    lastExecutedAt: { type: Date },
  },
  { timestamps: true }
);
MarketingCampaignSchema.index({ companyId: 1, createdAt: -1 });

const MarketingProspectSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: "MarketingCampaign", required: true },
    companyName: { type: String, required: true },
    domain: { type: String, required: true },
    websiteUrl: { type: String, default: "" },
    description: { type: String, default: "" },
    industry: { type: String, default: "" },
    location: { type: String, default: "" },
    contactName: { type: String, default: "" },
    contactRole: { type: String, default: "" },
    email: { type: String, default: "" },
    emailStatus: {
      type: String,
      enum: ["VERIFIED", "PUBLICLY_LISTED", "UNAVAILABLE", "VERIFIED_MX", "FOUND_ON_SITE", "UNVERIFIED", "NONE"],
      default: "UNAVAILABLE",
    },
    mxProvider: { type: String, default: "" },
    phone: { type: String, default: "" },
    phoneStatus: {
      type: String,
      enum: ["VERIFIED", "PUBLICLY_LISTED", "UNAVAILABLE"],
      default: "UNAVAILABLE",
    },
    linkedinUrl: { type: String, default: "" },
    xHandle: { type: String, default: "" },
    socialProfiles: {
      type: Schema.Types.Mixed,
      default: {},
    },
    discoveredPlatforms: [{ type: String }],
    relevantActivity: { type: Schema.Types.Mixed, default: [] },
    sourceLinks: { type: Schema.Types.Mixed, default: [] },
    buyingSignals: [{ type: String }],
    websiteProblems: [{ type: String }],
    websiteAuditSummary: { type: String, default: "" },
    aiLeadSummary: { type: String, default: "" },
    techSignals: [{ type: String }],
    fitScore: { type: Number, default: 50 },
    icpScore: { type: Number, default: 50 },
    fitReason: { type: String, default: "" },
    leadStatus: {
      type: String,
      enum: ["NEW", "QUALIFIED", "CONTACTED", "REPLIED", "CONVERTED", "ARCHIVED"],
      default: "NEW",
    },
    tags: [{ type: String }],
    listNames: [{ type: String }],
    saved: { type: Boolean, default: false },
    dedupeKey: { type: String, default: "" },
    notes: { type: String, default: "" },
    nextFollowUpAt: { type: Date },
    currentSequenceStep: { type: Number, default: 0 },
    outreachStatus: {
      type: String,
      enum: ["NEW", "ENRICHED", "SEQUENCED", "DRAFTED", "SENT", "REPLIED_HOT", "REPLIED", "BOOKED", "BOUNCED", "SKIPPED"],
      default: "NEW",
    },
    emailSequence: { type: Schema.Types.Mixed, default: [] },
    hubspotContactId: { type: String, default: "" },
    lastReplySnippet: { type: String, default: "" },
    lastReplyAt: { type: Date },
    sourceUrl: { type: String, default: "" },
  },
  { timestamps: true }
);
MarketingProspectSchema.index({ companyId: 1, campaignId: 1, domain: 1 });
MarketingProspectSchema.index({ companyId: 1, campaignId: 1, fitScore: -1 });

// ─── Dynamic Lloura Studio Autonomous Executions ─────────────────────────────

const StudioExecutionSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    employeeName: { type: String, default: "Lloura" },
    employeeRole: { type: String, default: "Chief of Staff" },
    studioDomain: {
      type: String,
      enum: ["growth", "engineering", "operations", "finance", "custom"],
      default: "custom",
    },
    trigger: {
      type: String,
      enum: ["AUTOPILOT", "MANUAL_CYCLE", "PLAYBOOK", "CUSTOM_DIRECTIVE"],
      default: "PLAYBOOK",
    },
    title: { type: String, required: true },
    whyNow: { type: String, default: "" },
    actionType: { type: String, required: true },
    status: {
      type: String,
      enum: ["PLANNED", "RUNNING", "COMPLETED", "WAITING_FOR_APPROVAL", "FAILED"],
      default: "RUNNING",
    },
    riskLevel: {
      type: String,
      enum: ["AUTO_SAFE", "APPROVAL_REQUIRED"],
      default: "AUTO_SAFE",
    },
    summary: { type: String, default: "" },
    artifact: { type: Schema.Types.Mixed, default: {} },
    steps: { type: Schema.Types.Mixed, default: [] },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    taskId: { type: Schema.Types.ObjectId, ref: "Task" },
    completedAt: { type: Date },
  },
  { timestamps: true }
);
StudioExecutionSchema.index({ companyId: 1, createdAt: -1 });
StudioExecutionSchema.index({ companyId: 1, employeeId: 1, createdAt: -1 });

// ─── Autonomous Content Pipeline, Market Research & Company SOPs ─────────────

const ContentItemSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    employeeName: { type: String, default: "CMO" },
    platform: {
      type: String,
      enum: ["x", "linkedin", "instagram", "youtube", "tiktok"],
      default: "x",
    },
    format: {
      type: String,
      enum: ["post", "thread", "reel_script", "youtube_script", "carousel", "short"],
      default: "post",
    },
    status: {
      type: String,
      enum: ["IDEA", "SCRIPTED", "SCHEDULED", "PUBLISHED", "FAILED"],
      default: "SCRIPTED",
    },
    title: { type: String, required: true },
    hook: { type: String, default: "" },
    body: { type: String, required: true },
    cta: { type: String, default: "" },
    hashtags: [{ type: String }],
    mediaNotes: { type: String, default: "" },
    pillar: { type: String, default: "Product Value" },
    weekOf: { type: String, default: "" },
    dayOfWeek: { type: String, default: "" },
    scheduledFor: { type: Date },
    publishedAt: { type: Date },
    externalPostId: { type: String, default: "" },
    publishedUrl: { type: String, default: "" },
    publishError: { type: String, default: "" },
    metrics: {
      impressions: { type: Number, default: 0 },
      views: { type: Number, default: 0 },
      likes: { type: Number, default: 0 },
      replies: { type: Number, default: 0 },
      reposts: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      engagementRate: { type: Number, default: 0 },
      fetchedAt: { type: Date },
    },
    algorithmNotes: { type: String, default: "" },
  },
  { timestamps: true }
);
ContentItemSchema.index({ companyId: 1, status: 1, scheduledFor: 1 });
ContentItemSchema.index({ companyId: 1, platform: 1, createdAt: -1 });

const MarketResearchItemSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    source: {
      type: String,
      enum: ["reddit", "hackernews", "web", "x", "competitor"],
      default: "reddit",
    },
    title: { type: String, required: true },
    url: { type: String, default: "" },
    author: { type: String, default: "" },
    community: { type: String, default: "" },
    snippet: { type: String, default: "" },
    score: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    sentiment: {
      type: String,
      enum: ["PAIN_POINT", "COMPETITOR_GAP", "VIRAL_FORMAT", "OPPORTUNITY"],
      default: "OPPORTUNITY",
    },
    insight: { type: String, default: "" },
    contentAngle: { type: String, default: "" },
    scrapedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
MarketResearchItemSchema.index({ companyId: 1, createdAt: -1 });

const CompanySOPSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "AIEmployee" },
    employeeName: { type: String, default: "Lloura" },
    employeeRole: { type: String, default: "Operations" },
    category: { type: String, default: "Operations" },
    title: { type: String, required: true },
    summary: { type: String, default: "" },
    triggerSchedule: { type: String, default: "On Demand" },
    steps: [{ type: String }],
    contentMarkdown: { type: String, default: "" },
    status: { type: String, enum: ["ACTIVE", "DRAFT", "ARCHIVED"], default: "ACTIVE" },
  },
  { timestamps: true }
);
CompanySOPSchema.index({ companyId: 1, category: 1 });

// ─── Lloura Division 1: Marketing Studio Assets (Blogs, Ads, Graphics, Video) ─

const MarketingAssetSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: "MarketingCampaign" },
    assetType: {
      type: String,
      enum: ["SOCIAL_POST", "BLOG", "AD_COPY", "IMAGE_GRAPHIC", "UGC_VIDEO", "VIDEO_AD", "REPURPOSED_BUNDLE"],
      required: true,
    },
    channel: { type: String, default: "multi" },
    title: { type: String, required: true },
    prompt: { type: String, default: "" },
    content: { type: String, default: "" },
    structuredData: { type: Schema.Types.Mixed, default: {} }, // ad variants, video scenes, graphic SVG/colors, repurposed bundle
    imageUrl: { type: String, default: "" },
    status: {
      type: String,
      enum: ["DRAFT", "WAITING_APPROVAL", "APPROVED", "PUBLISHED", "ARCHIVED"],
      default: "DRAFT",
    },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    publishedAt: { type: Date },
    publishedUrl: { type: String, default: "" },
  },
  { timestamps: true }
);
MarketingAssetSchema.index({ companyId: 1, assetType: 1, createdAt: -1 });

// ─── Lloura Division 2: AI Cold Calling & Voice Agents ───────────────────────

const VoiceCallSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: "MarketingCampaign" },
    prospectId: { type: Schema.Types.ObjectId, ref: "MarketingProspect" },
    contactName: { type: String, default: "" },
    companyName: { type: String, required: true },
    phoneNumber: { type: String, default: "" },
    objective: { type: String, default: "Qualify prospect and book a discovery call" },
    callScript: { type: String, default: "" },
    objectionHandlers: { type: Schema.Types.Mixed, default: [] },
    status: {
      type: String,
      enum: ["DRAFT", "WAITING_APPROVAL", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "NO_ANSWER", "FAILED"],
      default: "WAITING_APPROVAL",
    },
    disposition: {
      type: String,
      enum: ["PENDING", "BOOKED", "INTERESTED", "FOLLOW_UP", "VOICEMAIL", "NOT_INTERESTED"],
      default: "PENDING",
    },
    durationSeconds: { type: Number, default: 0 },
    transcript: { type: String, default: "" },
    aiSummary: { type: String, default: "" },
    providerCallId: { type: String, default: "" },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    calledAt: { type: Date },
  },
  { timestamps: true }
);
VoiceCallSchema.index({ companyId: 1, createdAt: -1 });

// ─── Lloura Division 3: Sales & Conversion (Inbox, Deals, Quotes, Payments) ──

const SalesConversationSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    channel: {
      type: String,
      enum: ["WHATSAPP", "EMAIL", "WEBSITE"],
      default: "WEBSITE",
    },
    contactName: { type: String, required: true },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    companyName: { type: String, default: "" },
    segment: {
      type: String,
      enum: ["NEW", "QUALIFIED", "HOT", "CUSTOMER", "DORMANT"],
      default: "NEW",
    },
    tags: [{ type: String }],
    status: {
      type: String,
      enum: ["OPEN", "AI_DRAFT_READY", "WAITING_CUSTOMER", "CLOSED"],
      default: "OPEN",
    },
    unreadCount: { type: Number, default: 1 },
    messages: { type: Schema.Types.Mixed, default: [] },
    aiSuggestedReply: { type: String, default: "" },
    aiIntentSummary: { type: String, default: "" },
    dealId: { type: Schema.Types.ObjectId, ref: "SalesDeal" },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
SalesConversationSchema.index({ companyId: 1, lastMessageAt: -1 });
SalesConversationSchema.index({ companyId: 1, channel: 1 });

const SalesDealSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    title: { type: String, required: true },
    contactName: { type: String, default: "" },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    companyName: { type: String, default: "" },
    stage: {
      type: String,
      enum: ["NEW_LEAD", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"],
      default: "NEW_LEAD",
    },
    value: { type: Number, default: 0 },
    currency: { type: String, default: "USD" },
    probability: { type: Number, default: 25 },
    source: { type: String, default: "Inbound" },
    segment: { type: String, default: "SMB" },
    nextStep: { type: String, default: "" },
    expectedCloseDate: { type: Date },
    meetingScheduledAt: { type: Date },
    meetingLink: { type: String, default: "" },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PARTIAL", "PAID", "OVERDUE"],
      default: "UNPAID",
    },
    paidAmount: { type: Number, default: 0 },
    notes: { type: String, default: "" },
    prospectId: { type: Schema.Types.ObjectId, ref: "MarketingProspect" },
    conversationId: { type: Schema.Types.ObjectId, ref: "SalesConversation" },
    wonAt: { type: Date },
  },
  { timestamps: true }
);
SalesDealSchema.index({ companyId: 1, stage: 1, createdAt: -1 });

const SalesQuoteSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    dealId: { type: Schema.Types.ObjectId, ref: "SalesDeal" },
    quoteNumber: { type: String, required: true },
    clientName: { type: String, required: true },
    clientEmail: { type: String, default: "" },
    clientCompany: { type: String, default: "" },
    title: { type: String, required: true },
    executiveSummary: { type: String, default: "" },
    lineItems: { type: Schema.Types.Mixed, default: [] },
    subtotal: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxPercent: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    currency: { type: String, default: "USD" },
    terms: { type: String, default: "Net 14 days. Valid for 30 days from issue." },
    validUntil: { type: Date },
    status: {
      type: String,
      enum: ["DRAFT", "WAITING_APPROVAL", "APPROVED", "SENT", "ACCEPTED", "REJECTED"],
      default: "WAITING_APPROVAL",
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PARTIAL", "PAID", "OVERDUE"],
      default: "UNPAID",
    },
    paidAmount: { type: Number, default: 0 },
    paidAt: { type: Date },
    paymentReference: { type: String, default: "" },
    approvalRequestId: { type: Schema.Types.ObjectId, ref: "ApprovalRequest" },
    sentAt: { type: Date },
  },
  { timestamps: true }
);
SalesQuoteSchema.index({ companyId: 1, createdAt: -1 });

const AutomationRuleSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    key: { type: String, required: true },
    name: { type: String, required: true },
    division: {
      type: String,
      enum: ["MARKETING", "ACQUISITION", "SALES"],
      default: "MARKETING",
    },
    trigger: { type: String, required: true },
    action: { type: String, required: true },
    description: { type: String, default: "" },
    executionMode: {
      type: String,
      enum: ["AUTO", "APPROVAL"],
      default: "APPROVAL",
    },
    enabled: { type: Boolean, default: true },
    runCount: { type: Number, default: 0 },
    lastRunAt: { type: Date },
  },
  { timestamps: true }
);
AutomationRuleSchema.index({ companyId: 1, key: 1 }, { unique: true });

// Phase 2-4 Engineering & Acquisition Models: Saved Searches, Suppression List, Search Cache, Usage Ledger
const SavedSearchSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    name: { type: String, required: true },
    query: { type: String, required: true },
    location: { type: String, default: "" },
    platforms: [{ type: String }],
    structuredFilters: { type: Schema.Types.Mixed, default: {} },
    lastResultCount: { type: Number, default: 0 },
    lastRunAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
SavedSearchSchema.index({ companyId: 1, createdAt: -1 });

const SuppressionEntrySchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    email: { type: String, required: true },
    reason: {
      type: String,
      enum: ["UNSUBSCRIBED", "BOUNCED", "MANUAL", "COMPLAINT"],
      default: "UNSUBSCRIBED",
    },
    source: { type: String, default: "unsubscribe_link" },
  },
  { timestamps: true }
);
SuppressionEntrySchema.index({ companyId: 1, email: 1 }, { unique: true });

const SearchCacheSchema = new Schema(
  {
    cacheKey: { type: String, required: true, unique: true },
    provider: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
SearchCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const UsageLedgerSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    provider: { type: String, required: true },
    operation: { type: String, required: true },
    units: { type: Number, default: 1 },
    estimatedCostUsd: { type: Number, default: 0 },
    cached: { type: Boolean, default: false },
    durationMs: { type: Number, default: 0 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
UsageLedgerSchema.index({ companyId: 1, createdAt: -1 });

// Export Models
export const WorkflowModel = mongoose.models.Workflow || mongoose.model("Workflow", WorkflowSchema);
export const WorkflowStepModel = mongoose.models.WorkflowStep || mongoose.model("WorkflowStep", WorkflowStepSchema);
export const UserModel = mongoose.models.User || mongoose.model("User", UserSchema);
export const CompanyModel = mongoose.models.Company || mongoose.model("Company", CompanySchema);
export const MembershipModel = mongoose.models.Membership || mongoose.model("Membership", MembershipSchema);
export const TeamModel = mongoose.models.Team || mongoose.model("Team", TeamSchema);
export const ConnectedAccountModel = mongoose.models.ConnectedAccount || mongoose.model("ConnectedAccount", ConnectedAccountSchema);
export const AIEmployeeModel = mongoose.models.AIEmployee || mongoose.model("AIEmployee", AIEmployeeSchema);
export const ProjectModel = mongoose.models.Project || mongoose.model("Project", ProjectSchema);
export const TaskModel = mongoose.models.Task || mongoose.model("Task", TaskSchema);
export const ApprovalRequestModel = mongoose.models.ApprovalRequest || mongoose.model("ApprovalRequest", ApprovalRequestSchema);
export const EmployeeMemoryModel = mongoose.models.EmployeeMemory || mongoose.model("EmployeeMemory", EmployeeMemorySchema);
export const ActivityLogModel = mongoose.models.ActivityLog || mongoose.model("ActivityLog", ActivityLogSchema);
export const ChannelModel = mongoose.models.Channel || mongoose.model("Channel", ChannelSchema);
export const ChannelMessageModel = mongoose.models.ChannelMessage || mongoose.model("ChannelMessage", ChannelMessageSchema);
export const OAuthStateModel = mongoose.models.OAuthState || mongoose.model("OAuthState", OAuthStateSchema);
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);
export const ConversationModel = mongoose.models.Conversation || mongoose.model("Conversation", ConversationSchema);
export const ConversationMessageModel = mongoose.models.ConversationMessage || mongoose.model("ConversationMessage", ConversationMessageSchema);
export const SolanaTransactionModel = mongoose.models.SolanaTransaction || mongoose.model("SolanaTransaction", SolanaTransactionSchema);

// Runtime Engine Models
export const RuntimeEventModel = mongoose.models.RuntimeEvent || mongoose.model("RuntimeEvent", RuntimeEventSchema);
export const RuntimeTriggerModel = mongoose.models.RuntimeTrigger || mongoose.model("RuntimeTrigger", RuntimeTriggerSchema);
export const RuntimeActionModel = mongoose.models.RuntimeAction || mongoose.model("RuntimeAction", RuntimeActionSchema);
export const RuntimeExecutionModel = mongoose.models.RuntimeExecution || mongoose.model("RuntimeExecution", RuntimeExecutionSchema);
export const RuntimeScheduleModel = mongoose.models.RuntimeSchedule || mongoose.model("RuntimeSchedule", RuntimeScheduleSchema);
export const RuntimeCommitmentModel = mongoose.models.RuntimeCommitment || mongoose.model("RuntimeCommitment", RuntimeCommitmentSchema);
export const RuntimeEscalationModel = mongoose.models.RuntimeEscalation || mongoose.model("RuntimeEscalation", RuntimeEscalationSchema);
export const CompiledRuntimeStateModel = mongoose.models.CompiledRuntimeState || mongoose.model("CompiledRuntimeState", CompiledRuntimeStateSchema);

export const DiscoveryRunModel = mongoose.models.DiscoveryRun || mongoose.model("DiscoveryRun", DiscoveryRunSchema);
export const SourceDocumentModel = mongoose.models.SourceDocument || mongoose.model("SourceDocument", SourceDocumentSchema);
export const KnowledgeChunkModel = mongoose.models.KnowledgeChunk || mongoose.model("KnowledgeChunk", KnowledgeChunkSchema);
export const CompanyFactModel = mongoose.models.CompanyFact || mongoose.model("CompanyFact", CompanyFactSchema);
export const ProductFindingModel = mongoose.models.ProductFinding || mongoose.model("ProductFinding", ProductFindingSchema);
export const IntelligenceReportModel = mongoose.models.IntelligenceReport || mongoose.model("IntelligenceReport", IntelligenceReportSchema);
export const MarketingCampaignModel = mongoose.models.MarketingCampaign || mongoose.model("MarketingCampaign", MarketingCampaignSchema);
export const MarketingProspectModel = mongoose.models.MarketingProspect || mongoose.model("MarketingProspect", MarketingProspectSchema);
export const StudioExecutionModel = mongoose.models.StudioExecution || mongoose.model("StudioExecution", StudioExecutionSchema);
export const ContentItemModel = mongoose.models.ContentItem || mongoose.model("ContentItem", ContentItemSchema);
export const MarketResearchItemModel = mongoose.models.MarketResearchItem || mongoose.model("MarketResearchItem", MarketResearchItemSchema);
export const CompanySOPModel = mongoose.models.CompanySOP || mongoose.model("CompanySOP", CompanySOPSchema);
export const MarketingAssetModel = mongoose.models.MarketingAsset || mongoose.model("MarketingAsset", MarketingAssetSchema);
export const VoiceCallModel = mongoose.models.VoiceCall || mongoose.model("VoiceCall", VoiceCallSchema);
export const SalesConversationModel = mongoose.models.SalesConversation || mongoose.model("SalesConversation", SalesConversationSchema);
export const SalesDealModel = mongoose.models.SalesDeal || mongoose.model("SalesDeal", SalesDealSchema);
export const SalesQuoteModel = mongoose.models.SalesQuote || mongoose.model("SalesQuote", SalesQuoteSchema);
export const AutomationRuleModel = mongoose.models.AutomationRule || mongoose.model("AutomationRule", AutomationRuleSchema);
export const SavedSearchModel = mongoose.models.SavedSearch || mongoose.model("SavedSearch", SavedSearchSchema);
export const SuppressionEntryModel = mongoose.models.SuppressionEntry || mongoose.model("SuppressionEntry", SuppressionEntrySchema);
export const SearchCacheModel = mongoose.models.SearchCache || mongoose.model("SearchCache", SearchCacheSchema);
export const UsageLedgerModel = mongoose.models.UsageLedger || mongoose.model("UsageLedger", UsageLedgerSchema);

