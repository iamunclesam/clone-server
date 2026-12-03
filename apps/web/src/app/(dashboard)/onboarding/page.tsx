"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { LlouraLogoMark } from "@/components/LlouraLogo";

const INDUSTRIES = [
  "Local Services & Trades",
  "Agency & Consulting",
  "Healthcare & Clinics",
  "Software & SaaS",
  "E-commerce & Retail",
  "Real Estate & Property",
  "Hospitality & Food",
  "Finance & Accounting",
  "Education & Coaching",
  "Other",
];

const GROWTH_GOALS = [
  { id: "Find new customers", desc: "Discover qualified businesses and buyers in your market" },
  { id: "Grow brand awareness", desc: "Stay consistently visible across social channels" },
  { id: "Create marketing content", desc: "Draft posts, UGC videos, and ads in your voice" },
  { id: "Run outreach campaigns", desc: "Send personalised email and phone outreach with approval" },
  { id: "Manage customer enquiries", desc: "Keep email, WhatsApp, and website messages organised" },
  { id: "Increase sales", desc: "Track deals, follow up reliably, and close more revenue" },
];

const CHANNELS = [
  { id: "email", oauthKey: "gmail", name: "Email", desc: "Send outreach and reply to customer enquiries from your inbox" },
  { id: "whatsapp", oauthKey: null, name: "WhatsApp", desc: "Manage WhatsApp customer messages in one place" },
  { id: "instagram", oauthKey: "instagram", name: "Instagram", desc: "Publish posts and short videos directly to Instagram" },
  { id: "linkedin", oauthKey: "linkedin", name: "LinkedIn", desc: "Share updates and reach business decision makers" },
  { id: "website", oauthKey: null, name: "Website", desc: "Capture website enquiries and keep business details synced" },
];

