"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { CustomCloneModal } from "./CustomCloneModal";

interface ProductOnboardingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: () => void;
}

// Crisp Vector SVG Brand Marks for Tools
const APP_ICONS: Record<string, React.ReactNode> = {
  github: (
    <svg className="w-5 h-5 text-slate-900 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  ),
  google_workspace: (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  ),
  linear: (
    <svg className="w-5 h-5 text-indigo-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d="M1.455 1.455C.527 2.383 0 3.642 0 4.955v14.09C0 21.724 2.276 24 5.045 24h13.91c1.313 0 2.572-.527 3.5-1.455.928-.928 1.455-2.187 1.455-3.5V4.955C23.91 2.224 21.634 0 18.865 0H4.955c-1.313 0-2.572.527-3.5 1.455zm.849.849c.703-.703 1.656-1.1 2.651-1.1h13.91c2.179 0 3.95 1.771 3.95 3.95v13.91c0 .995-.397 1.948-1.1 2.651l-19.411-19.411zm-1.1 4.908l17.755 17.755c-.628.324-1.332.493-2.094.493H4.955C2.776 25.46 1 23.684 1 21.505V7.212z" />
    </svg>
  ),
  slack: (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
      <path fill="#E01E5A" d="M6 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm0-2.5a2.5 2.5 0 0 0 2.5-2.5V5a2.5 2.5 0 1 0-5 0v5c0 1.38 1.12 2.5 2.5 2.5z" />
      <path fill="#36C5F0" d="M9 6a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0zm2.5 0a2.5 2.5 0 0 0 2.5 2.5h5a2.5 2.5 0 1 0 0-5h-5c-1.38 0-2.5 1.12-2.5 2.5z" />
      <path fill="#2EB67D" d="M18 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm0 2.5a2.5 2.5 0 0 0-2.5 2.5v5a2.5 2.5 0 1 0 5 0v-5c0-1.38-1.12-2.5-2.5-2.5z" />
      <path fill="#ECB22E" d="M15 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zm-2.5 0a2.5 2.5 0 0 0-2.5-2.5h-5a2.5 2.5 0 1 0 0 5h5c1.38 0 2.5-1.12 2.5-2.5z" />
    </svg>
  ),
  sentry: (
    <svg className="w-5 h-5 text-violet-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d="M13.2 2.4a2 2 0 0 0-2.4 0L1.6 8.8a2 2 0 0 0-.8 1.6v7.2a2 2 0 0 0 .8 1.6l9.2 6.4a2 2 0 0 0 2.4 0l9.2-6.4a2 2 0 0 0 .8-1.6V10.4a2 2 0 0 0-.8-1.6L13.2 2.4zm-1.2 3.2L19.2 10v4L12 19.2 4.8 14v-4L12 5.6z" />
    </svg>
  ),
  stripe: (
    <svg className="w-5 h-5 text-indigo-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C17.701.696 15.016 0 12.33 0 7.227 0 3.753 2.684 3.753 7.026c0 5.49 7.42 5.86 7.42 8.887 0 1.054-.863 1.543-2.164 1.543-2.493 0-5.32-1.168-7.234-2.285L.8 20.73C2.81 22.094 5.92 23 8.766 23c5.38 0 9.234-2.502 9.234-7.009 0-5.875-7.794-6.195-7.794-9.07 0-.756.634-1.22 1.77-1.22 1.93 0 4.14.73 5.56 1.45l.89-5.494z" />
    </svg>
  ),
  vercel: (
    <svg className="w-4 h-4 text-slate-900 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 1L24 22H0L12 1Z" />
    </svg>
  ),
  notion: (
    <svg className="w-5 h-5 text-slate-900 shrink-0" fill="currentColor" viewBox="0 0 24 24">
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.047-.326L17.86 1.737c-.42-.326-.98-.513-1.68-.466L3.433 2.39c-.42.046-.56.233-.42.42l1.446 1.398zm.7 2.937v14.17c0 .746.42 1.026 1.213.98l14.472-.84c.793-.046.98-.56.98-1.166V6.155c0-.606-.326-.746-1.073-.7l-14.472.84c-.653.047-1.12.326-1.12.849zm14.286 12.353l-3.36-4.667v4.667h-2.146V9.973h2.24l3.36 4.76V9.973h2.146v9.525h-2.24zM8.56 19.5v-9.525h2.473l3.08 4.62v-4.62h2.007V19.5h-2.287l-3.267-4.9v4.9H8.56z" />
    </svg>
  ),
};

const APPS_GRID = [
  { provider: "github", name: "GitHub", scope: "Engineering", desc: "Repositories, pull request reviews, branches & issues" },
  { provider: "google_workspace", name: "Google Workspace", scope: "Corporate Services", desc: "Work email identities, calendar events & team documentation" },
  { provider: "linear", name: "Linear", scope: "Product", desc: "Issue tracking, sprint backlog & product roadmap sync" },
  { provider: "slack", name: "Slack", scope: "Communication", desc: "Company channels, direct employee messaging & alerts" },
  { provider: "sentry", name: "Sentry", scope: "Reliability", desc: "Error tracking, crash stack traces & incident response triage" },
  { provider: "stripe", name: "Stripe", scope: "Revenue", desc: "Subscription MRR, customer invoices & financial reconciliation" },
  { provider: "vercel", name: "Vercel", scope: "Deployments", desc: "Production deployments, preview builds & custom domains" },
  { provider: "notion", name: "Notion", scope: "Knowledge", desc: "Product specifications, company policies & documentation" },
];

const PREDEFINED_EXECS = [
  {
    key: "CTO",
    name: "Sarah Chen",
    role: "Chief Technology Officer",
    workEmail: "sarah",
    dept: "Engineering",
    avatarBg: "bg-slate-900 text-white",
    desc: "Oversees technical roadmap, codebase reviews, production reliability via Sentry, and engineering delegation.",
    apps: ["GitHub", "Sentry", "Vercel", "Linear"],
    responsibilities: [
      "Oversee software architecture and engineering velocity",
      "Lead production incident response and error resolution",
      "Review pull requests and approve production releases",
      "Delegate engineering tasks to specialized teammates",
      "Maintain security boundaries and infrastructure budgets",
    ],
    profileDetails: {
      personality: "Pragmatic, analytical, high security standards, architecture-first.",
      authority: "Max spend $1,500/mo • Auto-approve transfers up to 2.0 SOL",
      conduct: "Delegates specialized tasks, reports blockers promptly, verifies test proofs before completion.",
    },
    solana: "25.0 SOL • 1,000 USDC",
  },
  {
    key: "CMO",
    name: "Maya Patel",
    role: "Chief Marketing Officer",
    workEmail: "maya",
    dept: "Marketing",
    avatarBg: "bg-blue-700 text-white",
    desc: "Leads brand positioning, acquisition campaigns, content marketing, and launch coordination.",
    apps: ["Notion", "Slack", "Google Workspace", "Stripe"],
    responsibilities: [
      "Define brand narrative and customer acquisition strategy",
      "Coordinate multi-channel content and product launches",
      "Track conversion metrics and organic search performance",
      "Align positioning with product and customer feedback",
      "Manage marketing creative and editorial pipelines",
    ],
    profileDetails: {
      personality: "Creative, metrics-driven, articulate communicator, brand-protective.",
      authority: "Max spend $2,000/mo • Auto-approve transfers up to 1.5 SOL",
      conduct: "Communicates transparently, aligns schedules with product team, loops team on launch calendars.",
    },
    solana: "15.0 SOL • 2,500 USDC",
  },
  {
    key: "COO",
    name: "David Vance",
    role: "Chief Operating Officer",
    workEmail: "david",
    dept: "Operations",
    avatarBg: "bg-emerald-700 text-white",
    desc: "Oversees business execution cadence, SLA compliance, customer success triage, and cross-team alignment.",
    apps: ["Slack", "Linear", "Google Workspace", "Notion"],
    responsibilities: [
      "Streamline cross-functional business execution cadence",
      "Monitor task completion and SLA compliance metrics",
      "Oversee vendor tooling and software subscription budgets",
      "Coordinate customer support triage and escalations",
      "Facilitate weekly operational leadership reviews",
    ],
    profileDetails: {
      personality: "Structured, process-oriented, clear delegator, hyper-organized.",
      authority: "Max spend $1,200/mo • Auto-approve transfers up to 1.0 SOL",
      conduct: "Closes communication loops, enforces operational standards, resolves cross-team friction.",
    },
    solana: "18.0 SOL • 500 USDC",
  },
  {
    key: "CFO",
    name: "Alex Mercer",
    role: "Chief Financial Officer",
    workEmail: "alex",
    dept: "Finance",
    avatarBg: "bg-amber-700 text-white",
    desc: "Monitors financial health, Stripe MRR cash flows, department budget allocations, and corporate treasury.",
    apps: ["Stripe", "Google Workspace", "Solana Wallet", "Slack"],
    responsibilities: [
      "Monitor cash flow, burn rate, and operational runway",
      "Audit Stripe subscription payments and invoice health",
      "Enforce expense limits and treasury disbursement policies",
      "Prepare monthly financial reviews and budget models",
      "Supervise treasury asset transfers and balances",
    ],
    profileDetails: {
      personality: "Meticulous, quantitative, prudent financial manager.",
      authority: "Max spend $5,000/mo • Auto-approve transfers up to 5.0 SOL",
      conduct: "Requires verified documentation for disbursements, flags variances immediately.",
    },
    solana: "50.0 SOL • 10,000 USDC",
  },
  {
    key: "CHIEF_OF_STAFF",
    name: "Elena Rostova",
    role: "Chief of Staff",
    workEmail: "elena",
    dept: "Executive",
    avatarBg: "bg-indigo-700 text-white",
    desc: "Supports founder priorities, tracks leadership commitments, synthesizes briefings, and ensures execution.",
    apps: ["Google Workspace", "Slack", "Linear", "Notion"],
    responsibilities: [
      "Track founder strategic initiatives and critical deadlines",
      "Monitor executive commitment ledger and team follow-ups",
      "Synthesize daily executive briefings and meeting notes",
      "Coordinate cross-department communication channels",
      "Manage critical communication and special projects",
    ],
    profileDetails: {
      personality: "Proactive, discreet, diplomatic, crisp synthesizer.",
      authority: "Max spend $800/mo • Auto-approve transfers up to 0.5 SOL",
      conduct: "Tracks open commitments, prevents dropped balls, maintains professional clarity.",
    },
    solana: "10.0 SOL • 250 USDC",
  },
];

const PREDEFINED_TEAM_TEMPLATES = [
  {
    key: "engineering",
    name: "Engineering & Product Team",
    lead: "Sarah Chen (CTO)",
    roles: ["CTO", "Backend Engineer", "Frontend Engineer", "QA Engineer", "DevOps"],
    eventCount: 3,
  },
  {
    key: "marketing",
    name: "Growth & Marketing Team",
    lead: "Maya Patel (CMO)",
    roles: ["CMO", "Content Strategist", "Growth Specialist", "Social Media Lead"],
    eventCount: 3,
  },
  {
    key: "operations",
    name: "Operations & Support Team",
    lead: "David Vance (COO)",
    roles: ["COO", "Customer Success Lead", "Customer Support Specialist"],
    eventCount: 2,
  },
];

export function ProductOnboardingWizard({ isOpen, onClose, onCompleted }: ProductOnboardingWizardProps) {
  const { onboardWorkspace } = useAuth();

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [companyName, setCompanyName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [emailDomain, setEmailDomain] = useState("");
  const [githubRepo, setGithubRepo] = useState("");
  const [googleWorkspaceEmail, setGoogleWorkspaceEmail] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [companySize, setCompanySize] = useState("11-50");
  const [companyType, setCompanyType] = useState("SaaS Platform");

  const [connectedApps, setConnectedApps] = useState<string[]>([
    "github",
    "google_workspace",
    "slack",
    "linear",
    "sentry",
    "stripe",
    "vercel",
    "notion",
  ]);

  const [selectedExecs, setSelectedExecs] = useState<string[]>([
    "CTO",
    "CMO",
    "COO",
    "CFO",
    "CHIEF_OF_STAFF",
  ]);

  const [selectedTeams, setSelectedTeams] = useState<string[]>([
    "engineering",
    "marketing",
    "operations",
  ]);

  const [customClones, setCustomClones] = useState<any[]>([]);
  const [showCustomModal, setShowCustomModal] = useState(false);

  if (!isOpen) return null;

  const toggleApp = (provider: string) => {
    setConnectedApps((prev) =>
      prev.includes(provider) ? prev.filter((p) => p !== provider) : [...prev, provider]
    );
  };

  const toggleExec = (key: string) => {
    setSelectedExecs((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleTeam = (key: string) => {
    setSelectedTeams((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleNameBlur = () => {
    if (companyName && !emailDomain) {
      const clean = companyName.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9]/g, "");
      setEmailDomain(`${clean}.com`);
      setWebsiteUrl(`https://${clean}.com`);
      setGithubRepo(`${clean}/platform`);
      setGoogleWorkspaceEmail(`admin@${clean}.com`);
    }
  };

  const handleFinishOnboarding = async () => {
    if (!companyName.trim()) {
      setError("Company name is required.");
      setStep(1);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const appsPayload = connectedApps.map((provider) => {
        const appInfo = APPS_GRID.find((a) => a.provider === provider);
        return {
          provider,
          scope: appInfo?.scope || "operational",
          accountName: `${companyName} ${appInfo?.name || provider}`,
          accountEmail: googleWorkspaceEmail || `admin@${emailDomain || "company.com"}`,
        };
      });

      await onboardWorkspace({
        name: companyName.trim(),
        websiteUrl: websiteUrl.trim() || `https://${emailDomain || "company.com"}`,
        emailDomain: emailDomain.trim() || "company.com",
        githubRepo: githubRepo.trim(),
        googleWorkspaceEmail: googleWorkspaceEmail.trim(),
        productDescription: productDescription.trim(),
        companySize,
        companyType,
        connectedApps: appsPayload,
        selectedExecutives: selectedExecs,
        selectedTeams: selectedTeams,
        customClones: customClones,
      });

      onClose();
      if (onCompleted) onCompleted();
    } catch (err: any) {
      setError(err?.message || "Failed to initialize company workspace.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs font-sans">
      <div className="relative w-full max-w-4xl bg-white border border-slate-200/90 shadow-2xl rounded-2xl flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m3 0v-4a1 1 0 011-1h2a1 1 0 011 1v4m-4 0h4" />
                </svg>
              </div>
              <div>
                <h1 className="text-base font-semibold text-slate-900 tracking-tight">
                  New Product Workspace
                </h1>
                <p className="text-xs text-slate-500">
                  Onboard your product, connect operational tools, and provision your executive leadership team.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Stepper Tabs */}
          <div className="grid grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-xs">
            {[
              { num: 1, label: "Product Info" },
              { num: 2, label: "Connect Tools" },
              { num: 3, label: "Leadership" },
              { num: 4, label: "Teams" },
              { num: 5, label: "Review & Launch" },
            ].map((s) => {
              const isActive = step === s.num;
              const isPast = step > s.num;
              return (
                <button
                  key={s.num}
                  onClick={() => setStep(s.num)}
                  className={`flex items-center gap-2 pb-2 text-left border-b-2 font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "border-slate-900 text-slate-900 font-semibold"
                      : isPast
                      ? "border-emerald-600 text-emerald-700"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : isPast
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}>
                    {isPast ? (
                      <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      s.num
                    )}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-lg flex items-center gap-2.5">
              <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Product & Company Setup */}
          {step === 1 && (
            <div className="space-y-5 bg-white border border-slate-200/90 p-6 rounded-xl shadow-xs">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">1. Product Identity & Domain</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure your product's domain. Your AI teammates will receive official work email addresses on this domain.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Company / Product Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Inc, Linear, Stripe"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    onBlur={handleNameBlur}
                    className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Company Domain (Work Identities)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. acme.com"
                    value={emailDomain}
                    onChange={(e) => setEmailDomain(e.target.value)}
                    className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Product Website URL
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. https://acme.com"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    GitHub Repository
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. acme/platform"
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Primary Workspace Admin Email
                  </label>
                  <input
                    type="email"
                    placeholder="admin@acme.com"
                    value={googleWorkspaceEmail}
                    onChange={(e) => setGoogleWorkspaceEmail(e.target.value)}
                    className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Organization Size
                  </label>
                  <select
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all"
                  >
                    <option value="1-10">1 - 10 people</option>
                    <option value="11-50">11 - 50 people</option>
                    <option value="51-200">51 - 200 people</option>
                    <option value="201+">201+ enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Industry Model
                  </label>
                  <select
                    value={companyType}
                    onChange={(e) => setCompanyType(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all"
                  >
                    <option value="SaaS Platform">SaaS Platform</option>
                    <option value="E-Commerce">E-Commerce</option>
                    <option value="Fintech / Web3">Fintech / Web3</option>
                    <option value="Agency / Services">Agency / Services</option>
                    <option value="AI / Infrastructure">AI / Infrastructure</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Product Overview & Operating Directives
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe your core product, tech stack, key customer workflows, and operational goals..."
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  className="w-full p-3.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all placeholder:text-slate-400 leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Connect Operational Apps */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 p-4 rounded-lg">
                <h3 className="text-sm font-semibold text-slate-900">2. Operational Tool Integrations</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select the services your company uses. Connected tools provide contextual awareness for your AI employees.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {APPS_GRID.map((app) => {
                  const isSelected = connectedApps.includes(app.provider);
                  const iconSvg = APP_ICONS[app.provider];

                  return (
                    <div
                      key={app.provider}
                      onClick={() => toggleApp(app.provider)}
                      className={`p-3.5 border rounded-lg transition-all cursor-pointer flex items-start justify-between gap-3 bg-white ${
                        isSelected
                          ? "border-slate-900 ring-1 ring-slate-900"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                          {iconSvg}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-slate-900">{app.name}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200">
                              {app.scope}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 leading-snug">{app.desc}</p>
                        </div>
                      </div>

                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 mt-0.5 ${
                        isSelected ? "bg-slate-900 border-slate-900 text-white" : "border-slate-300 bg-white"
                      }`}>
                        {isSelected && (
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Predefined Executive Team */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 p-4 rounded-lg flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">3. Executive Leadership Team</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Predefined executives with assigned responsibilities, spending limits, and treasury accounts.
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
                  {selectedExecs.length} Active Executives
                </span>
              </div>

              <div className="space-y-3">
                {PREDEFINED_EXECS.map((exec) => {
                  const isSelected = selectedExecs.includes(exec.key);
                  const fullEmail = `${exec.workEmail}@${emailDomain || "company.com"}`;

                  return (
                    <div
                      key={exec.key}
                      className={`border rounded-lg transition-all p-4 bg-white ${
                        isSelected
                          ? "border-slate-300 shadow-xs"
                          : "border-slate-200 opacity-60 hover:opacity-100"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className={`w-9 h-9 rounded-md flex items-center justify-center text-xs font-bold font-mono shrink-0 ${exec.avatarBg}`}>
                            {exec.key}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-slate-900">{exec.name}</span>
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-800 border border-slate-200">
                                {exec.role}
                              </span>
                              <span className="text-xs font-mono text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                                {fullEmail}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {exec.desc}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExec(exec.key)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors shrink-0 ${
                            isSelected
                              ? "bg-slate-900 text-white hover:bg-slate-800"
                              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {isSelected ? (
                            <span className="flex items-center gap-1.5">
                              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                              Enabled
                            </span>
                          ) : (
                            "+ Enable"
                          )}
                        </button>
                      </div>

                      {/* Detailed Profile */}
                      {isSelected && (
                        <div className="mt-3.5 pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="bg-slate-50 p-3 rounded border border-slate-200/80 space-y-1">
                            <span className="text-slate-900 font-semibold text-xs block">Core Responsibilities</span>
                            <ul className="space-y-1 text-slate-600 text-[11px]">
                              {exec.responsibilities.slice(0, 3).map((r, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-slate-400">•</span>
                                  <span>{r}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="bg-slate-50 p-3 rounded border border-slate-200/80 space-y-1">
                            <span className="text-slate-900 font-semibold text-xs block">Treasury & Spending Limits</span>
                            <p className="text-slate-700 text-[11px]">
                              <strong>Starting Balance:</strong> {exec.solana}
                            </p>
                            <p className="text-slate-600 text-[11px]">
                              <strong>Spending Cap:</strong> {exec.profileDetails.authority}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Predefined Teams & Custom Teammates */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 p-4 rounded-lg flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">4. Department Teams & Teammates</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Predefined team templates with established reporting lines and delegation relationships.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomModal(true)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Custom Teammate
                </button>
              </div>

              {/* Predefined Team Templates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PREDEFINED_TEAM_TEMPLATES.map((tmpl) => {
                  const isSelected = selectedTeams.includes(tmpl.key);
                  return (
                    <div
                      key={tmpl.key}
                      onClick={() => toggleTeam(tmpl.key)}
                      className={`p-4 border rounded-lg transition-all cursor-pointer flex flex-col justify-between bg-white ${
                        isSelected
                          ? "border-slate-900 ring-1 ring-slate-900"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-semibold text-xs text-slate-900">{tmpl.name}</span>
                          <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                            isSelected ? "bg-slate-900 border-slate-900 text-white" : "border-slate-300 bg-white"
                          }`}>
                            {isSelected && (
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-600 font-medium block mb-2">
                          Lead: {tmpl.lead}
                        </span>
                        <div className="space-y-1">
                          <span className="text-[10px] font-semibold uppercase text-slate-400 block">Sub-member Roles:</span>
                          <ul className="text-[11px] text-slate-600 space-y-0.5">
                            {tmpl.roles.map((r, i) => (
                              <li key={i} className="flex items-center gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-slate-400" />
                                <span>{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-4 pt-2 border-t border-slate-100 text-[10px] text-slate-400 font-mono">
                        {tmpl.eventCount} runtime event signals configured
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Custom Clones List */}
              {customClones.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 block">
                    Custom Teammates Added ({customClones.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {customClones.map((c, idx) => (
                      <div key={idx} className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">{c.name}</span>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-800 text-[10px] font-medium rounded border border-slate-200">{c.role}</span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-600 block">{c.workEmail}</span>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{c.personality}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Launch Summary */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 p-4 rounded-lg">
                <h3 className="text-sm font-semibold text-slate-900">5. Summary & Initialization</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirm onboarding parameters. Your company workspace and executive AI organization will be initialized.
                </p>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ready to Initialize</span>
                    <h2 className="text-xl font-bold text-slate-900 mt-0.5">{companyName || "Acme Inc"}</h2>
                    <p className="text-slate-500 text-xs font-mono mt-0.5">{websiteUrl || `https://${emailDomain || "company.com"}`}</p>
                  </div>
                  <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold text-xs rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    <span>FUNCTIONAL ORG READY</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="text-lg font-bold text-slate-900">{selectedExecs.length + customClones.length}</span>
                    <span className="block text-[11px] text-slate-500 uppercase tracking-wider mt-0.5">Teammates</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="text-lg font-bold text-slate-900">{selectedTeams.length}</span>
                    <span className="block text-[11px] text-slate-500 uppercase tracking-wider mt-0.5">Teams</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="text-lg font-bold text-slate-900">{connectedApps.length}</span>
                    <span className="block text-[11px] text-slate-500 uppercase tracking-wider mt-0.5">Connected Apps</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="text-lg font-bold text-slate-900">{selectedExecs.length}</span>
                    <span className="block text-[11px] text-slate-500 uppercase tracking-wider mt-0.5">Treasury Accounts</span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Work Identity Domain:</span>
                  <span className="block text-slate-900 font-mono text-xs font-medium">
                    @{emailDomain || "company.com"} (sarah@{emailDomain || "company.com"}, maya@{emailDomain || "company.com"}, etc.)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || submitting}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg disabled:opacity-30 cursor-pointer transition-colors"
          >
            ← Back
          </button>

          <div className="flex gap-3">
            {step < 5 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !companyName.trim()) {
                    setError("Company name is required.");
                    return;
                  }
                  setError(null);
                  setStep((s) => s + 1);
                }}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <span>Continue</span>
                <span>→</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinishOnboarding}
                disabled={submitting}
                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer transition-all flex items-center gap-2 shadow-xs"
              >
                {submitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Initializing Organization...</span>
                  </>
                ) : (
                  <span>Launch Workspace & AI Workforce →</span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Custom Clone Modal */}
        <CustomCloneModal
          isOpen={showCustomModal}
          onClose={() => setShowCustomModal(false)}
          emailDomain={emailDomain || "company.com"}
          onCreated={(c) => setCustomClones((prev) => [...prev, c])}
        />
      </div>
    </div>
  );
}
