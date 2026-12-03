import mongoose from "mongoose";
import {
  UserModel,
  CompanyModel,
  MembershipModel,
  TeamModel,
  ConnectedAccountModel,
  AIEmployeeModel,
  TaskModel,
  ApprovalRequestModel,
  EmployeeMemoryModel,
  ActivityLogModel,
  ChannelModel,
  ChannelMessageModel,
  OAuthStateModel,
  AuditLogModel,
  ConversationModel,
  ConversationMessageModel,
  SolanaTransactionModel,
  RuntimeEventModel,
  RuntimeTriggerModel,
  RuntimeActionModel,
  RuntimeExecutionModel,
  RuntimeScheduleModel,
  RuntimeCommitmentModel,
  RuntimeEscalationModel,
  CompiledRuntimeStateModel,
  WorkflowModel,
  WorkflowStepModel,
  DiscoveryRunModel,
  SourceDocumentModel,
  KnowledgeChunkModel,
  CompanyFactModel,
  ProductFindingModel,
  IntelligenceReportModel,
  MarketingCampaignModel,
  MarketingProspectModel,
  StudioExecutionModel,
  ContentItemModel,
  MarketResearchItemModel,
  CompanySOPModel,
  MarketingAssetModel,
  VoiceCallModel,
  SalesConversationModel,
  SalesDealModel,
  SalesQuoteModel,
  AutomationRuleModel,
  SavedSearchModel,
  SuppressionEntryModel,
  SearchCacheModel,
  UsageLedgerModel,
} from "./models";

export * from "./models";
export * from "./cloneConfig";

function resolveMongoUri(): string {
  return process.env.MONGODB_URI || process.env.DATABASE_URL || "mongodb://localhost:27017/clone_db";
}

let isConnected = false;

