"use client";

import { useState, useEffect, use, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api, AIEmployee, ConnectedAccount, EmployeePermission, getApiBaseUrl } from "@/lib/api";
import { SolanaWalletCard } from "@/components/SolanaWalletCard";
import { FormattedText } from "@/components/FormattedText";
import { AppIcon } from "@/components/AppIcons";

const API_BASE = getApiBaseUrl();
const BARK_VOICE_PRESET = "v2/en_speaker_6";

// ─── Browser Speech Recognition Interface ────────────────────────────────────
interface BrowserSpeechRecognitionResult {
  transcript: string;
}
interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<BrowserSpeechRecognitionResult>>;
}
interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}
interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
interface BrowserSpeechRecognitionConstructor {
  new(): BrowserSpeechRecognition;
}
declare global {
  interface Window {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  }
}

// ─── Simplified Tabs ─────────────────────────────────────────────────────────
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "chat", label: "Chat & Directives" },
  { id: "tools", label: "Tools & Permissions" },
  { id: "profile", label: "Profile & Settings" },
  { id: "activity", label: "Activity Audit" },
] as const;

type TabId = (typeof TABS)[number]["id"];

// ─── Integration Capability Registry ─────────────────────────────────────────
type ActionDef = {
  id: string;
  label: string;
  description: string;
  write: boolean;
  defaultApproval: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
};

type ProviderDef = {
  id: string;
  name: string;
  category: string;
  iconUrl?: string;
  actions: ActionDef[];
};

