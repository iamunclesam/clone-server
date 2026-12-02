"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { LlouraLogoMark } from "@/components/LlouraLogo";

type OnboardingStepId =
  | "workspace"
  | "connect"
  | "discover"
  | "report"
  | "team"
  | "permissions"
  | "plan"
  | "complete";

const STEP_DEFINITIONS: Array<{ id: OnboardingStepId; number: number; label: string; shortLabel: string }> = [
  { id: "workspace", number: 1, label: "Create Workspace", shortLabel: "Workspace" },
  { id: "connect", number: 2, label: "Connect Apps", shortLabel: "Integrations" },
  { id: "discover", number: 3, label: "Product Discovery", shortLabel: "Discovery" },
  { id: "report", number: 4, label: "Intelligence Report", shortLabel: "Report" },
  { id: "team", number: 5, label: "Configure AI Team", shortLabel: "AI Team" },
  { id: "permissions", number: 6, label: "Review Permissions", shortLabel: "Permissions" },
  { id: "plan", number: 7, label: "Approve Starting Plan", shortLabel: "Starting Plan" },
  { id: "complete", number: 8, label: "Loura Overview", shortLabel: "Launch" },
];

const BUSINESS_STAGES = [
  { value: "idea", label: "Idea / Pre-Product", desc: "Validating concept and architecture" },
  { value: "mvp", label: "MVP / Alpha", desc: "Building core product with early testers" },
  { value: "early", label: "Early Traction / Seed", desc: "Live users, iterating on product-market fit" },
  { value: "growth", label: "Growth / Scaling", desc: "Scaling engineering, GTM, and operations" },
];

type ExecutiveConfig = {
  key: string;
  selected: boolean;
  name: string;
  role: string;
  department: string;
  reportingToRole: string;
  personality: string;
  responsibilities: string[];
  goals: string[];
  allowedIntegrations: string[];
  knowledgeScopes: string[];
  maxMonthlySpend: number;
  teamConductNotes: string;
  recommendedReason?: string;
};

const DEFAULT_EXECUTIVES: Record<string, ExecutiveConfig> = {
  CTO: {
    key: "CTO",
    selected: true,
    name: "Alex",
    role: "Chief Technology Officer (CTO)",
    department: "Engineering",
    reportingToRole: "Loura (Company Intelligence) & Founder",
    personality: "Analytical, architecture-first, pragmatic, obsessed with reliability and clean systems.",
    responsibilities: [
      "Own technical architecture, repository structure, and code quality",
      "Review pull requests, triage bugs, and resolve technical debt",
      "Coordinate engineering sprints and deployment safety",
    ],
    goals: ["Improve engineering velocity", "Eliminate high-risk technical blockers"],
    allowedIntegrations: ["github", "linear", "sentry", "slack"],
    knowledgeScopes: ["engineering", "product", "general"],
    maxMonthlySpend: 1000,
    teamConductNotes: "Never claim code or deployments succeeded without verified CI/GitHub evidence.",
    recommendedReason: "Recommended for architecture, code review, technical issues, and engineering coordination.",
  },
  CMO: {
    key: "CMO",
    selected: true,
    name: "Maya",
    role: "Chief Marketing Officer (CMO)",
    department: "Marketing & Growth",
    reportingToRole: "Loura (Company Intelligence) & Founder",
    personality: "Creative, customer-obsessed, data-driven storyteller focused on measurable growth.",
    responsibilities: [
      "Lead product positioning, messaging, and launch campaigns",
      "Analyze customer insights, funnel performance, and content strategy",
      "Coordinate outbound communications and GTM collateral",
    ],
    goals: ["Accelerate qualified user acquisition", "Sharpen product positioning"],
    allowedIntegrations: ["hubspot", "notion", "gmail", "slack"],
    knowledgeScopes: ["growth", "product", "general"],
    maxMonthlySpend: 800,
    teamConductNotes: "Require founder approval before sending external customer campaigns or emails.",
    recommendedReason: "Recommended for positioning, marketing strategy, campaigns, content, and growth analysis.",
  },
  COO: {
    key: "COO",
    selected: true,
    name: "Jordan",
    role: "Chief Operating Officer (COO)",
    department: "Operations",
    reportingToRole: "Loura (Company Intelligence) & Founder",
    personality: "Structured, proactive, disciplined operator focused on execution cadence and follow-through.",
    responsibilities: [
      "Coordinate cross-functional workflows, roadmaps, and task dependencies",
      "Track operational blockers, meeting follow-ups, and SOP documentation",
      "Maintain workspace hygiene and weekly founder briefings with Loura",
    ],
    goals: ["Streamline cross-team execution", "Zero dropped follow-ups or blockers"],
    allowedIntegrations: ["linear", "notion", "calendar", "gmail", "slack"],
    knowledgeScopes: ["operations", "product", "general"],
    maxMonthlySpend: 800,
    teamConductNotes: "Surface blockers immediately and verify all task completions against source systems.",
    recommendedReason: "Recommended for operations, coordination, processes, and follow-ups.",
  },
  CFO: {
    key: "CFO",
    selected: false,
    name: "Marcus",
    role: "Chief Financial Officer (CFO)",
    department: "Finance",
    reportingToRole: "Loura (Company Intelligence) & Founder",
    personality: "Rigorous, conservative, detail-oriented steward of runway and unit economics.",
    responsibilities: [
      "Monitor SaaS spend, unit economics, and payment operations",
      "Enforce budget thresholds and audit financial transactions",
    ],
    goals: ["Optimize burn multiple and unit economics"],
    allowedIntegrations: ["stripe", "notion", "slack"],
    knowledgeScopes: ["growth", "operations", "general"],
    maxMonthlySpend: 500,
    teamConductNotes: "All financial actions require explicit founder approval.",
    recommendedReason: "Optional specialist for Stripe revenue insights, spend governance, and runway analysis.",
  },
};

function OnboardingWizardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeCompany, refreshState } = useAuth();

  const [currentStep, setCurrentStep] = useState<OnboardingStepId>("workspace");
  const [companyId, setCompanyId] = useState<string>("");
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: "info" | "error" | "success"; message: string; recovery?: string } | null>(null);

  // Step 1: Workspace state
  const [wsName, setWsName] = useState("");
  const [wsWebsite, setWsWebsite] = useState("");
  const [wsDescription, setWsDescription] = useState("");
  const [wsStage, setWsStage] = useState("early");
  const [wsGoalsInput, setWsGoalsInput] = useState("Ship core product roadmap\nAcquire first 100 paying customers");
  const [wsChallengesInput, setWsChallengesInput] = useState("Limited founder bandwidth across engineering and ops\nNeed clearer visibility into bugs and priorities");
  const [wsGithubRepo, setWsGithubRepo] = useState("");
  const [wsFieldErrors, setWsFieldErrors] = useState<Record<string, string>>({});

  // Step 2: Integrations state
  const [catalog, setCatalog] = useState<any[]>([]);
  const [connectedProviders, setConnectedProviders] = useState<any[]>([]);
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null);
  const [loadingIntegrations, setLoadingIntegrations] = useState<boolean>(false);

  // Step 3 & 4: Discovery & Intelligence Report state
  const [discoveryRun, setDiscoveryRun] = useState<any>(null);
  const [report, setReport] = useState<any>(null);
  const [findings, setFindings] = useState<any[]>([]);
  const [facts, setFacts] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [startingDiscovery, setStartingDiscovery] = useState<boolean>(false);
  const [editingFindingId, setEditingFindingId] = useState<string | null>(null);
  const [editingFindingDraft, setEditingFindingDraft] = useState<{
    title: string;
    summary: string;
    suggestedOwnerRole: string;
    expectedOutcome: string;
  }>({ title: "", summary: "", suggestedOwnerRole: "CTO", expectedOutcome: "" });

  // Step 5: AI Team state
  const [executives, setExecutives] = useState<Record<string, ExecutiveConfig>>(DEFAULT_EXECUTIVES);
  const [expandedExecKey, setExpandedExecKey] = useState<string | null>("CTO");
  const [customRolePrompt, setCustomRolePrompt] = useState("");
  const [parsingCustomClone, setParsingCustomClone] = useState(false);
  const [customClones, setCustomClones] = useState<Array<{
    name: string;
    role: string;
    department: string;
    personality: string;
    responsibilities: string[];
    requiredIntegrations: string[];
  }>>([]);

  // Step 6: Permissions Review state
  const [permissionProfiles, setPermissionProfiles] = useState<any[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);

  // Step 7: Starting Plan state
  const [selectedFindingIdsForPlan, setSelectedFindingIdsForPlan] = useState<string[]>([]);
  const [customPlanTaskTitle, setCustomPlanTaskTitle] = useState("");
  const [customPlanTaskOutcome, setCustomPlanTaskOutcome] = useState("");
  const [customPlanTaskOwnerRole, setCustomPlanTaskOwnerRole] = useState("CTO");
  const [customPlanTaskApproval, setCustomPlanTaskApproval] = useState(false);
  const [customPlanTasks, setCustomPlanTasks] = useState<Array<{
    title: string;
    expectedOutcome: string;
    suggestedOwnerRole: string;
    approvalRequired: boolean;
  }>>([]);

  const loadWorkspaceOnboardingState = useCallback(async (cid: string, overrideStep?: OnboardingStepId) => {
    try {
      const [progressRes, intRes, discRes] = await Promise.all([
        api.getOnboardingProgress(cid).catch(() => null),
        api.getIntegrations(cid).catch(() => ({ connections: [], catalog: [] })),
        api.getDiscoveryStatus(cid).catch(() => null),
      ]);

      if (progressRes?.company) {
        const c = progressRes.company as any;
        setWsName(c.name || "");
        setWsWebsite(c.websiteUrl || "");
        setWsDescription(c.productDescription || "");
        setWsStage(c.businessStage || "early");
        if (Array.isArray(c.goals) && c.goals.length > 0) setWsGoalsInput(c.goals.join("\n"));
        if (Array.isArray(c.challenges) && c.challenges.length > 0) setWsChallengesInput(c.challenges.join("\n"));
        setWsGithubRepo(c.githubRepo || "");

        const savedStep = (overrideStep || (c.onboardingStep as OnboardingStepId) || "workspace") as OnboardingStepId;
        if (STEP_DEFINITIONS.some((s) => s.id === savedStep)) {
          setCurrentStep(savedStep);
        }
      }

      if (intRes?.catalog) setCatalog(intRes.catalog);
      if (intRes?.connections) setConnectedProviders(intRes.connections.filter((c: any) => c.status === "CONNECTED"));

      if (discRes) {
        setDiscoveryRun(discRes.run || null);
        setReport(discRes.report || null);
        setFindings(discRes.findings || []);
        setFacts(discRes.facts || []);
        setSources(discRes.sources || []);

        const defaultPlanIds = (discRes.findings || [])
          .filter((f: any) => f.status !== "REJECTED")
          .map((f: any) => f.id);
        setSelectedFindingIdsForPlan((prev) => (prev.length > 0 ? prev : defaultPlanIds));
      }

      if (progressRes?.recommendedTeam) {
        setExecutives((prev) => {
          const next = { ...prev };
          for (const rec of progressRes.recommendedTeam || []) {
            if (next[rec.key]) {
              next[rec.key] = {
                ...next[rec.key],
                recommendedReason: rec.reason,
                allowedIntegrations: rec.suggestedIntegrations || next[rec.key].allowedIntegrations,
                knowledgeScopes: rec.knowledgeScopes || next[rec.key].knowledgeScopes,
              };
            }
          }
          return next;
        });
      }
    } catch (err: any) {
      console.warn("Failed to load onboarding state:", err?.message);
    }
  }, []);

  useEffect(() => {
    const connectedParam = searchParams?.get("connected");
    const oauthErrParam = searchParams?.get("oauthError");
    const providerParam = searchParams?.get("provider");

    let initialCid = activeCompany?.id || "";
    if (!initialCid && typeof window !== "undefined") {
      initialCid = localStorage.getItem("clone_active_company_id") || "";
    }

    if (connectedParam) {
      setStatusBanner({
        type: "success",
        message: `${connectedParam.toUpperCase()} was verified and connected to your workspace.`,
      });
    } else if (oauthErrParam) {
      setStatusBanner({
        type: "error",
        message: `Failed to connect ${providerParam || "integration"}: ${oauthErrParam}`,
        recovery: "Verify your OAuth credentials and redirect URI, try connecting again, or click 'Skip for now' to continue onboarding.",
      });
    }

    if (initialCid) {
      setCompanyId(initialCid);
      loadWorkspaceOnboardingState(initialCid, connectedParam || oauthErrParam ? "connect" : undefined).finally(() =>
        setLoadingInitial(false)
      );
    } else {
      setLoadingInitial(false);
    }
  }, [activeCompany?.id, loadWorkspaceOnboardingState, searchParams]);

  // Poll discovery status while on 'discover' or 'report' step and run is RUNNING/QUEUED
  const activeRunId = discoveryRun?.id;
  const activeRunStatus = discoveryRun?.status;
  useEffect(() => {
    if (!companyId || (currentStep !== "discover" && currentStep !== "report")) return;
    if (!activeRunStatus || !["QUEUED", "RUNNING"].includes(activeRunStatus)) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await api.getDiscoveryStatus(companyId);
        if (cancelled) return;
        setDiscoveryRun(res.run);
        setReport(res.report);
        setFindings(res.findings || []);
        setFacts(res.facts || []);
        setSources(res.sources || []);
        if (res.findings?.length) {
          setSelectedFindingIdsForPlan(res.findings.filter((f: any) => f.status !== "REJECTED").map((f: any) => f.id));
        }
      } catch {
        // Ignore transient polling error
      }
    };

    const timer = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [companyId, currentStep, activeRunId, activeRunStatus]);

  // Load permissions review when entering step 6
  useEffect(() => {
    if (!companyId || currentStep !== "permissions") return;
    setLoadingPermissions(true);
    api
      .getOnboardingPermissions(companyId)
      .then((res) => {
        setPermissionProfiles(res.employees || []);
      })
      .catch((err) => {
        setStatusBanner({ type: "error", message: err?.message || "Could not load Clone permissions." });
      })
      .finally(() => setLoadingPermissions(false));
  }, [companyId, currentStep]);

  const navigateToStep = async (nextStep: OnboardingStepId, draftPatch?: Record<string, unknown>) => {
    setStatusBanner(null);
    setCurrentStep(nextStep);
    if (companyId) {
      await api.saveOnboardingProgress(companyId, { step: nextStep, draft: draftPatch }).catch(() => null);
    }
  };

  // ─── Step 1 Handler: Save / Create Workspace ─────────────────────────────────
  const handleWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    const errors: Record<string, string> = {};
    if (wsName.trim().length < 2) {
      errors.name = "Please enter a company or product name (at least 2 characters).";
    }
    if (wsWebsite.trim() && !/^https?:\/\/.+/i.test(wsWebsite.trim())) {
      errors.websiteUrl = "Website URL must start with http:// or https://";
    }
    if (wsDescription.trim().length < 10) {
      errors.productDescription = "Describe what your product does in at least 10 characters so Loura can build your company model.";
    }
    if (Object.keys(errors).length > 0) {
      setWsFieldErrors(errors);
      return;
    }
    setWsFieldErrors({});
    setSaving(true);

    try {
      const goals = wsGoalsInput.split("\n").map((s) => s.trim()).filter(Boolean);
      const challenges = wsChallengesInput.split("\n").map((s) => s.trim()).filter(Boolean);

      const res = await api.createWorkspace({
        name: wsName.trim(),
        websiteUrl: wsWebsite.trim() || undefined,
        productDescription: wsDescription.trim(),
        businessStage: wsStage,
        goals,
        challenges,
        githubRepo: wsGithubRepo.trim() || undefined,
        companyId: companyId || undefined,
      } as any);

      const createdId = res.company.id;
      setCompanyId(createdId);
      if (typeof window !== "undefined") {
        localStorage.setItem("clone_active_company_id", createdId);
      }
      await refreshState().catch(() => null);

      setLoadingIntegrations(true);
      const intRes = await api.getIntegrations(createdId).catch(() => ({ connections: [], catalog: [] }));
      setCatalog(intRes.catalog || []);
      setConnectedProviders((intRes.connections || []).filter((c: any) => c.status === "CONNECTED"));
      setLoadingIntegrations(false);

      setCurrentStep("connect");
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || "Failed to save workspace configuration.",
        recovery: "Check your fields and try again. Your draft inputs are preserved.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── Step 2 Handler: Connect Integration ─────────────────────────────────────
  const handleConnectIntegration = async (providerId: string) => {
    if (!companyId) return;
    setStatusBanner(null);
    setConnectingProvider(providerId);
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("clone_onboarding_oauth_return", "/onboarding");
      }
      const res = await api.connectIntegration(companyId, providerId, { returnTo: "/onboarding" });
      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || `Could not initiate OAuth for ${providerId}.`,
        recovery: `Ensure ${providerId.toUpperCase()}_CLIENT_ID and ${providerId.toUpperCase()}_CLIENT_SECRET are configured, or click "Skip Optional Integrations" below to continue.`,
      });
      setConnectingProvider(null);
    }
  };

  // ─── Step 2 -> 3 Handler: Start or Force Re-run Discovery ────────────────────
  const handleProceedToDiscovery = async (skipIntegrations = false, options?: { force?: boolean }) => {
    if (!companyId) return;
    const isRerun = Boolean(options?.force);
    setStatusBanner(null);
    setStartingDiscovery(true);
    try {
      // Refresh live connected integrations so newly linked apps are always included
      const intRes = await api.getIntegrations(companyId).catch(() => null);
      const liveConnected = intRes?.connections
        ? intRes.connections.filter((c: any) => c.status === "CONNECTED")
        : connectedProviders;
      if (intRes?.catalog) setCatalog(intRes.catalog);
      if (intRes?.connections) setConnectedProviders(liveConnected);

      if (!isRerun) {
        await api.saveOnboardingProgress(companyId, {
          step: "discover",
          draft: { skippedIntegrations: skipIntegrations, connectedCount: liveConnected.length },
        });
      }
      setCurrentStep("discover");

      if (isRerun) {
        setDiscoveryRun((prev: any) => ({
          ...(prev || {}),
          status: "RUNNING",
          progress: { totalSteps: Math.max(liveConnected.length, 1) + 2, completedSteps: 0, currentStep: "starting", percent: 5 },
          sourceResults: liveConnected.map((c: any) => ({ provider: c.provider, status: "PENDING", documentsFound: 0 })),
        }));
      }

      const providerKey = liveConnected.map((c: any) => c.provider).sort().join("-") || "workspace-only";
      const res = await api.startDiscovery(companyId, {
        idempotencyKey: isRerun
          ? `rerun-${companyId}-${Date.now()}`
          : `onboard-discover-${companyId}-${providerKey}`,
        awaitCompletion: liveConnected.length === 0,
        force: isRerun,
      });

      setDiscoveryRun(res.run);
      if (res.report) setReport(res.report);

      // Pull full refreshed artifacts when already complete or workspace-only
      if (!res.run || !["QUEUED", "RUNNING"].includes(res.run.status)) {
        const status = await api.getDiscoveryStatus(companyId);
        setDiscoveryRun(status.run);
        setReport(status.report);
        setFindings(status.findings || []);
        setFacts(status.facts || []);
        setSources(status.sources || []);
        if (status.findings?.length) {
          setSelectedFindingIdsForPlan(status.findings.filter((f: any) => f.status !== "REJECTED").map((f: any) => f.id));
        }
        if (isRerun) {
          setStatusBanner({
            type: "success",
            message: "Discovery completed and your Product Intelligence Report has been refreshed.",
          });
        }
      }
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || "Discovery encountered an issue starting.",
        recovery: "You can retry discovery or proceed directly to the Product Intelligence Report using your workspace context.",
      });
    } finally {
      setStartingDiscovery(false);
    }
  };

  const handleCancelDiscovery = async () => {
    if (!companyId || !discoveryRun?.id) return;
    try {
      const res = await api.cancelDiscovery(companyId, discoveryRun.id);
      setDiscoveryRun(res.run);
      setStatusBanner({
        type: "info",
        message: "Discovery run cancelled. You can still review available findings or proceed to configure your AI team.",
      });
    } catch (err: any) {
      setStatusBanner({ type: "error", message: err?.message || "Could not cancel discovery run." });
    }
  };

  // ─── Step 4 Handlers: Approve / Reject / Reprioritize Findings ───────────────
  const handleFindingAction = async (findingId: string, patch: { status?: string; priority?: number }) => {
    if (!companyId) return;
    try {
      const res = await api.updateFinding(companyId, findingId, patch);
      setFindings((prev) =>
        prev
          .map((f) => (f.id === findingId ? res.finding : f))
          .sort((a, b) => (a.priority || 50) - (b.priority || 50))
      );
      if (patch.status === "REJECTED") {
        setSelectedFindingIdsForPlan((prev) => prev.filter((id) => id !== findingId));
      } else if (patch.status === "APPROVED") {
        setSelectedFindingIdsForPlan((prev) => (prev.includes(findingId) ? prev : [...prev, findingId]));
      }
    } catch (err: any) {
      setStatusBanner({ type: "error", message: err?.message || "Failed to update finding." });
    }
  };

  const handleSaveFindingEdit = async (findingId: string) => {
    if (!companyId) return;
    try {
      const res = await api.updateFinding(companyId, findingId, {
        title: editingFindingDraft.title,
        summary: editingFindingDraft.summary,
        suggestedOwnerRole: editingFindingDraft.suggestedOwnerRole,
        expectedOutcome: editingFindingDraft.expectedOutcome,
        status: "APPROVED",
      });
      setFindings((prev) => prev.map((f) => (f.id === findingId ? res.finding : f)));
      setEditingFindingId(null);
    } catch (err: any) {
      setStatusBanner({ type: "error", message: err?.message || "Could not update recommendation." });
    }
  };

  // ─── Step 5 Handlers: AI Team Provisioning ───────────────────────────────────
  const handleAddCustomCloneViaPrompt = async () => {
    if (!customRolePrompt.trim()) return;
    setParsingCustomClone(true);
    setStatusBanner(null);
    try {
      const res = await api.parseCustomClone(customRolePrompt.trim(), wsWebsite || "company.com");
      const p = res.profile;
      setCustomClones((prev) => [
        ...prev,
        {
          name: p.name || "Riley",
          role: p.role || "Specialist Clone",
          department: p.department || "Operations",
          personality: p.personality || "Methodical, collaborative, evidence-driven.",
          responsibilities: Array.isArray(p.responsibilities) && p.responsibilities.length > 0
            ? p.responsibilities
            : [customRolePrompt.trim()],
          requiredIntegrations: Array.isArray(p.requiredIntegrations) && p.requiredIntegrations.length > 0
            ? p.requiredIntegrations.map((i: string) => i.toLowerCase())
            : ["slack", "notion"],
        },
      ]);
      setCustomRolePrompt("");
    } catch {
      // Fallback deterministic custom clone creation if LLM parser is offline
      setCustomClones((prev) => [
        ...prev,
        {
          name: "Riley",
          role: customRolePrompt.trim().slice(0, 60),
          department: "Operations",
          personality: "Proactive, analytical, transparent specialist.",
          responsibilities: [customRolePrompt.trim()],
          requiredIntegrations: ["slack", "notion", "github"],
        },
      ]);
      setCustomRolePrompt("");
    } finally {
      setParsingCustomClone(false);
    }
  };

  const handleProvisionTeam = async () => {
    if (!companyId) return;
    const selectedKeys = Object.values(executives)
      .filter((e) => e.selected)
      .map((e) => e.key);

    if (selectedKeys.length === 0 && customClones.length === 0) {
      setStatusBanner({
        type: "error",
        message: "Select at least one AI Clone (you can start with a single Clone) or add a custom Clone.",
      });
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      const executiveCustomizations: Record<string, any> = {};
      for (const key of selectedKeys) {
        const cfg = executives[key];
        executiveCustomizations[key] = {
          name: cfg.name,
          role: cfg.role,
          department: cfg.department,
          responsibilities: cfg.responsibilities,
          goals: cfg.goals,
          reportingToRole: cfg.reportingToRole,
          personality: cfg.personality,
          allowedIntegrations: cfg.allowedIntegrations,
          knowledgeScopes: cfg.knowledgeScopes,
          maxMonthlySpend: cfg.maxMonthlySpend,
          piat: {
            personality: cfg.personality,
            teamConduct: {
              neverPretendWorkDone: true,
              reportBlockers: true,
              notes: cfg.teamConductNotes,
              reportingTo: cfg.reportingToRole,
            },
          },
        };
      }

      await api.provisionOnboardingTeam(companyId, {
        selectedExecutives: selectedKeys,
        executiveCustomizations,
        customClones,
      });

      await navigateToStep("permissions");
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || "Failed to provision AI team.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── Step 6 Handler: Save Permissions & Autonomy Review ──────────────────────
  const handleSavePermissions = async () => {
    if (!companyId) return;
    setSaving(true);
    setStatusBanner(null);
    try {
      const payload = (permissionProfiles || [])
        .map((prof: any) => ({
          employeeId: String(prof.employeeId || prof.id || prof._id || ""),
          maxMonthlySpend: Number(prof.maxMonthlySpend) || 500,
          allowedIntegrations: Array.isArray(prof.allowedIntegrations) ? prof.allowedIntegrations : [],
          knowledgeScopes: Array.isArray(prof.knowledgeScopes) ? prof.knowledgeScopes : ["general"],
          permissions: (prof.permissions || []).map((p: any) => ({
            toolName: String(p.toolName || p.name || "action"),
            requiresApproval: Boolean(p.requiresApproval),
            writeAccess: Boolean(p.writeAccess),
            category: p.category
              ? String(p.category).toUpperCase()
              : p.requiresApproval
              ? "APPROVAL_REQUIRED"
              : p.writeAccess
              ? "WRITE"
              : "READ",
          })),
        }))
        .filter((item: any) => Boolean(item.employeeId));

      await api.updateOnboardingPermissions(companyId, payload);
      await navigateToStep("plan");
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || "Failed to save Clone permissions.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── Step 7 Handler: Approve Starting Plan & Launch Nora Overview ────────────
  const handleApproveStartingPlan = async () => {
    if (!companyId) return;
    if (selectedFindingIdsForPlan.length === 0 && customPlanTasks.length === 0) {
      setStatusBanner({
        type: "error",
        message: "Select at least one recommendation or add a starting task before approving the plan.",
      });
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      await api.approveStartingPlan(
        companyId,
        selectedFindingIdsForPlan,
        true,
        customPlanTasks.map((t) => ({
          title: t.title,
          description: t.title,
          expectedOutcome: t.expectedOutcome,
          suggestedOwnerRole: t.suggestedOwnerRole,
          approvalRequired: t.approvalRequired,
          priority: "HIGH",
        }))
      );
      await refreshState().catch(() => null);
      setCurrentStep("complete");
      router.push("/overview");
    } catch (err: any) {
      setStatusBanner({
        type: "error",
        message: err?.message || "Failed to approve starting plan.",
      });
    } finally {
      setSaving(false);
    }
  };

  const currentStepIndex = STEP_DEFINITIONS.findIndex((s) => s.id === currentStep);

  const renderStepIcon = (stepId: OnboardingStepId) => {
    switch (stepId) {
      case "workspace":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01" />
          </svg>
        );
      case "connect":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
        );
      case "discover":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
          </svg>
        );
      case "report":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-6m3 6V7m3 10v-4M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        );
      case "team":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m10-6a4 4 0 11-8 0 4 4 0 018 0zM7 10a4 4 0 110-8 4 4 0 010 8z" />
          </svg>
        );
      case "permissions":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        );
      case "plan":
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        );
    }
  };

  if (loadingInitial) {
    return (
      <div className="min-h-screen w-full bg-[#F6F6F4] flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#2373F4]/25 border-t-[#2373F4] rounded-full animate-spin" />
          <p className="text-xs font-medium text-zinc-500 tracking-tight">Loading Loura Onboarding…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F6F6F4] text-zinc-900 flex flex-col lg:flex-row p-2.5 sm:p-4 lg:p-5 gap-2 lg:gap-4">
      {/* ─── LEFT RAIL: BRAND, VERTICAL STEPPER & CONTEXTUAL STATUS ────────── */}
      <aside className="w-full lg:w-[290px] xl:w-[320px] shrink-0 flex flex-col justify-between px-3 py-4 sm:px-5 sm:py-6">
        <div className="space-y-8">
          {/* Brand Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <LlouraLogoMark className="w-8 h-8 shrink-0" />
              <span className="text-[16px] font-semibold tracking-tight text-zinc-900">Lloura</span>
            </div>
            {wsName && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F2F7A0] border border-[#2373F4]/15 text-zinc-900 truncate max-w-[140px] shadow-2xs">
                {wsName}
              </span>
            )}
          </div>

          {/* Vertical Step Navigation Rail */}
          <nav aria-label="Onboarding progress">
            <ol className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {STEP_DEFINITIONS.slice(0, 7).map((step, idx) => {
                const isActive = step.id === currentStep;
                const isDone = idx < currentStepIndex;
                const canClick = Boolean(companyId) || idx === 0;
                return (
                  <li key={step.id} className="shrink-0 lg:shrink">
                    <button
                      type="button"
                      disabled={!canClick}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => canClick && navigateToStep(step.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] transition-all flex items-center justify-between gap-3 ${
                        isActive
                          ? "bg-white text-[#2373F4] font-semibold shadow-[0_2px_10px_rgba(35,115,244,0.08)] border border-[#2373F4]/25"
                          : isDone
                          ? "text-zinc-700 hover:text-zinc-950 hover:bg-white/50 font-medium cursor-pointer"
                          : canClick
                          ? "text-zinc-500 hover:text-zinc-800 hover:bg-white/40 cursor-pointer"
                          : "text-zinc-400 cursor-not-allowed"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className={isActive ? "text-[#2373F4]" : isDone ? "text-[#2373F4]" : "text-zinc-400"}>
                          {renderStepIcon(step.id)}
                        </span>
                        <span className="truncate">{step.label}</span>
                      </span>
                      {isDone && !isActive && (
                        <span className="w-4 h-4 rounded-full bg-[#2373F4] text-white text-[10px] flex items-center justify-center shrink-0">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Contextual Info Sections with Dotted Dividers */}
          <div className="hidden lg:block space-y-5 pt-2">
            <div className="border-t border-dotted border-zinc-300 pt-5 space-y-1.5">
              <div className="text-[13px] font-semibold text-zinc-900">Loura Intelligence</div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Central company intelligence synthesizing your architecture, tasks, and verified evidence.
              </p>
              <div className="pt-1 flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-800">Engine status</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#F2F7A0] border border-[#2373F4]/20 text-[11px] font-semibold text-zinc-900 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2373F4]" />
                  {discoveryRun?.status === "RUNNING" ? "Scanning" : "Online"}
                </span>
              </div>
            </div>

            <div className="border-t border-dotted border-zinc-300 pt-5 space-y-1.5">
              <div className="text-[13px] font-semibold text-zinc-900">Authority &amp; Safety</div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Credentials stay AES-256-GCM encrypted. Every specialist action is validated server-side by AuthorityGate.
              </p>
            </div>

            {companyId && (
              <div className="border-t border-dotted border-zinc-300 pt-5 space-y-2">
                <div className="text-[13px] font-semibold text-zinc-900">Non-blocking workspace</div>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Your progress saves automatically. You can explore the workspace while discovery runs.
                </p>
                <button
                  type="button"
                  onClick={() => router.push("/overview")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2373F4] hover:text-[#1b5fd1] transition-colors cursor-pointer pt-0.5"
                >
                  Open Loura Overview
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Left Rail Footer */}
        <div className="hidden lg:flex items-center justify-between pt-6 border-t border-dotted border-zinc-300 text-xs text-zinc-400">
          <span>Step {Math.min(currentStepIndex + 1, 7)} of 7</span>
          <span className="font-medium text-zinc-500">Lloura AI OS</span>
        </div>
      </aside>

      {/* ─── RIGHT MAIN FULL-WIDTH CANVAS ──────────────────────────────────── */}
      <div className="flex-1 bg-white rounded-[24px] sm:rounded-[30px] border border-zinc-200/80 shadow-[0_2px_20px_rgba(0,0,0,0.025)] flex flex-col justify-between min-h-[calc(100vh-2.5rem)] overflow-hidden">
        <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12 lg:px-16 xl:px-24">
          <div className="max-w-4xl mx-auto w-full space-y-8">
            {/* Live Status / Error / Recovery Banner */}
            <div aria-live="polite">
              {statusBanner && (
                <div
                  role={statusBanner.type === "error" ? "alert" : "status"}
                  className={`rounded-2xl p-4 border text-sm flex items-start justify-between gap-4 ${
                    statusBanner.type === "error"
                      ? "bg-rose-50/70 border-rose-200 text-rose-950"
                      : statusBanner.type === "success"
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                      : "bg-zinc-50 border-zinc-200 text-zinc-900"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-[13px]">{statusBanner.message}</p>
                    {statusBanner.recovery && (
                      <p className="text-xs text-zinc-600">{statusBanner.recovery}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusBanner(null)}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 underline shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            {/* ─── STEP 1: WORKSPACE CREATION ───────────────────────────────── */}
            {currentStep === "workspace" && (
              <form
                onSubmit={handleWorkspaceSubmit}
                action="/api/v1/companies/workspace"
                method="POST"
                className="space-y-8"
              >
                {/* Emblem + Editorial Header */}
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                    <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                  </div>
                  <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                    Workspace Information
                  </h1>
                  <p className="text-sm sm:text-[15px] text-zinc-500">
                    Set up your company context so Loura can ground product discovery and configure your AI team.
                  </p>
                </div>

                {/* 3 Soft Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 flex flex-col justify-between gap-5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Define your <strong className="text-zinc-900 font-semibold">product scope and goals</strong> so Loura prioritizes the highest-leverage work first.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 flex flex-col justify-between gap-5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <rect x="5" y="11" width="14" height="10" rx="2" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 11V7a4 4 0 118 0v4" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      We enforce strict <strong className="text-zinc-900 font-semibold">company-level isolation</strong> across all knowledge chunks and specialist teammates.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 flex flex-col justify-between gap-5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Your onboarding state is <strong className="text-zinc-900 font-semibold">persisted in MongoDB</strong> so you can save and resume at any time.
                    </p>
                  </div>
                </div>

                {/* Structured Inline & Boxed Fields */}
                <fieldset className="space-y-3.5">
                  <legend className="sr-only">Company and Product Identity</legend>

                  {/* Inline Row: Company Name */}
                  <div className="rounded-xl border border-zinc-200/90 bg-white px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 focus-within:border-[#2373F4] transition-colors">
                    <label htmlFor="ws-name" className="sm:w-44 text-xs font-semibold text-zinc-900 shrink-0">
                      Company Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="ws-name"
                      name="name"
                      type="text"
                      required
                      value={wsName}
                      onChange={(e) => setWsName(e.target.value)}
                      aria-describedby="ws-name-help"
                      placeholder="Acme Robotics"
                      className="flex-1 text-sm text-zinc-800 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                    />
                    <svg className="hidden sm:block w-3.5 h-3.5 text-zinc-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </div>
                  <span id="ws-name-help" className="sr-only">
                    Used as your workspace identity across Loura and specialist teammates.
                  </span>
                  {wsFieldErrors.name && (
                    <p className="text-xs text-rose-600 font-medium px-1">{wsFieldErrors.name}</p>
                  )}

                  {/* Multi-Column Boxed Row: Website + Primary GitHub Repo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-3 focus-within:border-[#2373F4] transition-colors">
                      <label htmlFor="ws-website" className="block text-xs font-semibold text-zinc-900 mb-1">
                        Website URL
                      </label>
                      <input
                        id="ws-website"
                        name="websiteUrl"
                        type="url"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={wsWebsite}
                        onChange={(e) => setWsWebsite(e.target.value)}
                        aria-describedby="ws-website-help"
                        placeholder="https://acme.ai"
                        className="w-full text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                      />
                      <span id="ws-website-help" className="sr-only">
                        Optional website URL used to infer your workspace domain.
                      </span>
                      {wsFieldErrors.websiteUrl && (
                        <p className="text-xs text-rose-600 mt-1 font-medium">{wsFieldErrors.websiteUrl}</p>
                      )}
                    </div>

                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-3 focus-within:border-[#2373F4] transition-colors">
                      <label htmlFor="ws-github" className="block text-xs font-semibold text-zinc-900 mb-1">
                        Primary GitHub Repository
                      </label>
                      <input
                        id="ws-github"
                        name="githubRepo"
                        type="text"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={wsGithubRepo}
                        onChange={(e) => setWsGithubRepo(e.target.value)}
                        placeholder="owner/repository (optional)"
                        className="w-full text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                      />
                    </div>
                  </div>

                  {/* Boxed Product Description */}
                  <div className="rounded-xl border border-zinc-200/90 bg-white px-5 py-3.5 focus-within:border-[#2373F4] transition-colors">
                    <label htmlFor="ws-description" className="block text-xs font-semibold text-zinc-900 mb-1.5">
                      Product Description <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      id="ws-description"
                      name="productDescription"
                      required
                      rows={3}
                      value={wsDescription}
                      onChange={(e) => setWsDescription(e.target.value)}
                      aria-describedby="ws-desc-help"
                      placeholder="Describe what your product does, target customers, core architecture, and key workflows…"
                      className="w-full text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent resize-none"
                    />
                    <span id="ws-desc-help" className="sr-only">
                      Stored as a verified company fact and used to ground your Product Intelligence Report.
                    </span>
                    {wsFieldErrors.productDescription && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{wsFieldErrors.productDescription}</p>
                    )}
                  </div>

                  <p className="flex items-center gap-2 text-[11px] text-zinc-500 pt-0.5">
                    <span className="w-4 h-4 rounded-full bg-[#F2F7A0] text-zinc-900 inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                      i
                    </span>
                    Loura records your workspace profile as verified ground-truth facts before scanning connected repositories.
                  </p>
                </fieldset>

                {/* Business Stage & Priorities Section */}
                <div className="space-y-5 pt-2">
                  <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-zinc-950">
                    Stage &amp; Strategic Priorities
                  </h2>

                  <fieldset className="space-y-3">
                    <legend className="text-xs font-semibold text-zinc-700">
                      Select your current business stage
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {BUSINESS_STAGES.map((stage) => {
                        const selected = wsStage === stage.value;
                        return (
                          <label
                            key={stage.value}
                            htmlFor={`stage-${stage.value}`}
                            className={`relative flex flex-col justify-between p-5 rounded-2xl border cursor-pointer transition-all ${
                              selected
                                ? "border-[1.5px] border-[#2373F4] bg-white shadow-[0_2px_12px_rgba(35,115,244,0.08)]"
                                : "border-zinc-200/90 hover:border-zinc-300 bg-white"
                            }`}
                          >
                            <input
                              id={`stage-${stage.value}`}
                              type="radio"
                              name="businessStage"
                              value={stage.value}
                              checked={selected}
                              onChange={() => setWsStage(stage.value)}
                              className="sr-only"
                            />
                            <div className="flex items-center justify-between mb-4">
                              <div
                                className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
                                  selected
                                    ? "border-[#2373F4]/25 bg-[#F2F7A0]/70 text-[#2373F4]"
                                    : "border-zinc-200/80 bg-zinc-50/70 text-zinc-700"
                                }`}
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                </svg>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                  selected ? "bg-[#2373F4]" : "border border-zinc-300 bg-white"
                                }`}
                              >
                                {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                              </span>
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-zinc-950">{stage.label}</div>
                              <div className="text-xs text-zinc-500 mt-0.5">{stage.desc}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-3.5 focus-within:border-[#2373F4] transition-colors">
                      <label htmlFor="ws-goals" className="block text-xs font-semibold text-zinc-900 mb-1.5">
                        Top Company Goals (one per line)
                      </label>
                      <textarea
                        id="ws-goals"
                        name="goals"
                        rows={3}
                        value={wsGoalsInput}
                        onChange={(e) => setWsGoalsInput(e.target.value)}
                        placeholder="Launch v2 API&#10;Improve onboarding conversion"
                        className="w-full text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent resize-none"
                      />
                    </div>

                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-3.5 focus-within:border-[#2373F4] transition-colors">
                      <label htmlFor="ws-challenges" className="block text-xs font-semibold text-zinc-900 mb-1.5">
                        Immediate Challenges &amp; Bottlenecks (one per line)
                      </label>
                      <textarea
                        id="ws-challenges"
                        name="challenges"
                        rows={3}
                        value={wsChallengesInput}
                        onChange={(e) => setWsChallengesInput(e.target.value)}
                        placeholder="Triage open PR backlog&#10;Automate weekly customer updates"
                        className="w-full text-sm text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent resize-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
                  <div className="text-xs text-zinc-400">
                    {companyId ? "Workspace active · Saved" : "Step 1 of 7"}
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    {saving ? "Saving…" : "Continue"}
                  </button>
                </div>
              </form>
            )}

            {/* ─── STEP 2: CONNECT APPS ───────────────────────────────────────── */}
            {currentStep === "connect" && (
              <div className="space-y-8">
                {/* Emblem + Editorial Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                    </div>
                    <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                      Connect Your Company Apps
                    </h1>
                    <p className="text-sm sm:text-[15px] text-zinc-500">
                      Select integrations for read-only product discovery. You can skip optional apps and connect more later.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F2F7A0] border border-[#2373F4]/20 text-zinc-900 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-[#2373F4]" />
                    {connectedProviders.length} Verified Connected
                  </span>
                </div>

                {loadingIntegrations ? (
                  <div className="py-16 text-center text-xs font-medium text-zinc-400">
                    Loading integration catalog and verifying connection states…
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {catalog.slice(0, 10).map((item: any) => {
                      const isConnected = Boolean(item.connected && item.connection?.status === "CONNECTED");
                      const readCaps = item.permissionsBreakdown?.readOnly || [];
                      const writeCaps = item.permissionsBreakdown?.writeExecute || [];
                      return (
                        <div
                          key={item.providerId}
                          className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-all ${
                            isConnected
                              ? "border-[1.5px] border-[#2373F4] bg-white shadow-[0_2px_12px_rgba(35,115,244,0.08)]"
                              : item.recommended
                              ? "border-zinc-300 bg-white hover:border-[#2373F4]/50"
                              : "border-zinc-200/90 bg-white hover:border-zinc-300"
                          }`}
                        >
                          <div className="space-y-3">
                            {/* Top Row: Icon Box + Indicator Circle */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-lg border border-zinc-200/80 bg-zinc-50/70 flex items-center justify-center text-[#2373F4] font-semibold text-xs uppercase">
                                  {(item.name || item.providerId).slice(0, 2)}
                                </div>
                                {item.recommended && !isConnected && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2F7A0] text-zinc-900 border border-[#2373F4]/20">
                                    Recommended
                                  </span>
                                )}
                                {isConnected && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Verified · {item.connection?.permissionLevel || "READ_ONLY"}
                                  </span>
                                )}
                              </div>

                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                  isConnected ? "bg-[#2373F4]" : "border border-zinc-300 bg-white"
                                }`}
                              >
                                {isConnected && <span className="w-2 h-2 rounded-full bg-white" />}
                              </span>
                            </div>

                            {/* Title & Description */}
                            <div>
                              <h3 className="text-[15px] font-semibold text-zinc-950">{item.name}</h3>
                              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{item.description}</p>
                            </div>

                            {item.recommendationReason && (
                              <p className="text-[11px] text-zinc-600 bg-[#F5F5F3] px-3 py-2 rounded-xl border border-zinc-200/60">
                                {item.recommendationReason}
                              </p>
                            )}

                            {/* Read vs Write Permission Distinction */}
                            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                              <div className="p-2.5 rounded-xl bg-[#F5F5F3] border border-zinc-200/50">
                                <div className="font-semibold text-zinc-800">Read-Only (Discovery)</div>
                                <div className="text-zinc-500 mt-0.5 truncate">
                                  {readCaps.length > 0
                                    ? readCaps.map((c: any) => c.name.split(".")[1] || c.name).join(", ")
                                    : "Metadata & status"}
                                </div>
                              </div>
                              <div className="p-2.5 rounded-xl bg-[#F5F5F3] border border-zinc-200/50">
                                <div className="font-semibold text-zinc-800">Write / Execute</div>
                                <div className="text-zinc-500 mt-0.5 truncate">
                                  {writeCaps.length > 0 ? `${writeCaps.length} gated action(s)` : "Read-only"}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
                            {isConnected ? (
                              <div className="text-[11px] font-medium text-zinc-600 truncate">
                                Linked: {item.connection?.accountName || item.connection?.accountEmail || item.providerId}
                              </div>
                            ) : (
                              <span className="text-[11px] text-zinc-400">OAuth 2.0 Verified</span>
                            )}

                            <button
                              type="button"
                              disabled={connectingProvider === item.providerId}
                              onClick={() => handleConnectIntegration(item.providerId)}
                              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                                isConnected
                                  ? "border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700"
                                  : "bg-[#2373F4] hover:bg-[#1b5fd1] text-white"
                              }`}
                            >
                              {connectingProvider === item.providerId
                                ? "Redirecting…"
                                : isConnected
                                ? "Reconnect"
                                : `Connect ${item.name}`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => navigateToStep("workspace")}
                    className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                  >
                    ← Go back
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={startingDiscovery}
                      onClick={() => handleProceedToDiscovery(true)}
                      className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                    >
                      Skip optional integrations
                    </button>
                    <button
                      type="button"
                      disabled={startingDiscovery}
                      onClick={() => handleProceedToDiscovery(false)}
                      className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                    >
                      {startingDiscovery ? "Starting Discovery…" : "Continue"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ─── STEP 3: PRODUCT DISCOVERY & BUILD KNOWLEDGE ────────────────── */}
            {currentStep === "discover" && (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                    </div>
                    <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                      Product Discovery &amp; Knowledge Base
                    </h1>
                    <p className="text-sm sm:text-[15px] text-zinc-500">
                      Loura inspects connected repositories, tasks, and docs in read-only mode to build your company knowledge graph.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F2F7A0] border border-[#2373F4]/20 text-zinc-900 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-[#2373F4]" />
                    Status: {discoveryRun?.status || "READY"}
                  </span>
                </div>

                {/* 3 Soft Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4] text-xs font-bold">
                      {sources.length}
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Source documents</strong> ingested with retrieval timestamps and versions.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4] text-xs font-bold">
                      {facts.length}
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Verified &amp; inferred facts</strong> indexed in your company knowledge base.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4] text-xs font-bold">
                      {findings.length}
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Structured findings</strong> ready for founder review and prioritization.
                    </p>
                  </div>
                </div>

                {/* Progress Card */}
                <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-700">
                    <span>Current stage: {discoveryRun?.progress?.currentStep || "completed"}</span>
                    <span className="font-semibold text-[#2373F4]">{discoveryRun?.progress?.percent ?? (report ? 100 : 20)}%</span>
                  </div>
                  <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2373F4] transition-all duration-500 rounded-full"
                      style={{ width: `${discoveryRun?.progress?.percent ?? (report ? 100 : 25)}%` }}
                    />
                  </div>
                </div>

                {/* Per-Source Status Breakdown */}
                {Array.isArray(discoveryRun?.sourceResults) && discoveryRun.sourceResults.length > 0 ? (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Source Sync Status
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {discoveryRun.sourceResults.map((sr: any, i: number) => (
                        <div key={`${sr.provider}-${i}`} className="p-4 rounded-2xl border border-zinc-200/90 bg-white flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-zinc-950 uppercase">{sr.provider}</span>
                            {sr.error && <p className="text-[11px] text-rose-600 mt-0.5">{sr.error}</p>}
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                              sr.status === "OK"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : sr.status === "FAILED"
                                ? "bg-rose-50 text-rose-800 border border-rose-200"
                                : "bg-zinc-100 text-zinc-700"
                            }`}
                          >
                            {sr.status} ({sr.documentsFound || 0} docs)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-[#F5F5F3] border border-zinc-200/60 text-xs text-zinc-700 leading-relaxed">
                    <strong className="text-zinc-950">Workspace-Context Mode:</strong> No external OAuth sources were scanned in this run. Loura built your initial knowledge base and Product Intelligence Report from your workspace profile and noted missing evidence gaps.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-zinc-100">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigateToStep("connect")}
                      className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                    >
                      ← Go back
                    </button>
                    {discoveryRun && ["QUEUED", "RUNNING"].includes(discoveryRun.status) && (
                      <button
                        type="button"
                        onClick={handleCancelDiscovery}
                        className="px-4 py-2.5 rounded-full border border-rose-200 bg-rose-50/50 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        Cancel Run
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={startingDiscovery || Boolean(discoveryRun && ["QUEUED", "RUNNING"].includes(discoveryRun.status))}
                      onClick={() => handleProceedToDiscovery(false, { force: true })}
                      className="px-4 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 disabled:opacity-50 text-xs font-medium text-zinc-700 cursor-pointer"
                    >
                      {startingDiscovery || (discoveryRun && ["QUEUED", "RUNNING"].includes(discoveryRun.status))
                        ? "↻ Re-running Discovery…"
                        : "↻ Re-run Discovery"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateToStep("report")}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {/* ─── STEP 4: PRODUCT INTELLIGENCE REPORT ────────────────────────── */}
            {currentStep === "report" && (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                    </div>
                    <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                      Product Intelligence Report
                    </h1>
                    <p className="text-sm sm:text-[15px] text-zinc-500">
                      Review Loura&apos;s evidence-backed findings. Approve, reject, edit, or reprioritize recommendations.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {report?.generatedAt && (
                      <span className="text-xs text-zinc-400">
                        Verified {new Date(report.generatedAt).toLocaleTimeString()}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={startingDiscovery || Boolean(discoveryRun && ["QUEUED", "RUNNING"].includes(discoveryRun.status))}
                      onClick={() => handleProceedToDiscovery(false, { force: true })}
                      className="px-3.5 py-1.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 disabled:opacity-50 text-xs font-medium text-zinc-700 cursor-pointer"
                    >
                      {startingDiscovery ? "Re-running…" : "↻ Re-run Discovery"}
                    </button>
                  </div>
                </div>

                {/* Detected Tech Stack Pills (when verified from code/hosting) */}
                {Array.isArray(report?.sections?.detectedStack) && report.sections.detectedStack.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mr-1">
                      Verified Stack
                    </span>
                    {report.sections.detectedStack.map((tech: string) => (
                      <span
                        key={tech}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F3] border border-zinc-200/80 text-zinc-800"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {/* 3 Soft Executive Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                      </svg>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900">What the Product Does</div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {report?.productSummary || wsDescription || "Product summary pending."}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                      </svg>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900">Architecture &amp; Components</div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {report?.architectureSummary || "Architecture not yet verified from code repositories."}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900">Engineering &amp; Activity</div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {report?.activitySummary || "Activity summary based on initial workspace setup."}
                    </p>
                  </div>
                </div>

                {/* Limitations Banner */}
                {Array.isArray(report?.limitations) && report.limitations.length > 0 && (
                  <div className="p-4 rounded-2xl bg-[#F5F5F3] border border-zinc-200/70 space-y-1.5">
                    <div className="text-xs font-semibold text-zinc-900">
                      Coverage Limitations &amp; Unknowns
                    </div>
                    <ul className="list-disc list-inside text-xs text-zinc-600 space-y-0.5">
                      {report.limitations.map((lim: string, i: number) => (
                        <li key={i}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Findings & Recommendations */}
                <div className="space-y-3.5">
                  <h2 className="text-lg font-medium tracking-tight text-zinc-950">
                    Recommended Priorities ({findings.length})
                  </h2>
                  {findings.map((finding: any) => {
                    const isEditing = editingFindingId === finding.id;
                    const isApproved = finding.status === "APPROVED";
                    const isRejected = finding.status === "REJECTED";
                    return (
                      <div
                        key={finding.id}
                        className={`p-5 rounded-2xl border transition-all space-y-3 ${
                          isApproved
                            ? "border-[1.5px] border-[#2373F4] bg-white shadow-[0_2px_12px_rgba(35,115,244,0.08)]"
                            : isRejected
                            ? "border-zinc-200/70 bg-zinc-50/60 opacity-60"
                            : "border-zinc-200/90 bg-white hover:border-zinc-300"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#2373F4] text-white">
                              {finding.category}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F2F7A0] text-zinc-900 border border-[#2373F4]/20">
                              {finding.kind} · {Math.round((finding.confidence || 0.5) * 100)}% confidence
                            </span>
                            <span className="text-xs text-zinc-500">
                              Owner: <strong className="text-zinc-900">{finding.suggestedOwnerRole || "CTO"}</strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleFindingAction(finding.id, { status: "APPROVED" })}
                              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                                isApproved
                                  ? "bg-[#2373F4] text-white"
                                  : "bg-[#F5F5F3] hover:bg-zinc-200/70 text-zinc-800"
                              }`}
                            >
                              ✓ Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFindingAction(finding.id, { status: "REJECTED" })}
                              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                                isRejected
                                  ? "bg-rose-600 text-white"
                                  : "bg-[#F5F5F3] hover:bg-rose-50 text-zinc-600 hover:text-rose-700"
                              }`}
                            >
                              ✕ Reject
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleFindingAction(finding.id, {
                                  status: "REPRIORITIZED",
                                  priority: Math.max(1, (finding.priority || 50) - 10),
                                })
                              }
                              className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#F5F5F3] hover:bg-zinc-200/70 text-zinc-700 cursor-pointer"
                              title="Increase priority"
                            >
                              ↑ Priority
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFindingId(finding.id);
                                setEditingFindingDraft({
                                  title: finding.title || "",
                                  summary: finding.summary || "",
                                  suggestedOwnerRole: finding.suggestedOwnerRole || "CTO",
                                  expectedOutcome: finding.expectedOutcome || "",
                                });
                              }}
                              className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#F5F5F3] hover:bg-zinc-200/70 text-zinc-700 cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5 pt-3 border-t border-zinc-100">
                            <input
                              type="text"
                              value={editingFindingDraft.title}
                              onChange={(e) => setEditingFindingDraft((d) => ({ ...d, title: e.target.value }))}
                              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-xs focus:border-[#2373F4] focus:outline-none"
                            />
                            <textarea
                              rows={2}
                              value={editingFindingDraft.summary}
                              onChange={(e) => setEditingFindingDraft((d) => ({ ...d, summary: e.target.value }))}
                              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-xs focus:border-[#2373F4] focus:outline-none"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={editingFindingDraft.suggestedOwnerRole}
                                onChange={(e) => setEditingFindingDraft((d) => ({ ...d, suggestedOwnerRole: e.target.value }))}
                                placeholder="Owner Role (CTO/CMO/COO)"
                                className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs focus:border-[#2373F4] focus:outline-none"
                              />
                              <input
                                type="text"
                                value={editingFindingDraft.expectedOutcome}
                                onChange={(e) => setEditingFindingDraft((d) => ({ ...d, expectedOutcome: e.target.value }))}
                                placeholder="Expected outcome"
                                className="flex-1 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs focus:border-[#2373F4] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveFindingEdit(finding.id)}
                                className="px-4 py-1.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-xs font-medium cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFindingId(null)}
                                className="px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-700 text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <h4 className="text-[15px] font-semibold text-zinc-950">{finding.title}</h4>
                              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{finding.summary}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-400 pt-1">
                              {finding.expectedOutcome && (
                                <span>
                                  <strong className="text-zinc-700">Outcome:</strong> {finding.expectedOutcome}
                                </span>
                              )}
                              {Array.isArray(finding.evidence) && finding.evidence.length > 0 && (
                                <span>
                                  <strong className="text-zinc-700">Source:</strong>{" "}
                                  {String(finding.evidence[0].path || finding.evidence[0].url || finding.evidence[0].sourceDocumentId || "source")}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => navigateToStep("discover")}
                    className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                  >
                    ← Go back
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToStep("team")}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {/* ─── STEP 5: CONFIGURE AI TEAM (PIA&T) ──────────────────────────── */}
            {currentStep === "team" && (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                    </div>
                    <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                      Configure Your AI Team
                    </h1>
                    <p className="text-sm sm:text-[15px] text-zinc-500">
                      Start with a single teammate or select a full specialist team. Customize each specialist&apos;s PIA&amp;T profile and scoped access.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExecutives((prev) => ({
                        ...prev,
                        CTO: { ...prev.CTO, selected: true },
                        CMO: { ...prev.CMO, selected: false },
                        COO: { ...prev.COO, selected: false },
                        CFO: { ...prev.CFO, selected: false },
                      }))
                    }
                    className="px-4 py-2 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 shrink-0 cursor-pointer transition-colors"
                  >
                    Start with Single Specialist (CTO)
                  </button>
                </div>

                {/* 2-Column Selection Cards (Image 1 Style) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.values(executives).map((exec) => {
                    const isExpanded = expandedExecKey === exec.key;
                    return (
                      <div
                        key={exec.key}
                        className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                          exec.selected
                            ? "border-[1.5px] border-[#2373F4] bg-white shadow-[0_2px_12px_rgba(35,115,244,0.08)]"
                            : "border-zinc-200/90 bg-white hover:border-zinc-300"
                        } ${isExpanded ? "md:col-span-2" : ""}`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-3">
                            <label htmlFor={`select-exec-${exec.key}`} className="flex items-center gap-3 cursor-pointer flex-1">
                              <input
                                id={`select-exec-${exec.key}`}
                                type="checkbox"
                                checked={exec.selected}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], selected: e.target.checked },
                                  }))
                                }
                                className="sr-only"
                              />
                              <div className="w-9 h-9 rounded-lg border border-zinc-200/80 bg-zinc-50/70 flex items-center justify-center text-[#2373F4] text-xs font-bold">
                                {exec.key}
                              </div>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F2F7A0] text-zinc-900 border border-[#2373F4]/20">
                                {exec.department}
                              </span>
                            </label>

                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => setExpandedExecKey(isExpanded ? null : exec.key)}
                                className="px-3 py-1 rounded-full text-[11px] font-medium border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                              >
                                {isExpanded ? "Done" : "Customize PIA&T"}
                              </button>
                              <button
                                type="button"
                                aria-label={`Toggle ${exec.name}`}
                                onClick={() =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], selected: !prev[exec.key].selected },
                                  }))
                                }
                                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                                  exec.selected ? "bg-[#2373F4]" : "border border-zinc-300 bg-white"
                                }`}
                              >
                                {exec.selected && <span className="w-2 h-2 rounded-full bg-white" />}
                              </button>
                            </div>
                          </div>

                          <div
                            onClick={() =>
                              setExecutives((prev) => ({
                                ...prev,
                                [exec.key]: { ...prev[exec.key], selected: !prev[exec.key].selected },
                              }))
                            }
                            className="cursor-pointer"
                          >
                            <h3 className="text-[15px] font-semibold text-zinc-950">
                              {exec.name} · {exec.role}
                            </h3>
                            <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{exec.recommendedReason}</p>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-4 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                            <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                              <label htmlFor={`exec-name-${exec.key}`} className="block font-semibold text-zinc-900 mb-1">
                                Specialist Name (Identity)
                              </label>
                              <input
                                id={`exec-name-${exec.key}`}
                                type="text"
                                value={exec.name}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], name: e.target.value },
                                  }))
                                }
                                className="w-full text-zinc-700 focus:outline-none bg-transparent"
                              />
                            </div>

                            <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                              <label htmlFor={`exec-role-${exec.key}`} className="block font-semibold text-zinc-900 mb-1">
                                Role Title (Identity)
                              </label>
                              <input
                                id={`exec-role-${exec.key}`}
                                type="text"
                                value={exec.role}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], role: e.target.value },
                                  }))
                                }
                                className="w-full text-zinc-700 focus:outline-none bg-transparent"
                              />
                            </div>

                            <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                              <label htmlFor={`exec-report-${exec.key}`} className="block font-semibold text-zinc-900 mb-1">
                                Reporting Relationship (Team Conduct)
                              </label>
                              <input
                                id={`exec-report-${exec.key}`}
                                type="text"
                                value={exec.reportingToRole}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], reportingToRole: e.target.value },
                                  }))
                                }
                                className="w-full text-zinc-700 focus:outline-none bg-transparent"
                              />
                            </div>

                            <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                              <label htmlFor={`exec-personality-${exec.key}`} className="block font-semibold text-zinc-900 mb-1">
                                Personality Profile (PIA&amp;T)
                              </label>
                              <input
                                id={`exec-personality-${exec.key}`}
                                type="text"
                                value={exec.personality}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: { ...prev[exec.key], personality: e.target.value },
                                  }))
                                }
                                className="w-full text-zinc-700 focus:outline-none bg-transparent"
                              />
                            </div>

                            <div className="sm:col-span-2 rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                              <label htmlFor={`exec-resp-${exec.key}`} className="block font-semibold text-zinc-900 mb-1">
                                Responsibilities (one per line)
                              </label>
                              <textarea
                                id={`exec-resp-${exec.key}`}
                                rows={2}
                                value={exec.responsibilities.join("\n")}
                                onChange={(e) =>
                                  setExecutives((prev) => ({
                                    ...prev,
                                    [exec.key]: {
                                      ...prev[exec.key],
                                      responsibilities: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                                    },
                                  }))
                                }
                                className="w-full text-zinc-700 focus:outline-none bg-transparent resize-none"
                              />
                            </div>

                            <div>
                              <span className="block font-semibold text-zinc-800 mb-1.5">
                                Role-Scoped Knowledge Domains
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {["engineering", "product", "operations", "growth", "general"].map((dom) => {
                                  const active = exec.knowledgeScopes.includes(dom);
                                  return (
                                    <button
                                      key={dom}
                                      type="button"
                                      onClick={() =>
                                        setExecutives((prev) => {
                                          const current = prev[exec.key].knowledgeScopes;
                                          const next = active ? current.filter((d) => d !== dom) : [...current, dom];
                                          return {
                                            ...prev,
                                            [exec.key]: { ...prev[exec.key], knowledgeScopes: next.length ? next : ["general"] },
                                          };
                                        })
                                      }
                                      className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                                        active ? "bg-[#2373F4] text-white" : "bg-[#F5F5F3] text-zinc-600"
                                      }`}
                                    >
                                      {dom}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="block font-semibold text-zinc-800 mb-1.5">
                                Assigned Integrations
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {["github", "linear", "notion", "gmail", "calendar", "slack", "sentry", "hubspot", "stripe"].map((app) => {
                                  const active = exec.allowedIntegrations.includes(app);
                                  return (
                                    <button
                                      key={app}
                                      type="button"
                                      onClick={() =>
                                        setExecutives((prev) => {
                                          const current = prev[exec.key].allowedIntegrations;
                                          const next = active ? current.filter((a) => a !== app) : [...current, app];
                                          return {
                                            ...prev,
                                            [exec.key]: { ...prev[exec.key], allowedIntegrations: next },
                                          };
                                        })
                                      }
                                      className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                                        active ? "bg-[#2373F4] text-white" : "bg-[#F5F5F3] text-zinc-600"
                                      }`}
                                    >
                                      {app}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Custom Employee Creator via Inline Row */}
                <div className="space-y-3 pt-2">
                  <label htmlFor="custom-role-prompt" className="block text-sm font-medium text-zinc-900">
                    Or create a custom specialist from a role description
                  </label>
                  <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-3 focus-within:border-[#2373F4] transition-colors">
                    <input
                      id="custom-role-prompt"
                      type="text"
                      value={customRolePrompt}
                      onChange={(e) => setCustomRolePrompt(e.target.value)}
                      placeholder="e.g. Developer Relations Lead to manage GitHub community issues and technical docs…"
                      className="flex-1 text-sm text-zinc-800 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                    />
                    <button
                      type="button"
                      disabled={parsingCustomClone || !customRolePrompt.trim()}
                      onClick={handleAddCustomCloneViaPrompt}
                      className="px-4 py-1.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-40 text-white text-xs font-medium cursor-pointer shrink-0"
                    >
                      {parsingCustomClone ? "Generating…" : "+ Add Specialist"}
                    </button>
                  </div>

                  {customClones.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {customClones.map((cc, idx) => (
                        <div key={idx} className="p-4 rounded-2xl bg-[#F5F5F3] border border-zinc-200/70 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-zinc-950">{cc.name}</span> · <span className="text-zinc-600">{cc.role}</span>
                            <p className="text-[11px] text-zinc-500 mt-0.5">
                              Apps: {cc.requiredIntegrations.join(", ")}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCustomClones((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-rose-600 font-medium text-xs cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => navigateToStep("report")}
                    className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                  >
                    ← Go back
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleProvisionTeam}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    {saving ? "Provisioning…" : "Continue"}
                  </button>
                </div>
              </div>
            )}

            {/* ─── STEP 6: PERMISSIONS & AUTONOMY REVIEW ──────────────────────── */}
            {currentStep === "permissions" && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                    <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                  </div>
                  <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                    Permissions &amp; Autonomy Review
                  </h1>
                  <p className="text-sm sm:text-[15px] text-zinc-500">
                    Review what each specialist may do before activation. Every action is enforced server-side by AuthorityGate.
                  </p>
                </div>

                {/* 3 Soft Authority Cards (Image 2 Style) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Read permissions</strong> allow non-destructive context gathering and repository inspection only.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <rect x="5" y="11" width="14" height="10" rx="2" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 11V7a4 4 0 118 0v4" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Write &amp; execute tools</strong> are scoped strictly to each specialist&apos;s assigned integrations.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F3] p-5 border border-zinc-200/50 space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200/70 shadow-2xs flex items-center justify-center text-[#2373F4]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      <strong className="text-zinc-900 font-semibold">Production &amp; financial actions</strong> always require explicit founder approval.
                    </p>
                  </div>
                </div>

                {loadingPermissions ? (
                  <div className="py-12 text-center text-xs font-medium text-zinc-400">
                    Loading specialist authority matrices…
                  </div>
                ) : (
                  <div className="space-y-4">
                    {permissionProfiles.map((prof, pIdx) => {
                      const toText = (val: any, fallback = ""): string => {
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

                      const toList = (arr: any): string[] => {
                        if (!Array.isArray(arr)) {
                          if (arr && typeof arr === "object" && arr[0] !== undefined) {
                            return [toText(arr)];
                          }
                          return [];
                        }
                        return arr.map((item: any) => toText(item)).filter(Boolean);
                      };

                      const displayName = toText(prof.name, "Specialist");
                      const displayRole = toText(prof.role, "Clone");
                      const displayReporting = toText(prof.reportingToRole, "Loura (Company Intelligence) & Founder");
                      const scopesList = toList(prof.knowledgeScopes);
                      const appsList = toList(prof.allowedIntegrations);

                      return (
                        <div key={prof.employeeId || pIdx} className="rounded-2xl border border-zinc-200/90 bg-white p-6 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
                            <div>
                              <h3 className="text-[15px] font-semibold text-zinc-950">
                                {displayName} · <span className="text-[#2373F4] font-medium">{displayRole}</span>
                              </h3>
                              <p className="text-xs text-zinc-500 mt-0.5">
                                Reports to {displayReporting} · Scopes: {scopesList.length > 0 ? scopesList.join(", ") : "general"}
                              </p>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-[#F2F7A0] border border-[#2373F4]/20 text-zinc-900 text-xs font-medium">
                              Apps: {appsList.length > 0 ? appsList.join(", ") : "none"}
                            </span>
                          </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                          {(["READ", "WRITE", "EXECUTE", "FINANCIAL", "APPROVAL_REQUIRED"] as const).map((cat) => {
                            const items = (prof.permissions || []).filter((p: any) => {
                              if (cat === "APPROVAL_REQUIRED") return p.requiresApproval || p.category === "APPROVAL_REQUIRED";
                              return (p.category || (p.writeAccess ? "WRITE" : "READ")) === cat;
                            });
                            return (
                              <div key={cat} className="p-3.5 rounded-xl bg-[#F5F5F3] border border-zinc-200/50 space-y-2.5">
                                <div className="font-semibold text-[11px] uppercase tracking-wider text-zinc-700 flex items-center justify-between">
                                  <span>{cat.replace("_", " ")}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-white text-[#2373F4] font-bold border border-zinc-200/70">
                                    {items.length}
                                  </span>
                                </div>
                                {items.length === 0 ? (
                                  <p className="text-[11px] text-zinc-400">No actions in this tier</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    {items.map((perm: any) => (
                                      <div key={perm.toolName} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-zinc-200/70">
                                        <span className="text-[11px] text-zinc-800 truncate">{perm.toolName}</span>
                                        <label className="inline-flex items-center gap-1 text-[10px] text-zinc-500 shrink-0 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(perm.requiresApproval)}
                                            onChange={(e) => {
                                              const checked = e.target.checked;
                                              setPermissionProfiles((prev) =>
                                                prev.map((item, idx) =>
                                                  idx !== pIdx
                                                    ? item
                                                    : {
                                                        ...item,
                                                        permissions: item.permissions.map((pm: any) =>
                                                          pm.toolName === perm.toolName ? { ...pm, requiresApproval: checked } : pm
                                                        ),
                                                      }
                                                )
                                              );
                                            }}
                                            className="accent-[#2373F4]"
                                          />
                                          Gate
                                        </label>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}

                <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => navigateToStep("team")}
                    className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                  >
                    ← Go back
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSavePermissions}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    {saving ? "Saving…" : "Continue"}
                  </button>
                </div>
              </div>
            )}

            {/* ─── STEP 7: APPROVE STARTING PLAN ──────────────────────────────── */}
            {currentStep === "plan" && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2373F4] via-[#2373F4]/40 to-[#F2F7A0] p-1 flex items-center justify-center mb-4 shadow-inner">
                    <div className="w-5 h-5 rounded-full bg-white shadow-2xs" />
                  </div>
                  <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-950">
                    Approve Your Starting Plan
                  </h1>
                  <p className="text-sm sm:text-[15px] text-zinc-500">
                    Select the recommendations to queue in the Runtime Engine. Consequential actions pause for founder approval.
                  </p>
                </div>

                {/* Selection Cards (Image 1 Style) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {findings
                    .filter((f: any) => f.status !== "REJECTED")
                    .map((finding: any) => {
                      const isSelected = selectedFindingIdsForPlan.includes(finding.id);
                      const needsApproval =
                        Boolean(finding.approvalRequired) ||
                        /deploy|production|email|refund|payment/i.test(`${finding.title} ${finding.summary}`);
                      return (
                        <label
                          key={finding.id}
                          htmlFor={`plan-finding-${finding.id}`}
                          className={`p-5 rounded-2xl border cursor-pointer flex flex-col justify-between gap-4 transition-all ${
                            isSelected
                              ? "border-[1.5px] border-[#2373F4] bg-white shadow-[0_2px_12px_rgba(35,115,244,0.08)]"
                              : "border-zinc-200/90 bg-white hover:border-zinc-300"
                          }`}
                        >
                          <input
                            id={`plan-finding-${finding.id}`}
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setSelectedFindingIdsForPlan((prev) =>
                                checked ? [...prev, finding.id] : prev.filter((id) => id !== finding.id)
                              );
                            }}
                            className="sr-only"
                          />
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="w-9 h-9 rounded-lg border border-zinc-200/80 bg-zinc-50/70 flex items-center justify-center text-[#2373F4] text-xs font-bold">
                                  {finding.suggestedOwnerRole || "CTO"}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                    needsApproval
                                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                                      : "bg-[#F2F7A0] text-zinc-900 border border-[#2373F4]/20"
                                  }`}
                                >
                                  {needsApproval ? "Approval Required" : "Runtime Queued"}
                                </span>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                  isSelected ? "bg-[#2373F4]" : "border border-zinc-300 bg-white"
                                }`}
                              >
                                {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                              </span>
                            </div>

                            <div>
                              <h3 className="text-[15px] font-semibold text-zinc-950">{finding.title}</h3>
                              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{finding.summary}</p>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-zinc-100 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className="text-zinc-700">Outcome:</strong> {finding.expectedOutcome || "Verified milestone"}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                </div>

                {/* Add Custom Starting Task (Image 2 Boxed Row Style) */}
                <div className="space-y-3 pt-2">
                  <div className="text-sm font-medium text-zinc-900">Add a custom starting task</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                      <label className="block text-[11px] font-semibold text-zinc-900 mb-0.5">Task Objective</label>
                      <input
                        type="text"
                        value={customPlanTaskTitle}
                        onChange={(e) => setCustomPlanTaskTitle(e.target.value)}
                        placeholder="Audit GitHub open PRs"
                        className="w-full text-xs text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                      />
                    </div>
                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 focus-within:border-[#2373F4]">
                      <label className="block text-[11px] font-semibold text-zinc-900 mb-0.5">Expected Outcome</label>
                      <input
                        type="text"
                        value={customPlanTaskOutcome}
                        onChange={(e) => setCustomPlanTaskOutcome(e.target.value)}
                        placeholder="Verified PR triage summary"
                        className="w-full text-xs text-zinc-700 placeholder:text-zinc-400 focus:outline-none bg-transparent"
                      />
                    </div>
                    <div className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-900 mb-0.5">Owner Role</label>
                        <select
                          aria-label="Responsible Clone Role"
                          value={customPlanTaskOwnerRole}
                          onChange={(e) => setCustomPlanTaskOwnerRole(e.target.value)}
                          className="text-xs text-zinc-700 focus:outline-none bg-transparent"
                        >
                          <option value="CTO">CTO</option>
                          <option value="CMO">CMO</option>
                          <option value="COO">COO</option>
                          <option value="CFO">CFO</option>
                        </select>
                      </div>
                      <label className="inline-flex items-center gap-1 text-[11px] text-zinc-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customPlanTaskApproval}
                          onChange={(e) => setCustomPlanTaskApproval(e.target.checked)}
                          className="accent-[#2373F4]"
                        />
                        Approval
                      </label>
                      <button
                        type="button"
                        disabled={!customPlanTaskTitle.trim()}
                        onClick={() => {
                          setCustomPlanTasks((prev) => [
                            ...prev,
                            {
                              title: customPlanTaskTitle.trim(),
                              expectedOutcome: customPlanTaskOutcome.trim() || "Verified completion",
                              suggestedOwnerRole: customPlanTaskOwnerRole,
                              approvalRequired: customPlanTaskApproval,
                            },
                          ]);
                          setCustomPlanTaskTitle("");
                          setCustomPlanTaskOutcome("");
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {customPlanTasks.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {customPlanTasks.map((ct, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-[#F5F5F3] border border-zinc-200/70 flex items-center justify-between text-xs">
                          <div>
                            <strong className="text-zinc-950">{ct.title}</strong> → {ct.expectedOutcome} ({ct.suggestedOwnerRole})
                          </div>
                          <button
                            type="button"
                            onClick={() => setCustomPlanTasks((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-rose-600 font-medium text-xs cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => navigateToStep("permissions")}
                    className="px-5 py-2.5 rounded-full border border-zinc-200/90 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-all cursor-pointer"
                  >
                    ← Go back
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleApproveStartingPlan}
                    className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] disabled:opacity-50 text-white text-sm font-medium transition-all cursor-pointer shadow-xs"
                  >
                    {saving ? "Queuing Plan…" : "Approve & Launch Loura Overview"}
                  </button>
                </div>
              </div>
            )}

            {/* ─── STEP 8: COMPLETE ───────────────────────────────────────────── */}
            {currentStep === "complete" && (
              <div className="py-16 text-center space-y-5">
                <div className="w-12 h-12 rounded-full bg-[#2373F4] text-white flex items-center justify-center mx-auto text-lg font-semibold shadow-sm">
                  ✓
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">
                  Onboarding Complete — Loura is Online
                </h2>
                <p className="text-sm text-zinc-500 max-w-md mx-auto">
                  Your workspace knowledge base, specialist AI team, server-side permissions, and starting plan are active.
                </p>
                <button
                  type="button"
                  onClick={() => router.push("/overview")}
                  className="px-7 py-2.5 rounded-full bg-[#2373F4] hover:bg-[#1b5fd1] text-white text-sm font-medium cursor-pointer"
                >
                  Enter Loura Overview →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#F6F6F4] flex items-center justify-center">
          <div className="text-xs font-medium text-zinc-500">Initializing Loura Onboarding…</div>
        </div>
      }
    >
      <OnboardingWizardInner />
    </Suspense>
  );
}