mongoose.set("toJSON", {
  virtuals: true,
  transform: (_doc: any, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

function isObjectId(val: any): boolean {
  if (!val) return false;
  if (typeof val === "string") return mongoose.Types.ObjectId.isValid(val) && (val.length === 24 || val.length === 12);
  if (val instanceof mongoose.Types.ObjectId) return true;
  if (val.constructor?.name === "ObjectId") return true;
  if (typeof val === "object" && val.buffer) {
    const b = val.buffer;
    try {
      const len = b.length || Object.keys(b).length;
      return len === 12;
    } catch { return false; }
  }
  return mongoose.Types.ObjectId.isValid(val);
}

function toId(val: any): any {
  if (!val) return val;
  if (typeof val === "string") {
    if (mongoose.Types.ObjectId.isValid(val)) return new mongoose.Types.ObjectId(val);
    return val;
  }
  if (val instanceof mongoose.Types.ObjectId || val.constructor?.name === "ObjectId") return val;
  if (typeof val === "object" && val.buffer) {
    const b = val.buffer;
    try {
      const buf = Buffer.isBuffer(b) ? b : Buffer.from(Object.values(b).map((x: any) => Number(x)));
      return new mongoose.Types.ObjectId(buf);
    } catch { return val; }
  }
  try { return new mongoose.Types.ObjectId(val); } catch { return val; }
}

function isIdLikeKey(k: string): boolean {
  if (k === "id" || k === "_id") return true;
  if (k.endsWith("Id") || k.endsWith("Ids")) return true;
  return false;
}

function isPlainObject(val: any): boolean {
  if (!val || typeof val !== "object") return false;
  if (Array.isArray(val)) return false;
  if (val instanceof Date) return false;
  if (val instanceof mongoose.Types.ObjectId) return false;
  if (Buffer.isBuffer(val)) return false;
  const ctor = val.constructor?.name;
  if (ctor && ctor !== "Object") return false;
  return true;
}

function ensureIds(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;
  if (obj instanceof Date || obj instanceof mongoose.Types.ObjectId || Buffer.isBuffer(obj)) return obj;
  if (Array.isArray(obj)) return obj.map(ensureIds);
  if (!isPlainObject(obj)) return obj;
  const out: any = { ...obj };
  for (const [k, v] of Object.entries(out)) {
    if (k.endsWith("Ids") && Array.isArray(v)) {
      out[k] = v.filter(isObjectId).map(toId);
    } else if (isIdLikeKey(k) && v !== undefined && v !== null) {
      out[k] = toId(v);
    } else if (Array.isArray(v) || isPlainObject(v)) {
      out[k] = ensureIds(v);
    }
  }
  return out;
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (isConnected) {
    return mongoose;
  }
  const mongoUri = resolveMongoUri();
  const db = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });
  isConnected = db.connections[0].readyState === 1;
  console.log("🍃 MongoDB connected successfully via Mongoose to:", mongoUri.replace(/\/\/.*@/, "//***@"));
  return db;
}

export function toPlainDoc(doc: any): any {
  if (!doc) return null;
  if (typeof doc !== "object") return doc;
  if (Array.isArray(doc)) return doc.map(toPlainDoc);
  const obj = doc.toJSON ? doc.toJSON() : doc;
  if (obj && typeof obj === "object") {
    obj.id = obj.id || obj._id?.toString();
  }
  return obj;
}

function applySort(query: any, orderBy: any, defaultSort: any = { createdAt: -1 }) {
  if (orderBy) {
    const sortObj: any = {};
    for (const [k, v] of Object.entries(orderBy)) sortObj[k] = v === "desc" || v === -1 ? -1 : 1;
    return query.sort(sortObj);
  }
  return query.sort(defaultSort);
}

const FIELD_ALIASES: Record<string, string> = {
  assignedEmployeeId: "assignedEmployee",
  leadEmployeeId: "leadEmployee",
  employeeId: "employee",
  taskId: "task",
  teamId: "team",
  projectId: "project",
  conversationId: "conversation",
  channelId: "channel",
  senderId: "sender",
  parentMessageId: "parentMessage",
  userId: "user",
  companyId: "company",
  approvedByUserId: "approvedByUser",
  memberIds: "members",
};

function normalizeDoc(doc: any): any {
  if (!doc) return doc;
  if (typeof doc !== "object") return doc;
  if (doc instanceof Date) return doc;
  if (Array.isArray(doc)) return doc.map(normalizeDoc);
  if (doc instanceof mongoose.Types.ObjectId) return doc.toString();
  if (typeof doc === "object" && doc.constructor?.name === "ObjectId") return doc.toString();
  if (Buffer.isBuffer(doc)) return doc;

  // Heal objects with numeric keys created from spread strings: { 0: 'a', 1: 'b', ... }
  const docKeys = Object.keys(doc);
  if (
    docKeys.length > 0 &&
    doc[0] !== undefined &&
    typeof doc[0] === "string" &&
    docKeys.every((k) => !isNaN(Number(k)))
  ) {
    return Object.values(doc).join("");
  }

  const obj = doc?.toObject ? doc.toObject({ virtuals: true, flattenObjectIds: false }) : { ...doc };
  for (const [from, to] of Object.entries(FIELD_ALIASES)) {
    if (obj[from] !== undefined && obj[to] === undefined) {
      obj[to] = normalizeDoc(obj[from]);
    }
  }
  for (const k of Object.keys(obj)) {
    if (!obj[k]) continue;
    if (typeof obj[k] !== "object") continue;
    if (obj[k] instanceof Date) continue;
    if (obj[k] instanceof mongoose.Types.ObjectId || obj[k]?.constructor?.name === "ObjectId") {
      obj[k] = obj[k].toString();
    } else if (typeof obj[k] === "object" && !Array.isArray(obj[k])) {
      if (obj[k].buffer && typeof obj[k].buffer === "object" && (obj[k].buffer instanceof Uint8Array || Buffer.isBuffer(obj[k].buffer) || (typeof obj[k].buffer === "object" && Object.keys(obj[k].buffer).length === 12))) {
        try { obj[k] = new mongoose.Types.ObjectId(Buffer.from(obj[k].buffer)).toString(); } catch { /* ignore */ }
      } else {
        obj[k] = normalizeDoc(obj[k]);
      }
    } else if (Array.isArray(obj[k])) {
      obj[k] = obj[k].map(normalizeDoc);
    }
  }
  if (obj.id === undefined && obj._id) {
    if (obj._id instanceof mongoose.Types.ObjectId || obj._id?.constructor?.name === "ObjectId") obj.id = obj._id.toString();
    else if (typeof obj._id === "string") obj.id = obj._id;
    else if (obj._id && obj._id.buffer) {
      try { obj.id = new mongoose.Types.ObjectId(Buffer.from(obj._id.buffer)).toString(); } catch { obj.id = String(obj._id); }
    } else obj.id = String(obj._id);
  }
  if (obj._id && typeof obj._id === "object") delete obj._id;
  return obj;
}

async function N(p: Promise<any>): Promise<any> {
  const r = await p;
  return normalizeDoc(r);
}

export const prisma: any = {
  $connect: connectToDatabase,
  $disconnect: async () => mongoose.disconnect(),

  user: {
    findUnique: async (a: any) => {
      if (a.where?.email) return N(UserModel.findOne({ email: a.where.email }));
      if (a.where?.id) {
        if (isObjectId(a.where.id)) {
          const found = await UserModel.findById(toId(a.where.id));
          if (found) return N(found);
        }
        return N(UserModel.findOne({ _id: a.where.id }));
      }
      return null;
    },
    upsert: async (a: any) => {
      let d = await UserModel.findOne(a.where);
      if (!d) d = await UserModel.create(a.create);
      return N(d);
    },
    create: async (a: any) => N(UserModel.create(a.data)),
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(UserModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
  },

  company: {
    findUnique: async (a: any) => {
      if (a.where?.slug) return N(CompanyModel.findOne({ slug: a.where.slug }));
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        return N(CompanyModel.findById(a.where.id));
      }
      return null;
    },
    findMany: async (a: any) => N(CompanyModel.find(a?.where || {})),
    upsert: async (a: any) => {
      let d = await CompanyModel.findOne(a.where);
      if (!d) d = await CompanyModel.create(a.create);
      return N(d);
    },
    create: async (a: any) => N(CompanyModel.create(a.data)),
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(CompanyModel.findByIdAndUpdate(a.where.id, a.data, { new: true }));
    },
  },

  membership: {
    findUnique: async (a: any) => {
      const raw = a.where?.userId_companyId || a.where;
      if (raw.userId && !isObjectId(raw.userId)) return null;
      if (raw.companyId && !isObjectId(raw.companyId)) return null;
      const w: any = {};
      if (raw.userId) w.userId = toId(raw.userId);
      if (raw.companyId) w.companyId = toId(raw.companyId);
      return N(MembershipModel.findOne(w).populate("companyId").populate("userId"));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.userId) {
        if (!isObjectId(a.where.userId)) return [];
        w.userId = toId(a.where.userId);
      }
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      return N(MembershipModel.find(w).populate("companyId").populate("userId"));
    },
    upsert: async (a: any) => {
      const raw = a.where?.userId_companyId || a.where;
      if (raw.userId && !isObjectId(raw.userId)) return null;
      if (raw.companyId && !isObjectId(raw.companyId)) return null;
      const w: any = {};
      if (raw.userId) w.userId = toId(raw.userId);
      if (raw.companyId) w.companyId = toId(raw.companyId);
      let d = await MembershipModel.findOne(w);
      if (!d) d = await MembershipModel.create(ensureIds(a.create));
      return N(d);
    },
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(MembershipModel.create(data));
    },
  },

  team: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(TeamModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      let q: any = TeamModel.find(w);
      if (a?.include?.members) q = q.populate("memberIds");
      if (a?.include?.leadEmployee) q = q.populate("leadEmployeeId");
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        let q: any = TeamModel.findById(toId(a.where.id));
        if (a?.include?.members) q = q.populate("memberIds");
        if (a?.include?.leadEmployee) q = q.populate("leadEmployeeId");
        return N(q);
      }
      return null;
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        w._id = toId(a.where.id);
      }
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        w.companyId = toId(a.where.companyId);
      }
      let q: any = TeamModel.findOne(w);
      if (a?.include?.members) q = q.populate("memberIds");
      if (a?.include?.leadEmployee) q = q.populate("leadEmployeeId");
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      const data = ensureIds(a.data);
      return N(TeamModel.findByIdAndUpdate(toId(a.where.id), data, { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(TeamModel.findByIdAndDelete(toId(a.where.id)));
    },
  },

  connectedAccount: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(ConnectedAccountModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.provider) w.provider = a.where.provider;
      let q: any = ConnectedAccountModel.find(w);
      if (a?.orderBy) q = applySort(q, a.orderBy, { connectedAt: -1 });
      else q = q.sort({ connectedAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const q: any = {};
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        q._id = toId(a.where.id);
      }
      if (a.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        q.companyId = toId(a.where.companyId);
      }
      if (a.where?.provider) q.provider = a.where.provider;
      return N(ConnectedAccountModel.findOne(q));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      const data = ensureIds(a.data);
      return N(ConnectedAccountModel.findByIdAndUpdate(toId(a.where.id), data, { new: true }));
    },
  },

  aIEmployee: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(AIEmployeeModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = AIEmployeeModel.find(w);
      if (a?.include?.team || a?.include?.teamId) {
        q = q.populate({
          path: "teamId",
          select: a.include.team?.select ? Object.keys(a.include.team.select).join(" ") : undefined,
        });
      } else {
        q = q.populate("teamId");
      }
      if (a?.include?.permissions) q = q.populate("permissions");
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        let q: any = AIEmployeeModel.findById(toId(a.where.id));
        if (a?.include?.team) q = q.populate("teamId");
        if (a?.include?.permissions) q = q.populate("permissions");
        if (a?.include?.instructions) q = q.populate("instructions");
        if (a?.include?.tasksAssigned) q = q.populate({ path: "tasksAssigned", options: { limit: a.include.tasksAssigned.take || 10, sort: { createdAt: -1 } } });
        return N(q);
      }
      return null;
    },
    findFirst: async (a: any) => {
      const q: any = {};
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        q._id = toId(a.where.id);
      }
      if (a.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        q.companyId = toId(a.where.companyId);
      }
      let qry: any = AIEmployeeModel.findOne(q);
      if (a?.include?.team) qry = qry.populate("teamId");
      if (a?.include?.permissions) qry = qry.populate("permissions");
      if (a?.include?.instructions) qry = qry.populate("instructions");
      if (a?.include?.tasksAssigned) qry = qry.populate({ path: "tasksAssigned", options: { limit: a.include.tasksAssigned.take || 10, sort: { createdAt: -1 } } });
      return N(qry);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      const data = ensureIds(a.data);
      return N(AIEmployeeModel.findByIdAndUpdate(toId(a.where?.id), data, { new: true }));
    },
    updateMany: async (a: any) => {
      const q: any = {};
      if (a.where?.id) q._id = toId(a.where.id);
      if (a.where?.companyId) q.companyId = toId(a.where.companyId);
      return AIEmployeeModel.updateMany(q, ensureIds(a.data));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(AIEmployeeModel.findByIdAndDelete(toId(a.where?.id)));
    },
  },

  task: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(TaskModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.priority) w.priority = a.where.priority;
      if (a?.where?.assignedEmployeeId) w.assignedEmployeeId = toId(a.where.assignedEmployeeId);
      let q: any = TaskModel.find(w);
      if (a?.include?.assignedEmployee) {
        q = q.populate({
          path: "assignedEmployeeId",
          select: a.include.assignedEmployee?.select ? Object.keys(a.include.assignedEmployee.select).join(" ") : undefined,
        });
      }
      if (a?.include?.project) {
        q = q.populate({
          path: "projectId",
          select: a.include.project?.select ? Object.keys(a.include.project.select).join(" ") : undefined,
        });
      }
      if (a?.include?.executions) {
        q = q.populate({ path: "executions", options: { limit: a.include.executions.take || 5, sort: { startedAt: -1 } } });
      }
      if (a?.include?.approvals) {
        q = q.populate({ path: "approvals", options: { limit: a.include.approvals.take || 3, sort: { createdAt: -1 } } });
      }
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        let q: any = TaskModel.findById(toId(a.where.id));
        if (a?.include?.assignedEmployee) q = q.populate("assignedEmployeeId");
        if (a?.include?.executions) q = q.populate({ path: "executions", options: { limit: 5, sort: { startedAt: -1 } } });
        if (a?.include?.approvals) q = q.populate({ path: "approvals", options: { limit: 3, sort: { createdAt: -1 } } });
        return N(q);
      }
      return null;
    },
    findFirst: async (a: any) => {
      const q: any = {};
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        q._id = toId(a.where.id);
      }
      if (a.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        q.companyId = toId(a.where.companyId);
      }
      let qry: any = TaskModel.findOne(q);
      if (a?.include?.assignedEmployee) qry = qry.populate("assignedEmployeeId");
      if (a?.include?.executions) qry = qry.populate({ path: "executions", options: { limit: 5, sort: { startedAt: -1 } } });
      if (a?.include?.approvals) qry = qry.populate({ path: "approvals", options: { limit: 3, sort: { createdAt: -1 } } });
      return N(qry);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      const data = ensureIds(a.data);
      return N(TaskModel.findByIdAndUpdate(toId(a.where?.id), data, { new: true }));
    },
  },

  approvalRequest: {
    create: async (a: any) => N(ApprovalRequestModel.create(a.data)),
    findFirst: async (a: any) => {
      const q: any = {};
      if (a?.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        q._id = a.where.id;
      }
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        q.companyId = a.where.companyId;
      }
      if (a?.where?.status) q.status = a.where.status;
      let qry: any = ApprovalRequestModel.findOne(q);
      if (a?.include?.employee) qry = qry.populate({ path: "employeeId", select: a.include.employee?.select ? Object.keys(a.include.employee.select).join(" ") : undefined });
      if (a?.include?.task) qry = qry.populate({ path: "taskId", select: a.include.task?.select ? Object.keys(a.include.task.select).join(" ") : undefined });
      return N(qry);
    },
    findUnique: async (a: any) => {
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        let q: any = ApprovalRequestModel.findById(a.where.id);
        if (a?.include?.employee) q = q.populate("employeeId");
        if (a?.include?.task) q = q.populate("taskId");
        return N(q);
      }
      return null;
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = a.where.companyId;
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = ApprovalRequestModel.find(w);
      if (a?.include?.employee) {
        q = q.populate({
          path: "employeeId",
          select: a.include.employee?.select ? Object.keys(a.include.employee.select).join(" ") : undefined,
        });
      }
      if (a?.include?.task) {
        q = q.populate({
          path: "taskId",
          select: a.include.task?.select ? Object.keys(a.include.task.select).join(" ") : undefined,
        });
      }
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ApprovalRequestModel.findByIdAndUpdate(a.where?.id, a.data, { new: true }));
    },
  },

  employeeMemory: {
    create: async (a: any) => N(EmployeeMemoryModel.create(a.data)),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = a.where.companyId;
      }
      if (a?.where?.employeeId) w.employeeId = a.where.employeeId;
      if (a?.where?.scope) w.scope = a.where.scope;
      let q: any = EmployeeMemoryModel.find(w);
      if (a?.orderBy) q = applySort(q, a.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },

  activityLog: {
    create: async (a: any) => N(ActivityLogModel.create(a.data)),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = a.where.companyId;
      }
      if (a?.where?.employeeId) w.employeeId = a.where.employeeId;
      if (a?.where?.executionId) w.executionId = a.where.executionId;
      if (a?.where?.eventId) w.eventId = a.where.eventId;
      if (a?.where?.action) w.action = a.where.action;
      let q: any = ActivityLogModel.find(w);
      if (a?.include?.employee) {
        q = q.populate({
          path: "employeeId",
          select: a.include.employee?.select ? Object.keys(a.include.employee.select).join(" ") : undefined,
        });
      }
      if (a?.orderBy) {
        const so: any = {};
        for (const [k, v] of Object.entries(a.orderBy)) so[k] = v === "desc" || v === -1 ? -1 : 1;
        q = q.sort(so);
      } else {
        q = q.sort({ timestamp: -1, createdAt: -1 });
      }
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },

  loginHistory: {
    create: async (_a: any) => null,
    findMany: async (_a: any) => [],
  },

  oAuthState: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(OAuthStateModel.create(data));
    },
    findUnique: async (a: any) => {
      if (a.where?.stateToken) return N(OAuthStateModel.findOne({ stateToken: a.where.stateToken }));
      if (a.where?.id) {
        if (!isObjectId(a.where.id)) return null;
        return N(OAuthStateModel.findById(toId(a.where.id)));
      }
      return null;
    },
    delete: async (a: any) => {
      if (a.where?.stateToken) return N(OAuthStateModel.findOneAndDelete({ stateToken: a.where.stateToken }));
      if (a.where?.id && isObjectId(a.where.id)) return N(OAuthStateModel.findByIdAndDelete(toId(a.where.id)));
      return null;
    },
  },

  auditLog: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(AuditLogModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.action) w.action = a.where.action;
      if (a?.where?.userId) w.userId = toId(a.where.userId);
      let q: any = AuditLogModel.find(w);
      if (a?.orderBy) {
        const so: any = {};
        for (const [k, v] of Object.entries(a.orderBy)) so[k] = v === "desc" || v === -1 ? -1 : 1;
        q = q.sort(so);
      } else {
        q = q.sort({ timestamp: -1, createdAt: -1 });
      }
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },

  conversation: {
    create: async (a: any) => N(ConversationModel.create(a.data)),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = a.where.companyId;
      if (a?.where?.employeeId && isObjectId(a.where.employeeId)) w.employeeId = a.where.employeeId;
      let q: any = ConversationModel.find(w).sort({ updatedAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = a.where.id;
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = a.where.companyId;
      if (a?.where?.employeeId && isObjectId(a.where.employeeId)) w.employeeId = a.where.employeeId;
      return N(ConversationModel.findOne(w).sort({ updatedAt: -1 }));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ConversationModel.findByIdAndUpdate(a.where.id, a.data, { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      await ConversationMessageModel.deleteMany({ conversationId: a.where.id });
      return N(ConversationModel.findByIdAndDelete(a.where.id));
    },
  },

  conversationMessage: {
    create: async (a: any) => N(ConversationMessageModel.create(a.data)),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.conversationId && isObjectId(a.where.conversationId)) w.conversationId = a.where.conversationId;
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = a.where.companyId;
      let q: any = ConversationMessageModel.find(w).sort({ createdAt: 1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ConversationMessageModel.findByIdAndUpdate(a.where.id, a.data, { new: true }));
    },
  },

  solanaTransaction: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(SolanaTransactionModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = SolanaTransactionModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (a.where?.id && isObjectId(a.where.id)) return N(SolanaTransactionModel.findById(toId(a.where.id)));
      return null;
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return null;
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.approvalRequestId) w.approvalRequestId = a.where.approvalRequestId;
      if (a?.where?.status) w.status = a.where.status;
      return N(SolanaTransactionModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(SolanaTransactionModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
  },

  // ─── Runtime Engine Adapters ─────────────────────────────────────────────

  runtimeEvent: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(RuntimeEventModel.create(data));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.source) w.source = a.where.source;
      if (a?.where?.eventType) w.eventType = a.where.eventType;
      if (a?.where?.processedAt === null) w.processedAt = null;
      let q: any = RuntimeEventModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.deduplicationKey) w.deduplicationKey = a.where.deduplicationKey;
      return N(RuntimeEventModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(RuntimeEventModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    count: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.processedAt === null) w.processedAt = null;
      return RuntimeEventModel.countDocuments(w);
    },
  },

  runtimeTrigger: {
    create: async (a: any) => {
      const data = ensureIds(a.data);
      return N(RuntimeTriggerModel.create(data));
    },
    createMany: async (a: any) => {
      const docs = (a.data || []).map(ensureIds);
      return RuntimeTriggerModel.insertMany(docs, { ordered: false });
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.enabled !== undefined) w.enabled = a.where.enabled;
      if (a?.where?.triggerType) w.triggerType = a.where.triggerType;
      let q: any = RuntimeTriggerModel.find(w);
      q = applySort(q, a?.orderBy, { priority: 1, createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.source) w.source = a.where.source;
      if (a?.where?.eventType) w.eventType = a.where.eventType;
      return N(RuntimeTriggerModel.findOne(w));
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      return RuntimeTriggerModel.deleteMany(w);
    },
  },

  runtimeAction: {
    create: async (a: any) => {
      return N(RuntimeActionModel.create(ensureIds(a.data)));
    },
    createMany: async (a: any) => {
      const docs = (a.data || []).map(ensureIds);
      return RuntimeActionModel.insertMany(docs, { ordered: false });
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.enabled !== undefined) w.enabled = a.where.enabled;
      let q: any = RuntimeActionModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      return RuntimeActionModel.deleteMany(w);
    },
  },

  runtimeExecution: {
    create: async (a: any) => {
      return N(RuntimeExecutionModel.create(ensureIds(a.data)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = RuntimeExecutionModel.find(w);
      if (a?.include?.clone) q = q.populate({ path: "cloneId", select: "name role avatarUrl status" });
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.status) w.status = a.where.status;
      let qry: any = RuntimeExecutionModel.findOne(w);
      if (a?.include?.clone) qry = qry.populate({ path: "cloneId", select: "name role avatarUrl status" });
      return N(qry);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(RuntimeExecutionModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    count: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      return RuntimeExecutionModel.countDocuments(w);
    },
  },

  runtimeSchedule: {
    create: async (a: any) => {
      return N(RuntimeScheduleModel.create(ensureIds(a.data)));
    },
    createMany: async (a: any) => {
      const docs = (a.data || []).map(ensureIds);
      return RuntimeScheduleModel.insertMany(docs, { ordered: false });
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.enabled !== undefined) w.enabled = a.where.enabled;
      if (a?.where?.nextRunAt) {
        // support { lte: Date } for scheduler polling
        if (a.where.nextRunAt.lte) w.nextRunAt = { $lte: a.where.nextRunAt.lte };
        else w.nextRunAt = a.where.nextRunAt;
      }
      let q: any = RuntimeScheduleModel.find(w);
      q = applySort(q, a?.orderBy, { nextRunAt: 1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      return N(RuntimeScheduleModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(RuntimeScheduleModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      return RuntimeScheduleModel.deleteMany(w);
    },
  },

  runtimeCommitment: {
    create: async (a: any) => {
      return N(RuntimeCommitmentModel.create(ensureIds(a.data)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.status) {
        if (Array.isArray(a.where.status)) w.status = { $in: a.where.status };
        else w.status = a.where.status;
      }
      if (a?.where?.dueAt) {
        if (a.where.dueAt.lte) w.dueAt = { $lte: a.where.dueAt.lte };
        else w.dueAt = a.where.dueAt;
      }
      let q: any = RuntimeCommitmentModel.find(w);
      if (a?.include?.clone) q = q.populate({ path: "cloneId", select: "name role avatarUrl" });
      q = applySort(q, a?.orderBy, { dueAt: 1, createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      return N(RuntimeCommitmentModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(RuntimeCommitmentModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    updateMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.status) w.status = a.where.status;
      return RuntimeCommitmentModel.updateMany(w, a.data);
    },
    count: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.status) {
        if (Array.isArray(a.where.status)) w.status = { $in: a.where.status };
        else w.status = a.where.status;
      }
      return RuntimeCommitmentModel.countDocuments(w);
    },
  },

  runtimeEscalation: {
    create: async (a: any) => {
      return N(RuntimeEscalationModel.create(ensureIds(a.data)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.cloneId) {
        if (!isObjectId(a.where.cloneId)) return [];
        w.cloneId = toId(a.where.cloneId);
      }
      if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.severity) w.severity = a.where.severity;
      let q: any = RuntimeEscalationModel.find(w);
      if (a?.include?.clone) q = q.populate({ path: "cloneId", select: "name role avatarUrl" });
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      return N(RuntimeEscalationModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(RuntimeEscalationModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    count: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.status) w.status = a.where.status;
      return RuntimeEscalationModel.countDocuments(w);
    },
  },

  compiledRuntimeState: {
    upsert: async (a: any) => {
      const filter: any = {};
      if (a.where?.cloneId && isObjectId(a.where.cloneId)) filter.cloneId = toId(a.where.cloneId);
      return N(
        CompiledRuntimeStateModel.findOneAndUpdate(
          filter,
          ensureIds({ ...a.update, ...a.create }),
          { upsert: true, new: true }
        )
      );
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.cloneId && isObjectId(a.where.cloneId)) w.cloneId = toId(a.where.cloneId);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      return N(CompiledRuntimeStateModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      return N(CompiledRuntimeStateModel.find(w));
    },
  },

  // ─── Workflow ──────────────────────────────────────────────────────────────

  workflow: {
    create: async (a: any) => {
      const { steps, ...rest } = a.data;
      const wf = await WorkflowModel.create(ensureIds(rest));
      if (steps?.create && steps.create.length > 0) {
        const stepDocs = steps.create.map((s: any) => ensureIds({ ...s, workflowId: wf._id, companyId: wf.companyId }));
        await WorkflowStepModel.insertMany(stepDocs);
      }
      const populated: any = await N(WorkflowModel.findById(wf._id));
      const stepList: any = await N(WorkflowStepModel.find({ workflowId: wf._id }).sort({ stepOrder: 1 }));
      if (populated) populated.steps = stepList;
      return populated;
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      let q: any = WorkflowModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      const rawDocs: any[] = await q;
      const workflows: any[] = (rawDocs || []).map((d: any) => {
        try { return d?.toObject ? d.toObject({ virtuals: true }) : d; } catch { return d; }
      });
      if (a?.include?.steps) {
        for (const wf of workflows) {
          const sid = wf?.id || wf?._id?.toString();
          if (sid) wf.steps = await N(WorkflowStepModel.find({ workflowId: toId(sid) }).sort({ stepOrder: 1 }));
        }
      }
      return workflows;
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      const wf: any = await N(WorkflowModel.findOne(w));
      if (!wf) return null;
      if (a?.include?.steps) {
        const wfId = wf?.id || wf?._id?.toString();
        if (wfId) wf.steps = await N(WorkflowStepModel.find({ workflowId: toId(wfId) }).sort({ stepOrder: 1 }));
      }
      return wf;
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      const data = ensureIds(a.data);
      return N(WorkflowModel.findByIdAndUpdate(toId(a.where.id), data, { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      await WorkflowStepModel.deleteMany({ workflowId: toId(a.where.id) });
      return N(WorkflowModel.findByIdAndDelete(toId(a.where.id)));
    },
    updateMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      return WorkflowModel.updateMany(w, a.data);
    },
  },

  workflowStep: {
    create: async (a: any) => {
      return N(WorkflowStepModel.create(ensureIds(a.data)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.workflowId && isObjectId(a.where.workflowId)) w.workflowId = toId(a.where.workflowId);
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      let q: any = WorkflowStepModel.find(w);
      q = applySort(q, a?.orderBy, { stepOrder: 1 });
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(WorkflowStepModel.findByIdAndUpdate(toId(a.where.id), a.data, { new: true }));
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.workflowId && isObjectId(a.where.workflowId)) w.workflowId = toId(a.where.workflowId);
      return WorkflowStepModel.deleteMany(w);
    },
  },

  discoveryRun: {
    create: async (a: any) => N(DiscoveryRunModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => {
      if (a.where?.id && isObjectId(a.where.id)) return N(DiscoveryRunModel.findById(toId(a.where.id)));
      if (a.where?.companyId_idempotencyKey) {
        const { companyId, idempotencyKey } = a.where.companyId_idempotencyKey;
        const cid = isObjectId(companyId) ? toId(companyId) : companyId;
        return N(DiscoveryRunModel.findOne({
          $or: [{ companyId: cid }, { companyId: String(companyId) }],
          idempotencyKey,
        }));
      }
      return null;
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      let q: any = DiscoveryRunModel.findOne(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      return N(q);
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      let q: any = DiscoveryRunModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (a.where?.id && isObjectId(a.where.id)) {
        return N(DiscoveryRunModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
      }
      if (a.where?.companyId_idempotencyKey) {
        const { companyId, idempotencyKey } = a.where.companyId_idempotencyKey;
        const cid = isObjectId(companyId) ? toId(companyId) : companyId;
        return N(DiscoveryRunModel.findOneAndUpdate(
          { $or: [{ companyId: cid }, { companyId: String(companyId) }], idempotencyKey },
          ensureIds(a.data),
          { new: true }
        ));
      }
      return null;
    },
  },

  sourceDocument: {
    create: async (a: any) => N(SourceDocumentModel.create(ensureIds(a.data))),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.discoveryRunId && isObjectId(a.where.discoveryRunId)) w.discoveryRunId = toId(a.where.discoveryRunId);
      if (a?.where?.provider) w.provider = a.where.provider;
      if (a?.where?.contentHash) w.contentHash = a.where.contentHash;
      if (a?.where?.knowledgeDomain?.in) w.knowledgeDomain = { $in: a.where.knowledgeDomain.in };
      else if (a?.where?.knowledgeDomain) w.knowledgeDomain = a.where.knowledgeDomain;
      let q: any = SourceDocumentModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return null;
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.contentHash) w.contentHash = a.where.contentHash;
      if (a?.where?.provider) w.provider = a.where.provider;
      if (a?.where?.externalId) w.externalId = a.where.externalId;
      return N(SourceDocumentModel.findOne(w));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(SourceDocumentModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
  },

  knowledgeChunk: {
    create: async (a: any) => N(KnowledgeChunkModel.create(ensureIds(a.data))),
    createMany: async (a: any) => {
      const docs = (a.data || []).map((d: any) => ensureIds(d));
      if (!docs.length) return { count: 0 };
      await KnowledgeChunkModel.insertMany(docs);
      return { count: docs.length };
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.sourceDocumentId && isObjectId(a.where.sourceDocumentId)) w.sourceDocumentId = toId(a.where.sourceDocumentId);
      if (a?.where?.knowledgeDomain?.in) w.knowledgeDomain = { $in: a.where.knowledgeDomain.in };
      else if (a?.where?.knowledgeDomain) w.knowledgeDomain = a.where.knowledgeDomain;
      if (a?.where?.keywords?.hasSome) w.keywords = { $in: a.where.keywords.hasSome };
      let q: any = KnowledgeChunkModel.find(w);
      q = applySort(q, a?.orderBy, { chunkIndex: 1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.sourceDocumentId && isObjectId(a.where.sourceDocumentId)) w.sourceDocumentId = toId(a.where.sourceDocumentId);
      return KnowledgeChunkModel.deleteMany(w);
    },
  },

  companyFact: {
    create: async (a: any) => N(CompanyFactModel.create(ensureIds(a.data))),
    upsert: async (a: any) => {
      const w: any = {};
      if (a.where?.companyId_key) {
        const cid = toId(a.where.companyId_key.companyId);
        w.$or = [{ companyId: cid }, { companyId: String(a.where.companyId_key.companyId) }];
        w.key = a.where.companyId_key.key;
      } else {
        Object.assign(w, ensureIds(a.where || {}));
      }
      const dataToSet = ensureIds({ ...(a.create || {}), ...(a.update || {}) });
      try {
        const doc = await CompanyFactModel.findOneAndUpdate(
          w,
          { $set: dataToSet },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        return N(doc);
      } catch (err) {
        const fallback = await CompanyFactModel.findOne(w);
        return N(fallback);
      }
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.kind) w.kind = a.where.kind;
      if (a?.where?.knowledgeDomain?.in) w.knowledgeDomain = { $in: a.where.knowledgeDomain.in };
      else if (a?.where?.knowledgeDomain) w.knowledgeDomain = a.where.knowledgeDomain;
      let q: any = CompanyFactModel.find(w);
      q = applySort(q, a?.orderBy, { updatedAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },

  productFinding: {
    create: async (a: any) => N(ProductFindingModel.create(ensureIds(a.data))),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.discoveryRunId && isObjectId(a.where.discoveryRunId)) w.discoveryRunId = toId(a.where.discoveryRunId);
      if (a?.where?.category) w.category = a.where.category;
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      let q: any = ProductFindingModel.find(w);
      q = applySort(q, a?.orderBy, { priority: 1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ProductFindingModel.findById(toId(a.where.id)));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ProductFindingModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
    updateMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.id?.in) w._id = { $in: a.where.id.in.filter(isObjectId).map(toId) };
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      return ProductFindingModel.updateMany(w, ensureIds(a.data));
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.id?.in) w._id = { $in: a.where.id.in.filter(isObjectId).map(toId) };
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.discoveryRunId && isObjectId(a.where.discoveryRunId)) w.discoveryRunId = toId(a.where.discoveryRunId);
      return ProductFindingModel.deleteMany(w);
    },
  },

  intelligenceReport: {
    create: async (a: any) => N(IntelligenceReportModel.create(ensureIds(a.data))),
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      let q: any = IntelligenceReportModel.findOne(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      return N(q);
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      let q: any = IntelligenceReportModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(IntelligenceReportModel.findById(toId(a.where.id)));
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(IntelligenceReportModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
  },

  marketingCampaign: {
    create: async (a: any) => N(MarketingCampaignModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingCampaignModel.findById(toId(a.where.id)));
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.id && isObjectId(a.where.id)) w._id = toId(a.where.id);
      if (a?.where?.status) w.status = a.where.status;
      let q: any = MarketingCampaignModel.findOne(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      return N(q);
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = MarketingCampaignModel.find(w);
      q = applySort(q, a?.orderBy, { updatedAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingCampaignModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingCampaignModel.findByIdAndDelete(toId(a.where.id)));
    },
  },

  marketingProspect: {
    create: async (a: any) => N(MarketingProspectModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingProspectModel.findById(toId(a.where.id)));
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.campaignId && isObjectId(a.where.campaignId)) w.campaignId = toId(a.where.campaignId);
      if (a?.where?.domain) w.domain = a.where.domain;
      if (a?.where?.email) w.email = a.where.email;
      return N(MarketingProspectModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.campaignId && isObjectId(a.where.campaignId)) w.campaignId = toId(a.where.campaignId);
      if (a?.where?.id?.in) w._id = { $in: a.where.id.in.filter(isObjectId).map(toId) };
      if (a?.where?.outreachStatus?.in) w.outreachStatus = { $in: a.where.outreachStatus.in };
      else if (a?.where?.outreachStatus) w.outreachStatus = a.where.outreachStatus;
      let q: any = MarketingProspectModel.find(w);
      q = applySort(q, a?.orderBy, { fitScore: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingProspectModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(MarketingProspectModel.findByIdAndDelete(toId(a.where.id)));
    },
    deleteMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.campaignId && isObjectId(a.where.campaignId)) w.campaignId = toId(a.where.campaignId);
      return MarketingProspectModel.deleteMany(w);
    },
  },

  studioExecution: {
    create: async (a: any) => N(StudioExecutionModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(StudioExecutionModel.findById(toId(a.where.id)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.employeeId && isObjectId(a.where.employeeId)) w.employeeId = toId(a.where.employeeId);
      if (a?.where?.studioDomain) w.studioDomain = a.where.studioDomain;
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      let q: any = StudioExecutionModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(StudioExecutionModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
  },

  contentItem: {
    create: async (a: any) => N(ContentItemModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ContentItemModel.findById(toId(a.where.id)));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.platform) w.platform = a.where.platform;
      if (a?.where?.status?.in) w.status = { $in: a.where.status.in };
      else if (a?.where?.status) w.status = a.where.status;
      if (a?.where?.scheduledFor?.lte) w.scheduledFor = { $lte: a.where.scheduledFor.lte };
      let q: any = ContentItemModel.find(w);
      q = applySort(q, a?.orderBy, { scheduledFor: 1, createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ContentItemModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
    delete: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(ContentItemModel.findByIdAndDelete(toId(a.where.id)));
    },
  },

  marketResearchItem: {
    create: async (a: any) => N(MarketResearchItemModel.create(ensureIds(a.data))),
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.url) w.url = a.where.url;
      return N(MarketResearchItemModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.source) w.source = a.where.source;
      let q: any = MarketResearchItemModel.find(w);
      q = applySort(q, a?.orderBy, { score: -1, createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },

  companySOP: {
    create: async (a: any) => N(CompanySOPModel.create(ensureIds(a.data))),
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.title) w.title = a.where.title;
      return N(CompanySOPModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.category) w.category = a.where.category;
      let q: any = CompanySOPModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) => {
      if (!isObjectId(a.where?.id)) return null;
      return N(CompanySOPModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true }));
    },
  },

  marketingAsset: {
    create: async (a: any) => N(MarketingAssetModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(MarketingAssetModel.findById(toId(a.where.id))) : null),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.assetType) w.assetType = a.where.assetType;
      if (a?.where?.status) w.status = a.where.status;
      let q: any = MarketingAssetModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(MarketingAssetModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
    delete: async (a: any) => (isObjectId(a.where?.id) ? N(MarketingAssetModel.findByIdAndDelete(toId(a.where.id))) : null),
  },

  voiceCall: {
    create: async (a: any) => N(VoiceCallModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(VoiceCallModel.findById(toId(a.where.id))) : null),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.status) w.status = a.where.status;
      let q: any = VoiceCallModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(VoiceCallModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
  },

  salesConversation: {
    create: async (a: any) => N(SalesConversationModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(SalesConversationModel.findById(toId(a.where.id))) : null),
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.channel) w.channel = a.where.channel;
      if (a?.where?.contactEmail) w.contactEmail = a.where.contactEmail;
      if (a?.where?.contactPhone) w.contactPhone = a.where.contactPhone;
      return N(SalesConversationModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.channel) w.channel = a.where.channel;
      if (a?.where?.segment) w.segment = a.where.segment;
      if (a?.where?.status) w.status = a.where.status;
      let q: any = SalesConversationModel.find(w);
      q = applySort(q, a?.orderBy, { lastMessageAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(SalesConversationModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
  },

  salesDeal: {
    create: async (a: any) => N(SalesDealModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(SalesDealModel.findById(toId(a.where.id))) : null),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.stage) w.stage = a.where.stage;
      let q: any = SalesDealModel.find(w);
      q = applySort(q, a?.orderBy, { updatedAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(SalesDealModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
    delete: async (a: any) => (isObjectId(a.where?.id) ? N(SalesDealModel.findByIdAndDelete(toId(a.where.id))) : null),
  },

  salesQuote: {
    create: async (a: any) => N(SalesQuoteModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(SalesQuoteModel.findById(toId(a.where.id))) : null),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.dealId && isObjectId(a.where.dealId)) w.dealId = toId(a.where.dealId);
      if (a?.where?.status) w.status = a.where.status;
      let q: any = SalesQuoteModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(SalesQuoteModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
  },

  automationRule: {
    create: async (a: any) => N(AutomationRuleModel.create(ensureIds(a.data))),
    findUnique: async (a: any) => (isObjectId(a.where?.id) ? N(AutomationRuleModel.findById(toId(a.where.id))) : null),
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.key) w.key = a.where.key;
      return N(AutomationRuleModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.division) w.division = a.where.division;
      let q: any = AutomationRuleModel.find(w);
      q = applySort(q, a?.orderBy, { division: 1, createdAt: 1 });
      return N(q);
    },
    update: async (a: any) =>
      isObjectId(a.where?.id) ? N(AutomationRuleModel.findByIdAndUpdate(toId(a.where.id), ensureIds(a.data), { new: true })) : null,
  },

  savedSearch: {
    create: async (a: any) => N(SavedSearchModel.create(ensureIds(a.data))),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      let q: any = SavedSearchModel.find(w);
      q = applySort(q, a?.orderBy, { lastRunAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    delete: async (a: any) => (isObjectId(a.where?.id) ? N(SavedSearchModel.findByIdAndDelete(toId(a.where.id))) : null),
  },

  suppressionEntry: {
    create: async (a: any) => N(SuppressionEntryModel.create(ensureIds(a.data))),
    upsert: async (a: any) => {
      const companyId = toId(a.where?.companyId_email?.companyId || a.create?.companyId);
      const email = String(a.where?.companyId_email?.email || a.create?.email || "").toLowerCase().trim();
      return N(
        SuppressionEntryModel.findOneAndUpdate(
          { companyId, email },
          { $set: ensureIds({ ...a.update, companyId, email }) },
          { upsert: true, new: true }
        )
      );
    },
    findFirst: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId && isObjectId(a.where.companyId)) w.companyId = toId(a.where.companyId);
      if (a?.where?.email) w.email = String(a.where.email).toLowerCase().trim();
      return N(SuppressionEntryModel.findOne(w));
    },
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      let q: any = SuppressionEntryModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
    delete: async (a: any) => (isObjectId(a.where?.id) ? N(SuppressionEntryModel.findByIdAndDelete(toId(a.where.id))) : null),
  },

  searchCache: {
    findUnique: async (a: any) => {
      if (!a?.where?.cacheKey) return null;
      const doc = await SearchCacheModel.findOne({ cacheKey: a.where.cacheKey, expiresAt: { $gt: new Date() } });
      return doc ? toPlainDoc(doc) : null;
    },
    upsert: async (a: any) =>
      N(
        SearchCacheModel.findOneAndUpdate(
          { cacheKey: a.where.cacheKey },
          { $set: a.create || a.update },
          { upsert: true, new: true }
        )
      ),
  },

  usageLedger: {
    create: async (a: any) => N(UsageLedgerModel.create(ensureIds(a.data))),
    findMany: async (a: any) => {
      const w: any = {};
      if (a?.where?.companyId !== undefined) {
        if (!isObjectId(a.where.companyId)) return [];
        w.companyId = toId(a.where.companyId);
      }
      if (a?.where?.createdAt?.gte) w.createdAt = { $gte: a.where.createdAt.gte };
      let q: any = UsageLedgerModel.find(w);
      q = applySort(q, a?.orderBy, { createdAt: -1 });
      if (a?.take) q = q.limit(a.take);
      return N(q);
    },
  },
};