function GuidedOnboardingInner() {
  const router = useRouter();
  const { activeCompany, refreshState, loading: authLoading } = useAuth();
  const companyId = activeCompany?.id;

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = useState(false);

  // Step 1: Business Information
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [location, setLocation] = useState("");
  const [industry, setIndustry] = useState("");

  // Step 2: Understand the Business
  const [businessCategory, setBusinessCategory] = useState("");
  const [productsAndServices, setProductsAndServices] = useState("");
  const [idealCustomerProfile, setIdealCustomerProfile] = useState("");
  const [targetAudience, setTargetAudience] = useState("");

  // Step 3: Growth Goals
  const [goals, setGoals] = useState<string[]>(["Find new customers", "Create marketing content", "Increase sales"]);

  // Step 4: Connect Business Channels
  const [connectedChannels, setConnectedChannels] = useState<Record<string, boolean>>({});
  const [connectingChannel, setConnectingChannel] = useState<string | null>(null);

  // Step 5: Approval Preferences (Exact Requested Defaults)
  const [approvalPreferences, setApprovalPreferences] = useState<{
    leadResearch: "AUTO" | "APPROVAL";
    contentGeneration: "AUTO_DRAFT_APPROVE_PUBLISH" | "APPROVAL";
    coldOutreach: "AUTO" | "APPROVAL";
    customerResponses: "AUTO" | "APPROVAL";
    followUps: "AUTO" | "APPROVAL";
  }>({
    leadResearch: "AUTO",
    contentGeneration: "AUTO_DRAFT_APPROVE_PUBLISH",
    coldOutreach: "APPROVAL",
    customerResponses: "APPROVAL",
    followUps: "AUTO",
  });

  useEffect(() => {
    if (!activeCompany) return;
    if (!businessName && activeCompany.name) setBusinessName(activeCompany.name);
    if (!websiteUrl && activeCompany.websiteUrl) {
      setWebsiteUrl(activeCompany.websiteUrl);
      setConnectedChannels((prev) => ({ ...prev, website: true }));
    }
    if (!productsAndServices && activeCompany.productDescription) {
      setProductsAndServices(activeCompany.productDescription);
    }
  }, [activeCompany]);

  useEffect(() => {
    if (!companyId) return;
    api
      .getIntegrations(companyId)
      .then((res) => {
        const connected: Record<string, boolean> = {};
        for (const acc of res.connections || []) {
          if (acc.status === "CONNECTED") {
            if (acc.provider === "gmail") connected.email = true;
            if (acc.provider === "instagram") connected.instagram = true;
            if (acc.provider === "linkedin") connected.linkedin = true;
          }
        }
        if (websiteUrl.trim()) connected.website = true;
        setConnectedChannels((prev) => ({ ...prev, ...connected }));
      })
      .catch(() => null);
  }, [companyId, websiteUrl]);

  const handleStep1Continue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setError("Please enter your business name.");
      return;
    }
    setError(null);
    if (websiteUrl.trim()) {
      setConnectedChannels((prev) => ({ ...prev, website: true }));
    }

    if (companyId && (websiteUrl.trim() || !productsAndServices.trim())) {
      setAnalyzing(true);
      try {
        const res = await api.analyzeLlouraOnboardingWebsite(companyId, {
          websiteUrl: websiteUrl.trim(),
          businessName: businessName.trim(),
          industry: industry.trim(),
          location: location.trim(),
        });
        if (res.businessCategory) setBusinessCategory(res.businessCategory);
        if (res.productsAndServices) setProductsAndServices(res.productsAndServices);
        if (res.idealCustomerProfile) setIdealCustomerProfile(res.idealCustomerProfile);
        if (res.targetAudience) setTargetAudience(res.targetAudience);
        setAutoFilledNotice(Boolean(websiteUrl.trim()));
      } catch {
        // Proceed smoothly even if website cannot be reached
        if (!businessCategory) setBusinessCategory(industry || "Small Business");
      } finally {
        setAnalyzing(false);
      }
    }
    setStep(2);
  };

  const toggleGoal = (goalId: string) => {
    setGoals((prev) => (prev.includes(goalId) ? prev.filter((g) => g !== goalId) : [...prev, goalId]));
  };

  const handleConnectChannel = async (ch: (typeof CHANNELS)[number]) => {
    if (!companyId) return;
    if (ch.oauthKey) {
      setConnectingChannel(ch.id);
      setError(null);
      try {
        const res = await api.connectIntegration(companyId, ch.oauthKey, { returnTo: "/onboarding" });
        if (res?.authorizationUrl) {
          window.open(res.authorizationUrl, "_blank", "noopener,noreferrer");
          setConnectedChannels((prev) => ({ ...prev, [ch.id]: true }));
        }
      } catch {
        // Allow user to mark channel for later setup without blocking onboarding
        setConnectedChannels((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }));
      } finally {
        setConnectingChannel(null);
      }
    } else {
      setConnectedChannels((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }));
    }
  };

  const handleFinishSetup = async () => {
    if (!companyId) return;
    setSaving(true);
    setError(null);
    try {
      await api.completeLlouraOnboarding(companyId, {
        businessName: businessName.trim(),
        websiteUrl: websiteUrl.trim() || undefined,
        location: location.trim() || undefined,
        industry: industry.trim() || undefined,
        businessCategory: businessCategory.trim() || undefined,
        productsAndServices: productsAndServices.trim() || undefined,
        idealCustomerProfile: idealCustomerProfile.trim() || undefined,
        targetAudience: targetAudience.trim() || undefined,
        goals,
        connectedChannels,
        approvalPreferences,
      });
      await refreshState().catch(() => null);
      setStep(6);
    } catch (err: any) {
      setError(err?.message || "Could not finish setup. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F7]">
        <div className="text-sm text-neutral-500">Preparing your setup…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-neutral-900 flex flex-col font-sans">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-[720px] mx-auto px-6 pt-8 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <LlouraLogoMark className="w-7 h-7" />
          <span className="text-[15px] font-semibold tracking-tight text-neutral-900">Lloura</span>
        </div>
        {step <= 5 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-500">Step {step} of 5</span>
            <button
              type="button"
              onClick={() => router.push("/overview")}
              className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              Exit to dashboard
            </button>
          </div>
        )}
      </header>

      {/* Subtle Progress Bar */}
      {step <= 5 && (
        <div className="w-full max-w-[720px] mx-auto px-6 pb-6">
          <div className="h-1 w-full bg-neutral-200/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-900 transition-all duration-300"
              style={{ width: `${(step / 5) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Content Card */}
      <main className="flex-1 w-full max-w-[720px] mx-auto px-6 pb-16 flex flex-col justify-center">
        <div className="bg-white border border-neutral-200/90 rounded-2xl p-8 sm:p-10 shadow-2xs space-y-6">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* STEP 1: BUSINESS INFORMATION */}
          {step === 1 && (
            <form onSubmit={handleStep1Continue} className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  Tell us about your business
                </h1>
                <p className="text-sm text-neutral-500">
                  Add your website if you have one and Lloura will fill in the details for you automatically.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Business name *</label>
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Oakwood Dental Clinic"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Website URL <span className="text-neutral-400 font-normal">(optional)</span>
                  </label>
                  <input
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourbusiness.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none transition-colors"
                  />
                  <p className="text-xs text-neutral-400 mt-1.5">
                    We analyse your website to understand your services and customers automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">Business location</label>
                    <input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Austin, TX or London, UK"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">Industry</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none transition-colors"
                    >
                      <option value="">Select industry…</option>
                      {INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={analyzing}
                  className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-sm font-medium cursor-pointer transition-colors"
                >
                  {analyzing ? "Analysing website…" : "Continue"}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: UNDERSTAND THE BUSINESS */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  Review your business profile
                </h1>
                <p className="text-sm text-neutral-500">
                  {autoFilledNotice
                    ? "We prepopulated this from your website. Edit anything so it sounds just like your business."
                    : "Help Lloura understand what you offer and who you serve best."}
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Business category</label>
                  <input
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value)}
                    placeholder="e.g. Boutique Accounting Firm"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Products and services offered</label>
                  <textarea
                    rows={3}
                    value={productsAndServices}
                    onChange={(e) => setProductsAndServices(e.target.value)}
                    placeholder="Describe what customers buy from you and the main outcome you deliver…"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Ideal customer profile</label>
                  <textarea
                    rows={2}
                    value={idealCustomerProfile}
                    onChange={(e) => setIdealCustomerProfile(e.target.value)}
                    placeholder="Who are your best customers? (e.g. local homeowners, growing e-commerce stores)"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Target audience</label>
                  <input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. Business owners with 5–50 staff in North America"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: GROWTH GOALS */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  What are your main growth goals?
                </h1>
                <p className="text-sm text-neutral-500">
                  Select everything you want Lloura to help with. You can change these anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GROWTH_GOALS.map((g) => {
                  const selected = goals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGoal(g.id)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? "border-neutral-900 bg-neutral-50 ring-1 ring-neutral-900"
                          : "border-neutral-200 bg-white hover:border-neutral-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-900">{g.id}</span>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                            selected ? "bg-neutral-900 border-neutral-900 text-white" : "border-neutral-300"
                          }`}
                        >
                          {selected ? "✓" : ""}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">{g.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CONNECT BUSINESS CHANNELS */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  Connect your business channels
                </h1>
                <p className="text-sm text-neutral-500">
                  Connect the channels you use today, or skip this step and connect them later in Settings.
                </p>
              </div>

              <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                {CHANNELS.map((ch) => {
                  const isConnected = Boolean(connectedChannels[ch.id]);
                  return (
                    <div key={ch.id} className="px-4 py-3.5 bg-white flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-neutral-900">{ch.name}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">{ch.desc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={connectingChannel === ch.id}
                        onClick={() => handleConnectChannel(ch)}
                        className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          isConnected
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-white text-neutral-800 border-neutral-200 hover:bg-neutral-50"
                        }`}
                      >
                        {connectingChannel === ch.id ? "Connecting…" : isConnected ? "Connected ✓" : "Connect"}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Back
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  >
                    Skip for now
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: APPROVAL PREFERENCES */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  Set your approval preferences
                </h1>
                <p className="text-sm text-neutral-500">
                  You stay in control. Choose what Lloura prepares automatically and what waits for your approval.
                </p>
              </div>

              <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
                {/* 1. Lead research */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Lead research</div>
                    <div className="text-xs text-neutral-500">Find and verify potential customers matching your profile</div>
                  </div>
                  <select
                    value={approvalPreferences.leadResearch}
                    onChange={(e) => setApprovalPreferences({ ...approvalPreferences, leadResearch: e.target.value as any })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50"
                  >
                    <option value="AUTO">Automatic (Recommended)</option>
                    <option value="APPROVAL">Approval required</option>
                  </select>
                </div>

                {/* 2. Content generation */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Content generation</div>
                    <div className="text-xs text-neutral-500">Create social posts, videos, and ad drafts</div>
                  </div>
                  <select
                    value={approvalPreferences.contentGeneration}
                    onChange={(e) => setApprovalPreferences({ ...approvalPreferences, contentGeneration: e.target.value as any })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50"
                  >
                    <option value="AUTO_DRAFT_APPROVE_PUBLISH">Automatic drafts, approval to publish</option>
                    <option value="APPROVAL">Approval for drafts & publishing</option>
                  </select>
                </div>

                {/* 3. Cold outreach */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Cold outreach</div>
                    <div className="text-xs text-neutral-500">Send cold emails and place outreach calls</div>
                  </div>
                  <select
                    value={approvalPreferences.coldOutreach}
                    onChange={(e) => setApprovalPreferences({ ...approvalPreferences, coldOutreach: e.target.value as any })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50"
                  >
                    <option value="APPROVAL">Approval required (Recommended)</option>
                    <option value="AUTO">Automatic within limits</option>
                  </select>
                </div>

                {/* 4. Customer responses */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Customer responses</div>
                    <div className="text-xs text-neutral-500">Reply to incoming WhatsApp, email, and website enquiries</div>
                  </div>
                  <select
                    value={approvalPreferences.customerResponses}
                    onChange={(e) => setApprovalPreferences({ ...approvalPreferences, customerResponses: e.target.value as any })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50"
                  >
                    <option value="APPROVAL">Approval initially (Recommended)</option>
                    <option value="AUTO">Automatic replies</option>
                  </select>
                </div>

                {/* 5. Follow-ups */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Follow-ups</div>
                    <div className="text-xs text-neutral-500">Check back in with leads who haven’t responded</div>
                  </div>
                  <select
                    value={approvalPreferences.followUps}
                    onChange={(e) => setApprovalPreferences({ ...approvalPreferences, followUps: e.target.value as any })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-neutral-50"
                  >
                    <option value="AUTO">Automatic within authorised rules</option>
                    <option value="APPROVAL">Approval required</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinishSetup}
                  className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
                >
                  {saving ? "Organising your workspace…" : "Finish setup"}
                </button>
              </div>
            </div>
          )}

          {/* SETUP COMPLETION SCREEN */}
          {step === 6 && (
            <div className="py-4 text-center space-y-6">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto text-lg font-semibold">
                ✓
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
                  {businessName || "Your business"} is ready
                </h1>
                <p className="text-sm text-neutral-500">
                  Lloura has organised your marketing and sales workspace based on your business profile and approval rules.
                </p>
              </div>

              <div className="max-w-md mx-auto text-left bg-neutral-50 border border-neutral-200/80 rounded-xl p-4 space-y-2 text-xs text-neutral-700">
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Business profile and customer audience saved</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Approval preferences applied across marketing and sales</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>First marketing draft and customer enquiry prepared for your review</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => router.push("/overview")}
                className="px-7 py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                Go to your dashboard →
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F7] text-sm text-neutral-500">
          Loading setup…
        </div>
      }
    >
      <GuidedOnboardingInner />
    </Suspense>
  );
}