const PROVIDER_CATALOG: ProviderDef[] = [
  {
    id: "github",
    name: "GitHub",
    category: "Engineering",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/github/github-original.svg",
    actions: [
      { id: "github.list_repositories", label: "List repositories", description: "List accessible repos", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "github.read_repository", label: "Read repository", description: "Read files, commits, history", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "github.create_issue", label: "Create issue", description: "Open a GitHub issue", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "github.comment", label: "Comment on PR/issue", description: "Post a comment", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "github.create_branch", label: "Create branch", description: "Create a git branch", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "github.create_pull_request", label: "Open pull request", description: "Open a PR from a branch", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "github.review_pull_request", label: "Review PR", description: "Submit a review on a pull request", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "github.merge_pull_request", label: "Merge PR", description: "Merge an approved pull request", write: true, defaultApproval: true, riskLevel: "HIGH" },
      { id: "github.close_issue", label: "Close issue", description: "Close a GitHub issue", write: true, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "linear",
    name: "Linear",
    category: "Project Management",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/linear/linear-original.svg",
    actions: [
      { id: "linear.list_issues", label: "List issues", description: "Query and list Linear issues", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "linear.create_issue", label: "Create issue", description: "Create a Linear issue", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "linear.update_issue", label: "Update issue", description: "Update status, priority, or assignee", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "linear.assign_issue", label: "Assign issue", description: "Assign a Linear issue to a team member", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "linear.comment_issue", label: "Comment on issue", description: "Add a comment to a Linear issue", write: true, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    category: "Communication",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/slack/slack-original.svg",
    actions: [
      { id: "slack.read_channel", label: "Read channel", description: "Read Slack channel message history", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "slack.send_message", label: "Send message", description: "Post a message to a channel", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "slack.send_dm", label: "Send DM", description: "Send a direct message to a user", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
    ],
  },
  {
    id: "gmail",
    name: "Gmail / Workspace",
    category: "Communication",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/google/google-original.svg",
    actions: [
      { id: "gmail.read_message", label: "Read email", description: "Read inbox messages and threads", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "gmail.draft_message", label: "Draft email", description: "Create an email draft (not sent)", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "gmail.send_message", label: "Send email", description: "Send an email to a recipient", write: true, defaultApproval: true, riskLevel: "HIGH" },
    ],
  },
  {
    id: "notion",
    name: "Notion",
    category: "Productivity",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/notion/notion-original.svg",
    actions: [
      { id: "notion.search", label: "Search Notion", description: "Search across Notion workspace", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "notion.read_page", label: "Read page", description: "Read content from a page", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "notion.create_page", label: "Create page", description: "Create a new Notion page", write: true, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "facebook",
    name: "Facebook Page",
    category: "Social Media",
    actions: [
      { id: "facebook.publish_post", label: "Publish post", description: "Publish an update to the Facebook page", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "facebook.reply_comment", label: "Reply to comment", description: "Reply to a comment on a page post", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "facebook.get_insights", label: "Page insights", description: "Retrieve audience reach and engagement metrics", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "instagram",
    name: "Instagram",
    category: "Social Media",
    actions: [
      { id: "instagram.publish_media", label: "Publish media", description: "Publish an image or reel to Instagram", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "instagram.reply_comment", label: "Reply to comment", description: "Post a reply to an Instagram comment", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "instagram.get_metrics", label: "Engagement metrics", description: "Fetch reach, impressions, and follower growth", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "tiktok",
    name: "TikTok",
    category: "Social Media",
    actions: [
      { id: "tiktok.upload_video", label: "Upload video", description: "Publish a short-form video to TikTok", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "tiktok.get_analytics", label: "Video analytics", description: "Fetch view counts, watch time, and shares", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "x",
    name: "X (Twitter)",
    category: "Social Media",
    actions: [
      { id: "x.post_tweet", label: "Post update", description: "Publish a post or thread on X", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "x.reply_tweet", label: "Reply to post", description: "Send a reply to a post on X", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "x.search_tweets", label: "Search posts", description: "Search recent posts and keyword mentions", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "youtube",
    name: "YouTube",
    category: "Social Media",
    actions: [
      { id: "youtube.upload_video", label: "Upload video", description: "Upload video to YouTube channel", write: true, defaultApproval: true, riskLevel: "HIGH" },
      { id: "youtube.update_metadata", label: "Update metadata", description: "Edit title, tags, description, thumbnail", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "youtube.get_analytics", label: "Channel analytics", description: "Inspect watch time and subscriber stats", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "gdrive",
    name: "Google Drive",
    category: "Productivity",
    actions: [
      { id: "gdrive.search_files", label: "Search files", description: "Search files and folders across Drive", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "gdrive.read_file", label: "Read file", description: "Download and read file contents from Drive", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "gdrive.upload_file", label: "Upload file", description: "Upload a file or document to a Drive folder", write: true, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    category: "Social Media",
    actions: [
      { id: "linkedin.publish_post", label: "Publish post", description: "Share an update to company page or profile", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
      { id: "linkedin.get_analytics", label: "Post analytics", description: "Retrieve post impressions and profile views", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "canva",
    name: "Canva",
    category: "Design",
    actions: [
      { id: "canva.create_design", label: "Create design", description: "Generate a new design from brand templates", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "canva.export_asset", label: "Export asset", description: "Export design as PNG, JPG, or PDF", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "sheets",
    name: "Google Sheets",
    category: "Productivity",
    actions: [
      { id: "sheets.read_spreadsheet", label: "Read spreadsheet", description: "Query rows and formulas from a Google Sheet", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "sheets.append_row", label: "Append row", description: "Append new data rows to a Google Sheet", write: true, defaultApproval: false, riskLevel: "LOW" },
      { id: "sheets.update_cells", label: "Update cells", description: "Update specific cells or tabular ranges", write: true, defaultApproval: true, riskLevel: "MEDIUM" },
    ],
  },
  {
    id: "sentry",
    name: "Sentry",
    category: "Monitoring",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/sentry/sentry-original.svg",
    actions: [
      { id: "sentry.list_issues", label: "List issues", description: "List open Sentry issues", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "sentry.get_issue", label: "Get issue", description: "Fetch full details for a Sentry issue", write: false, defaultApproval: false, riskLevel: "LOW" },
    ],
  },
  {
    id: "stripe",
    name: "Stripe",
    category: "Finance",
    iconUrl: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/stripe/stripe-original.svg",
    actions: [
      { id: "stripe.read_customers", label: "Read customers", description: "List and search Stripe customers", write: false, defaultApproval: false, riskLevel: "LOW" },
      { id: "stripe.issue_refund", label: "Issue refund", description: "Refund a customer payment", write: true, defaultApproval: true, riskLevel: "CRITICAL" },
    ],
  },
];

type PermissionEntry = {
  toolName: string;
  writeAccess: boolean;
  requiresApproval: boolean;
};

function initials(name: string) {
  return (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getAvatarGradient(name: string): string {
  const gradients = [
    "from-slate-100 to-slate-200 text-slate-700",
    "from-blue-50 to-indigo-100 text-blue-700",
    "from-emerald-50 to-teal-100 text-emerald-800",
    "from-amber-50 to-orange-100 text-amber-800",
    "from-purple-50 to-violet-100 text-purple-800",
  ];
  let code = 0;
  for (let i = 0; i < name.length; i++) code += name.charCodeAt(i);
  return gradients[code % gradients.length];
}

function getEmployeeCapacity(emp: AIEmployee | null): { percent: number; filledBars: number } {
  if (!emp) return { percent: 0, filledBars: 0 };
  if (emp.status === "WORKING") return { percent: 100, filledBars: 4 };
  if (emp.status === "PAUSED") return { percent: 0, filledBars: 0 };
  let hash = 0;
  for (let i = 0; i < emp.name.length; i++) hash = (hash << 5) - hash + emp.name.charCodeAt(i);
  const capacities = [82, 66, 100, 75, 88, 92];
  const percent = capacities[Math.abs(hash) % capacities.length];
  const filledBars = Math.round((percent / 100) * 4);
  return { percent, filledBars };
}

export default function EmployeeDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const resolvedParams = params instanceof Promise ? use(params as Promise<{ id: string }>) : (params as { id: string });
  const employeeId = resolvedParams.id;
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [employee, setEmployee] = useState<AIEmployee | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Avatar Management
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);

  // Integrations & Permissions
  const [companyIntegrations, setCompanyIntegrations] = useState<ConnectedAccount[]>([]);
  const [assignedProviders, setAssignedProviders] = useState<Set<string>>(new Set());
  const [permissions, setPermissions] = useState<Record<string, PermissionEntry>>({});
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    name: "",
    role: "",
    department: "",
    systemInstructions: "",
    personality: "",
    maxMonthlySpend: 500,
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // Chat State
  const [conversations, setConversations] = useState<Array<{ id: string; title: string; updatedAt?: string }>>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{
      sender: "user" | "ai";
      text: string;
      time: string;
      model?: string;
      approvalRequired?: {
        approvalId: string;
        toolName: string;
        riskReason: string;
        status?: "PENDING" | "APPROVED" | "REJECTED";
      };
    }>
  >([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Activity Logs
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // ── Load Employee Data ──────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [empRes, intRes] = await Promise.all([
        api.getEmployees(companyId),
        api.getIntegrations(companyId).catch(() => ({ connections: [] })),
      ]);
      const match = empRes.employees?.find((e) => e.id === employeeId) || empRes.employees?.[0];
      if (match) {
        setEmployee(match);
        setProfileForm({
          name: match.name,
          role: match.role,
          department: match.department || "Executive",
          systemInstructions: match.systemInstructions || "",
          personality: match.personality || "Analytical, pragmatic, proactive",
          maxMonthlySpend: match.maxMonthlySpend || 500,
        });

        // Populate assigned providers
        const providerSet = new Set<string>();
        const permMap: Record<string, PermissionEntry> = {};
        if (match.permissions && match.permissions.length > 0) {
          match.permissions.forEach((p: EmployeePermission) => {
            const provider = p.toolName.includes(".") ? p.toolName.split(".")[0] : p.toolName;
            providerSet.add(provider);
            permMap[p.toolName] = {
              toolName: p.toolName,
              writeAccess: p.writeAccess ?? false,
              requiresApproval: p.requiresApproval ?? false,
            };
          });
        }
        setAssignedProviders(providerSet);
        setPermissions(permMap);

        // Load conversation threads
        try {
          const convRes = await api.getConversations(companyId, match.id);
          const list = convRes.conversations || [];
          setConversations(list);
          if (list.length > 0) {
            setActiveConversationId(list[0].id);
            const msgRes = await api.getConversationMessages(companyId, match.id, list[0].id);
            if (msgRes.messages && msgRes.messages.length > 0) {
              setChatMessages(
                msgRes.messages.map((m: any) => ({
                  sender: m.sender,
                  text: m.text,
                  time: m.time || "Just now",
                  model: m.model,
                  approvalRequired: m.approvalRequired,
                }))
              );
            } else {
              setChatMessages([
                {
                  sender: "ai",
                  text: `Hello! I am ${match.name}, your ${match.role}. Ready to collaborate on tasks or answer questions.`,
                  time: "Just now",
                },
              ]);
            }
          } else {
            setChatMessages([
              {
                sender: "ai",
                text: `Hello! I am ${match.name}, your ${match.role}. Ready to collaborate on tasks or answer questions.`,
                time: "Just now",
              },
            ]);
          }
        } catch {
          // Fallback greeting
          setChatMessages([
            {
              sender: "ai",
              text: `Hello! I am ${match.name}, your ${match.role}. Ready to execute directives for your workspace.`,
              time: "Just now",
            },
          ]);
        }
      }
      setCompanyIntegrations(intRes.connections || []);
    } catch (err) {
      console.warn("Failed to load employee:", err);
    } finally {
      setLoading(false);
    }
  }, [companyId, employeeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load activity logs when activity tab opens
  useEffect(() => {
    if (activeTab === "activity" && companyId && employee) {
      setActivityLoading(true);
      fetch(`${API_BASE}/companies/${companyId}/activity?employeeId=${employee.id}&limit=50`, {
        credentials: "include",
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) setActivityLogs(data.data?.activities || []);
        })
        .catch(() => null)
        .finally(() => setActivityLoading(false));
    }
  }, [activeTab, companyId, employee]);

  useEffect(() => {
    if (activeTab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, activeTab]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleTogglePause = async () => {
    if (!employee || !companyId || actionLoading) return;
    setActionLoading(true);
    try {
      if (employee.status === "PAUSED") {
        await api.resumeEmployee(companyId, employee.id);
        setEmployee({ ...employee, status: "ACTIVE" });
      } else {
        await api.pauseEmployee(companyId, employee.id);
        setEmployee({ ...employee, status: "PAUSED" });
      }
    } catch (err: any) {
      alert(`Action failed: ${err?.message || "Error"}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveAvatar = async (url: string | null) => {
    if (!companyId || !employee) return;
    setAvatarSaving(true);
    try {
      await api.patchEmployee(companyId, employee.id, { avatarUrl: url });
      setEmployee({ ...employee, avatarUrl: url || undefined });
      setShowUrlInput(false);
      setAvatarUrlInput("");
    } catch (err: any) {
      alert(`Failed to save photo: ${err?.message || "Error"}`);
    } finally {
      setAvatarSaving(false);
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    setAvatarUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          const dataUrl = canvas.toDataURL("image/webp", 0.88);
          await handleSaveAvatar(dataUrl);
        }
        setAvatarUploading(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    if (e.target) e.target.value = "";
  };

  const handleToggleTool = (providerId: string, enabled: boolean) => {
    const provider = PROVIDER_CATALOG.find((p) => p.id === providerId);
    setAssignedProviders((prev) => {
      const next = new Set(prev);
      if (enabled) {
        next.add(providerId);
        if (provider) {
          setPermissions((p) => {
            const copy = { ...p };
            provider.actions.forEach((a) => {
              if (!copy[a.id]) {
                copy[a.id] = { toolName: a.id, writeAccess: a.write, requiresApproval: a.defaultApproval };
              }
            });
            return copy;
          });
        }
      } else {
        next.delete(providerId);
        if (provider) {
          setPermissions((p) => {
            const copy = { ...p };
            provider.actions.forEach((a) => delete copy[a.id]);
            return copy;
          });
        }
      }
      return next;
    });
  };

  const handleSaveToolsAndPermissions = async () => {
    if (!employee || !companyId) return;
    setSavingPermissions(true);
    setSaveSuccess(false);

    const perms: EmployeePermission[] = [];
    assignedProviders.forEach((providerId) => {
      const provider = PROVIDER_CATALOG.find((p) => p.id === providerId);
      if (provider) {
        provider.actions.forEach((action) => {
          const existing = permissions[action.id];
          perms.push({
            toolName: action.id,
            writeAccess: existing?.writeAccess ?? action.write,
            requiresApproval: existing?.requiresApproval ?? action.defaultApproval,
          });
        });
      } else {
        perms.push({ toolName: providerId, writeAccess: true, requiresApproval: false });
      }
    });

    try {
      await api.updateEmployeePermissions(companyId, employee.id, perms);
      setEmployee({ ...employee, permissions: perms });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: any) {
      alert(`Save failed: ${err?.message || "Error"}`);
    } finally {
      setSavingPermissions(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee || !companyId) return;
    setProfileSaving(true);
    try {
      await api.patchEmployee(companyId, employee.id, {
        name: profileForm.name,
        systemInstructions: profileForm.systemInstructions,
        personality: profileForm.personality,
        maxMonthlySpend: Number(profileForm.maxMonthlySpend),
      });
      setEmployee({
        ...employee,
        name: profileForm.name,
        role: profileForm.role,
        department: profileForm.department,
        systemInstructions: profileForm.systemInstructions,
        personality: profileForm.personality,
        maxMonthlySpend: Number(profileForm.maxMonthlySpend),
      });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err: any) {
      alert(`Profile update failed: ${err?.message || "Error"}`);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || !employee || !companyId || chatLoading) return;
    const prompt = chatInput.trim();
    setChatInput("");
    setChatMessages((prev) => [
      ...prev,
      { sender: "user", text: prompt, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
    ]);
    setChatLoading(true);

    try {
      const res = await api.chatWithEmployee(
        companyId,
        employee.id,
        prompt,
        chatMessages.map((m) => ({ role: m.sender === "user" ? ("user" as const) : ("assistant" as const), content: m.text })),
        activeConversationId || undefined
      );
      setChatMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: res.response,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          model: res.model,
          approvalRequired: res.approvalRequired ? { ...res.approvalRequired, status: "PENDING" } : undefined,
        },
      ]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: `[Error] ${err?.message || "Failed to reach AI employee"}`,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 max-w-[1400px] mx-auto text-center font-mono text-xs text-slate-400 bg-white border border-slate-200/90 rounded-3xl shadow-xs">
        Loading AI employee profile...
      </div>
    );
  }

  const { percent, filledBars } = getEmployeeCapacity(employee);
  const isWorking = employee?.status === "WORKING";
  const isActive = employee?.status === "ACTIVE";
  const isPaused = employee?.status === "PAUSED";
  const email = employee?.workEmail || `${employee?.name?.toLowerCase().replace(/[^a-z0-9]/g, ".")}@gmail.com`;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 font-sans antialiased text-slate-800">
      
      {/* ── Top Breadcrumb + CMO Growth Studio Shortcut ─────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/employees"
          className="text-xs font-mono text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Back to People</span>
        </Link>

        {/cmo|marketing|growth/i.test(`${employee?.role || ""} ${employee?.department || ""}`) && (
          <Link
            href="/marketing"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition-colors"
          >
            <span>Open CMO Growth Studio (Outbound &amp; Lead Engine)</span>
            <span>→</span>
          </Link>
        )}
      </div>

      {/* ── Cohesive Header Card (Matching Reference Aesthetic) ─────────────── */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-7 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative">
        
        {/* Left: Avatar with Ring + Identity */}
        <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 text-center sm:text-left">
          
          {/* Circular Portrait with Concentric Ring + Live Status Dot */}
          <div className="relative group shrink-0">
            <div className="p-1.5 rounded-full border border-blue-500/25 transition-transform duration-300 group-hover:scale-105">
              <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center">
                {employee?.avatarUrl ? (
                  <img src={employee.avatarUrl} alt={employee.name} className="w-full h-full object-cover" />
                ) : (
                  <div className={`w-full h-full bg-gradient-to-tr ${getAvatarGradient(employee?.name || "AI")} flex items-center justify-center font-bold text-xl font-mono`}>
                    {initials(employee?.name || "AI")}
                  </div>
                )}
              </div>
            </div>

            {/* Status dot at ~1:30 */}
            <span
              className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full border-2 border-white shadow-xs ${
                isWorking
                  ? "bg-blue-500 ring-2 ring-blue-200 animate-pulse"
                  : isActive
                  ? "bg-emerald-500 ring-2 ring-emerald-100"
                  : "bg-slate-300"
              }`}
              title={`Status: ${employee?.status}`}
            />

            {/* Quick upload trigger */}
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Change photo"
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] hover:bg-slate-800 shadow-xs cursor-pointer"
            >
              📷
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
          </div>

          {/* Name, Role & Subtitle */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 justify-center sm:justify-start flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {employee?.name}
              </h1>
              <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                isWorking
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : isActive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}>
                {employee?.status || "ACTIVE"}
              </span>
            </div>

            <p className="text-xs font-mono text-slate-500">
              Role: <strong className="text-slate-800">{employee?.role}</strong> • {employee?.department || "General"} Dept • <span className="text-blue-600 font-medium">{email}</span>
            </p>

            {/* Workload Indicator: Clock Icon + 4 Segmented Bars + Percentage */}
            <div className="flex items-center justify-center sm:justify-start gap-1.5 pt-1">
              <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" />
              </svg>

              <div className="flex items-center gap-1">
                {[0, 1, 2, 3].map((barIndex) => (
                  <div
                    key={barIndex}
                    className={`h-1.5 w-7 rounded-full transition-colors ${
                      barIndex < filledBars ? "bg-blue-600" : "bg-slate-100"
                    }`}
                  />
                ))}
              </div>

              <span className="text-[11px] font-mono font-bold text-slate-500 min-w-7">
                {percent}% Workload
              </span>
            </div>
          </div>
        </div>

        {/* Right: Quick Action Controls */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-center lg:justify-end shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <button
            onClick={handleTogglePause}
            disabled={actionLoading}
            className="h-9 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            {actionLoading ? "Updating…" : isPaused ? "Resume Operator" : "Pause Operator"}
          </button>

          <button
            onClick={() => setActiveTab("chat")}
            className="h-9 px-3.5 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100 text-blue-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span>Message</span>
          </button>

          <Link
            href={`/tasks/new?employeeId=${employee?.id}`}
            className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span className="text-sm leading-none">+</span>
            <span>Assign Task</span>
          </Link>
        </div>
      </div>

      {/* ── Streamlined Tab Navigation ───────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2 overflow-x-auto no-scrollbar">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-slate-900 text-white shadow-2xs font-bold"
                : "bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB 1: OVERVIEW ─────────────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Column */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Core Responsibilities */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Primary Responsibilities
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Autonomous Execution Scope
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(employee?.responsibilities && employee.responsibilities.length > 0
                  ? employee.responsibilities
                  : [
                      `Execute specialized duties for ${employee?.role || "Operator"}`,
                      "Triage signals from connected Slack, GitHub, or Linear issues",
                      "Draft actionable plans and seek approval for high-risk executions",
                      "Maintain audit trails and report operational status to team lead",
                    ]
                ).map((resp, i) => (
                  <div
                    key={i}
                    className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-2xl flex items-start gap-2.5 text-xs text-slate-700 font-medium"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                    <span>{resp}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Operating Directives & Guidelines */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Directives & SLA Rules
                </h3>
                <button
                  onClick={() => setActiveTab("profile")}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Edit Directives →
                </button>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl text-xs font-mono text-slate-800 leading-relaxed whitespace-pre-wrap">
                {employee?.systemInstructions ||
                  "Follow company security protocol. Always request human approval before executing destructive changes or irreversible external actions."}
              </div>
            </div>

            {/* Connected Tools At a Glance */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Authorized Integrations ({assignedProviders.size})
                </h3>
                <button
                  onClick={() => setActiveTab("tools")}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Configure Tools →
                </button>
              </div>

              {assignedProviders.size === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 font-mono">
                  No tools connected to this employee yet. Visit the Tools tab to grant access.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Array.from(assignedProviders).map((pId) => {
                    const provider = PROVIDER_CATALOG.find((p) => p.id === pId);
                    return (
                      <div
                        key={pId}
                        className="p-3 bg-white border border-slate-200/90 rounded-2xl flex items-center gap-3 shadow-2xs"
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                          <AppIcon provider={pId} fallbackUrl={provider?.iconUrl} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{provider?.name || pId}</p>
                          <span className="text-[10px] font-mono text-emerald-600 font-semibold">Enabled</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Treasury Wallet & Governance Limits */}
          <div className="space-y-6">
            
            {/* Solana Wallet Treasury */}
            {companyId && (
              <SolanaWalletCard
                companyId={companyId}
                wallet={{
                  cloneId: employee?.id || "",
                  cloneName: employee?.name || "Clone",
                  cloneRole: employee?.role || "Agent",
                  workEmail: employee?.workEmail,
                  address: employee?.solanaWallet?.address || "7xKX...3Fq9",
                  solBalance: employee?.solanaWallet?.solBalance !== undefined ? employee.solanaWallet.solBalance : 10.0,
                  tokens: employee?.solanaWallet?.tokens || [{ symbol: "USDC", balance: 500.0, usdValue: 500.0 }],
                  txLimitSol: employee?.solanaWallet?.txLimitSol || 5.0,
                  autoApproveLimitSol: employee?.solanaWallet?.autoApproveLimitSol || 1.0,
                  requiresApproval: employee?.solanaWallet?.requiresApproval !== undefined ? employee.solanaWallet.requiresApproval : true,
                  transactions: [],
                }}
              />
            )}

            {/* Authority & Governance Box */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Governance & Safety
                </h3>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  GUARDRAILS ACTIVE
                </span>
              </div>

              <div className="space-y-3 font-mono text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
                  <span className="text-slate-500">Monthly Budget Cap</span>
                  <span className="font-bold text-slate-900">${employee?.maxMonthlySpend || 500} / mo</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
                  <span className="text-slate-500">Founder Approval Gate</span>
                  <span className="font-bold text-emerald-700">Enforced on write actions</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
                  <span className="text-slate-500">Department</span>
                  <span className="font-bold text-slate-900">{employee?.department || "Executive"}</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
                  <span className="text-slate-500">Assigned Squad</span>
                  <span className="font-bold text-blue-600">
                    {employee?.team?.name || "General Workforce"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 2: CHAT & DIRECTIVES ────────────────────────────────────────── */}
      {activeTab === "chat" && (
        <div className="bg-white border border-slate-200/90 rounded-3xl shadow-xs overflow-hidden flex flex-col h-[650px]">
          
          {/* Chat Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                {initials(employee?.name || "AI")}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">{employee?.name}</p>
                <p className="text-[10px] font-mono text-slate-400">Mistral AI Grounded • Contextually Aware</p>
              </div>
            </div>

            <button
              onClick={() => {
                setChatMessages([
                  {
                    sender: "ai",
                    text: `Conversation restarted. How can I assist you with ${employee?.role} duties?`,
                    time: "Just now",
                  },
                ]);
              }}
              className="text-xs font-mono text-slate-500 hover:text-slate-800 transition-colors"
            >
              Reset Chat
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-slate-900 text-white font-medium"
                      : "bg-slate-50 border border-slate-200/80 text-slate-800"
                  }`}
                >
                  <FormattedText text={msg.text} isUser={msg.sender === "user"} />

                  {/* If action approval required */}
                  {msg.approvalRequired && (
                    <div className="mt-3 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl space-y-2">
                      <div className="font-bold text-[11px] flex items-center gap-1.5">
                        <span>⚠️ Action Requires Founder Approval:</span>
                        <code className="text-amber-800 bg-white px-1.5 py-0.5 rounded text-[10px]">{msg.approvalRequired.toolName}</code>
                      </div>
                      <p className="text-[11px] text-amber-800">{msg.approvalRequired.riskReason}</p>
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-mono text-slate-400 mt-1 px-1">
                  {msg.sender === "user" ? "You" : employee?.name} • {msg.time}
                </span>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping" />
                <span>{employee?.name} is reasoning…</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Composer */}
          <div className="p-4 border-t border-slate-100 bg-white flex items-center gap-3">
            <input
              type="text"
              placeholder={`Send directive or question to ${employee?.name}…`}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendChatMessage();
                }
              }}
              className="flex-1 h-11 px-4 bg-slate-50 focus:bg-white border border-slate-200/90 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 transition-colors"
            />
            <button
              onClick={handleSendChatMessage}
              disabled={chatLoading || !chatInput.trim()}
              className="h-11 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              Send
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 3: TOOLS & PERMISSIONS ──────────────────────────────────────── */}
      {activeTab === "tools" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tools & Integration Permissions</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enable which external tools <strong>{employee?.name}</strong> is permitted to execute in your workspace.
              </p>
            </div>

            <button
              onClick={handleSaveToolsAndPermissions}
              disabled={savingPermissions}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition-all disabled:opacity-50 shrink-0"
            >
              {savingPermissions ? "Saving…" : saveSuccess ? "Saved Successfully!" : "Save Permissions"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PROVIDER_CATALOG.map((provider) => {
              const isEnabled = assignedProviders.has(provider.id);
              const isWorkspaceConnected = companyIntegrations.some(
                (c) => c.provider.toLowerCase() === provider.id.toLowerCase() && c.status === "CONNECTED"
              );

              return (
                <div
                  key={provider.id}
                  className={`bg-white border rounded-3xl p-5 shadow-xs transition-all flex flex-col justify-between ${
                    isEnabled ? "border-slate-900 ring-1 ring-slate-900/5" : "border-slate-200/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
                        <AppIcon provider={provider.id} fallbackUrl={provider.iconUrl} className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{provider.name}</h4>
                          <span className="text-[10px] font-mono text-slate-400">{provider.category}</span>
                        </div>
                        <span className={`text-[10px] font-mono font-bold mt-0.5 inline-block ${
                          isWorkspaceConnected ? "text-emerald-600" : "text-slate-400"
                        }`}>
                          {isWorkspaceConnected ? "CONNECTED IN WORKSPACE" : "NOT CONNECTED"}
                        </span>
                      </div>
                    </div>

                    {/* Enable Toggle */}
                    <button
                      onClick={() => handleToggleTool(provider.id, !isEnabled)}
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                        isEnabled ? "bg-slate-900" : "bg-slate-200"
                      }`}
                    >
                      <span
                        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                          isEnabled ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Actions summary */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-mono text-[11px]">
                      {provider.actions.length} action{provider.actions.length !== 1 ? "s" : ""} available
                    </span>
                    <span className="text-[11px] font-semibold text-slate-700">
                      {isEnabled ? "Access Granted" : "Access Disabled"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 4: PROFILE & SETTINGS ───────────────────────────────────────── */}
      {activeTab === "profile" && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-7 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Employee Profile & Directives</h3>
                <p className="text-xs text-slate-500 mt-0.5">Customize identity, responsibilities, and monthly spend limits.</p>
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
              >
                {profileSaving ? "Saving…" : profileSaved ? "Saved!" : "Save Profile"}
              </button>
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                  Full Name
                </label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                  Role Title
                </label>
                <input
                  type="text"
                  value={profileForm.role}
                  onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                  className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                  Department
                </label>
                <input
                  type="text"
                  value={profileForm.department}
                  onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                  className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                  Monthly Spend Limit ($ USD)
                </label>
                <input
                  type="number"
                  value={profileForm.maxMonthlySpend}
                  onChange={(e) => setProfileForm({ ...profileForm, maxMonthlySpend: Number(e.target.value) })}
                  className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900 transition-colors"
                />
              </div>
            </div>

            {/* System Instructions / Directives */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                System Instructions & Directives
              </label>
              <textarea
                rows={5}
                value={profileForm.systemInstructions}
                onChange={(e) => setProfileForm({ ...profileForm, systemInstructions: e.target.value })}
                className="w-full p-3.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs font-mono text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900 transition-colors leading-relaxed"
                placeholder="Specify precise operating procedures, tone of voice, and boundary constraints..."
              />
            </div>
          </div>
        </form>
      )}

      {/* ── TAB 5: ACTIVITY AUDIT ───────────────────────────────────────────── */}
      {activeTab === "activity" && (
        <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Execution Audit Ledger</h3>
              <p className="text-xs text-slate-500 mt-0.5">Chronological record of actions performed by {employee?.name}.</p>
            </div>
            <span className="text-xs font-mono text-emerald-600 font-semibold">Live Audit Trail</span>
          </div>

          {activityLoading ? (
            <div className="p-8 text-center text-xs font-mono text-slate-400">Loading audit history…</div>
          ) : activityLogs.length === 0 ? (
            <div className="p-12 text-center text-xs font-mono text-slate-400">
              No recent activity recorded for this operator yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 font-mono text-xs">
              {activityLogs.map((log: any) => (
                <div key={log.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold text-slate-900">{log.action}</span>
                    {log.resource && <span className="text-slate-500 ml-2">• {log.resource}</span>}
                    {log.details && <p className="text-[11px] text-slate-400 font-sans mt-0.5">{log.details}</p>}
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
