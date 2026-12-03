"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type SalesTab = "leads" | "outreach" | "inbox" | "pipeline";

const PIPELINE_STAGES = [
  { id: "NEW_LEAD", label: "New lead" },
  { id: "QUALIFIED", label: "Qualified" },
  { id: "PROPOSAL_SENT", label: "Quote sent" },
  { id: "NEGOTIATION", label: "Negotiation" },
  { id: "WON", label: "Won" },
  { id: "LOST", label: "Lost" },
];

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
}

export default function UnifiedSalesPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tab, setTab] = useState<SalesTab>("leads");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Leads & Outreach data
  const [campaign, setCampaign] = useState<any | null>(null);
  const [prospects, setProspects] = useState<any[]>([]);
  const [voiceCalls, setVoiceCalls] = useState<any[]>([]);

  // Inbox, Pipeline & Quotes data
  const [conversations, setConversations] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);

  // Forms: Lead Discovery
  const [searchQuery, setSearchQuery] = useState("");
  const [manualLead, setManualLead] = useState({ companyName: "", contactName: "", email: "" });

  // Forms: Cold Calling
  const [callForm, setCallForm] = useState({ companyName: "", contactName: "", phoneNumber: "", objective: "Introduce our services and book a short intro call" });

  // Inbox state
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({
    channel: "WHATSAPP" as "WHATSAPP" | "EMAIL" | "WEBSITE",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    message: "",
  });

  // Pipeline, Quote & Follow-up state
  const [showDealModal, setShowDealModal] = useState(false);
  const [dealForm, setDealForm] = useState({ title: "", contactName: "", companyName: "", value: 2000, stage: "NEW_LEAD", nextStep: "" });
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ dealId: "", clientName: "", clientEmail: "", scopeNotes: "", discountPercent: 0 });
  const [followUpOffer, setFollowUpOffer] = useState("");

  const loadAll = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const [mkt, callsRes, salesRes] = await Promise.all([
        api.getMarketingOverview(companyId),
        api.getLlouraVoiceCalls(companyId),
        api.getLlouraSalesOverview(companyId),
      ]);
      setCampaign(mkt.activeCampaign || (mkt.campaigns || [])[0] || null);
      setProspects(mkt.prospects || []);
      setVoiceCalls(callsRes.calls || []);
      const convs = salesRes.conversations || [];
      setConversations(convs);
      setDeals(salesRes.deals || []);
      setQuotes(salesRes.quotes || []);
      if (!selectedConvId && convs.length > 0) {
        setSelectedConvId(convs[0].id);
        setReplyText(convs[0].aiSuggestedReply || "");
      }
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not load Sales workspace." });
    } finally {
      setLoading(false);
    }
  }, [companyId, selectedConvId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const ensureCampaignId = async (): Promise<string | null> => {
    if (campaign?.id) return campaign.id;
    if (!companyId) return null;
    const res = await api.analyzeMarketingSite(companyId, { campaignName: `${activeCompany?.name || "Business"} Lead List` });
    setCampaign(res.campaign);
    return res.campaign?.id || null;
  };

  // Lead Discovery
  const handleFindLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !searchQuery.trim()) return;
    setBusy("discover");
    setNotice(null);
    try {
      const cid = await ensureCampaignId();
      if (!cid) throw new Error("Could not initialise lead list.");
      const res = await api.discoverMarketingProspects(companyId, cid, { icpQuery: searchQuery.trim(), maxLeads: 10 });
      setNotice({ type: "ok", text: `Found ${(res.prospects || []).length} potential customer(s) and verified contact details.` });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Lead search failed." });
    } finally {
      setBusy(null);
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || (!manualLead.companyName.trim() && !manualLead.email.trim())) return;
    setBusy("add-lead");
    setNotice(null);
    try {
      const cid = await ensureCampaignId();
      if (!cid) throw new Error("Could not initialise lead list.");
      await api.addMarketingProspect(companyId, cid, {
        companyName: manualLead.companyName.trim() || undefined,
        contactName: manualLead.contactName.trim() || undefined,
        email: manualLead.email.trim() || undefined,
      });
      setManualLead({ companyName: "", contactName: "", email: "" });
      setNotice({ type: "ok", text: "Lead added." });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not add lead." });
    } finally {
      setBusy(null);
    }
  };

  // Outreach & Cold Calls
  const handlePrepareEmails = async () => {
    if (!companyId || !campaign?.id) return;
    setBusy("emails");
    setNotice(null);
    try {
      const res = await api.generateMarketingSequences(companyId, campaign.id);
      setNotice({ type: "ok", text: `Drafted personalised outreach emails for ${(res.prospects || []).length} lead(s).` });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not draft emails." });
    } finally {
      setBusy(null);
    }
  };

  const handleRequestEmailApproval = async () => {
    if (!companyId || !campaign?.id) return;
    setBusy("approve-email");
    setNotice(null);
    try {
      const res = await api.requestLlouraOutreachApproval(companyId, { campaignId: campaign.id });
      setNotice({ type: "ok", text: `Sent ${res.recipientCount} outreach email(s) to Approvals. Nothing is sent until you approve.` });
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not queue approval." });
    } finally {
      setBusy(null);
    }
  };

  const handlePrepareCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !callForm.companyName.trim() || !callForm.phoneNumber.trim()) return;
    setBusy("call");
    setNotice(null);
    try {
      await api.prepareLlouraVoiceCall(companyId, callForm);
      setCallForm({ companyName: "", contactName: "", phoneNumber: "", objective: "Introduce our services and book a short intro call" });
      setNotice({ type: "ok", text: "Call script prepared and sent to Approvals before dialling." });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not prepare call." });
    } finally {
      setBusy(null);
    }
  };

  // Unified Inbox
  const filteredConvs = conversations.filter((c) => channelFilter === "ALL" || c.channel === channelFilter);
  const activeConv = conversations.find((c) => c.id === selectedConvId) || filteredConvs[0] || null;

  const handleSyncEmail = async () => {
    if (!companyId) return;
    setBusy("sync-email");
    setNotice(null);
    try {
      const res = await api.syncLlouraGmailInbox(companyId);
      setNotice({ type: "ok", text: `Synced ${res.synced ?? 0} recent email conversation(s).` });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Connect your Email in Settings → Connected Channels to sync inbox." });
    } finally {
      setBusy(null);
    }
  };

  const handleLogEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !enquiryForm.contactName.trim() || !enquiryForm.message.trim()) return;
    setBusy("enquiry");
    setNotice(null);
    try {
      const res = await api.ingestLlouraInboundMessage(companyId, {
        channel: enquiryForm.channel,
        contactName: enquiryForm.contactName.trim(),
        contactEmail: enquiryForm.contactEmail.trim() || undefined,
        contactPhone: enquiryForm.contactPhone.trim() || undefined,
        message: enquiryForm.message.trim(),
      });
      setShowEnquiryModal(false);
      setEnquiryForm({ channel: "WHATSAPP", contactName: "", contactEmail: "", contactPhone: "", message: "" });
      setSelectedConvId(res.conversation?.id);
      setReplyText(res.conversation?.aiSuggestedReply || "");
      setNotice({ type: "ok", text: "Customer enquiry logged and reply drafted." });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not log enquiry." });
    } finally {
      setBusy(null);
    }
  };

  const handleSendReply = async () => {
    if (!companyId || !activeConv || !replyText.trim()) return;
    setBusy("reply");
    setNotice(null);
    try {
      await api.sendLlouraConversationReply(companyId, activeConv.id, { text: replyText.trim(), sender: "OWNER" });
      setReplyText("");
      setNotice({ type: "ok", text: `Reply sent to ${activeConv.contactName}.` });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not send reply." });
    } finally {
      setBusy(null);
    }
  };

  // Pipeline, Quotes & Follow-ups
  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !dealForm.title.trim()) return;
    setBusy("deal");
    try {
      await api.createLlouraDeal(companyId, { ...dealForm, value: Number(dealForm.value) || 0 });
      setShowDealModal(false);
      setDealForm({ title: "", contactName: "", companyName: "", value: 2000, stage: "NEW_LEAD", nextStep: "" });
      setNotice({ type: "ok", text: "Deal added to your pipeline." });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not create deal." });
    } finally {
      setBusy(null);
    }
  };

  const handleMoveStage = async (dealId: string, stage: string) => {
    if (!companyId) return;
    await api.updateLlouraDeal(companyId, dealId, { stage });
    await loadAll();
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !quoteForm.clientName.trim() || !quoteForm.scopeNotes.trim()) return;
    setBusy("quote");
    try {
      const res = await api.generateLlouraQuote(companyId, {
        dealId: quoteForm.dealId || undefined,
        clientName: quoteForm.clientName.trim(),
        clientEmail: quoteForm.clientEmail.trim() || undefined,
        scopeNotes: quoteForm.scopeNotes.trim(),
        discountPercent: Number(quoteForm.discountPercent) || 0,
      });
      setShowQuoteModal(false);
      setQuoteForm({ dealId: "", clientName: "", clientEmail: "", scopeNotes: "", discountPercent: 0 });
      setNotice({ type: "ok", text: `Quotation ${res.quote?.quoteNumber} prepared and sent to Approvals before emailing.` });
      await loadAll();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not create quote." });
    } finally {
      setBusy(null);
    }
  };

  const handleMarkPaid = async (q: any) => {
    if (!companyId) return;
    setBusy(`pay-${q.id}`);
    try {
      await api.recordLlouraQuotePayment(companyId, q.id, { paymentStatus: "PAID", paidAmount: q.totalAmount });
      setNotice({ type: "ok", text: "Payment recorded and deal marked Won." });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handlePrepareFollowUps = async () => {
    if (!companyId) return;
    setBusy("followups");
    setNotice(null);
    try {
      const res = await api.createLlouraReactivationCampaign(companyId, {
        segment: "DORMANT",
        offerNotes: followUpOffer.trim() || "Friendly check-in with leads who haven’t responded yet",
      });
      setFollowUpOffer("");
      setNotice({ type: "ok", text: `Prepared follow-up for ${res.targetCount} contact(s) and queued in Approvals.` });
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not prepare follow-ups." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="p-6 sm:p-10 max-w-[1160px] mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Sales</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Find new leads, manage email and phone outreach, reply to WhatsApp and email enquiries, and track deals.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <Link
            href="/onboarding"
            className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-colors"
          >
            Auto-research from website →
          </Link>
          <Link
            href="/approvals"
            className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700"
          >
            Review outreach approvals
          </Link>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Clean 4-Tab Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: "leads", label: `Lead Discovery (${prospects.length})` },
          { id: "outreach", label: `Email & Cold Calling (${voiceCalls.length})` },
          { id: "inbox", label: `Inbox & WhatsApp (${conversations.length})` },
          { id: "pipeline", label: `Pipeline & Follow-ups (${deals.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as SalesTab)}
            className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-neutral-900 text-white"
                : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LEAD DISCOVERY & MANAGEMENT */}
      {tab === "leads" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleFindLeads} className="lg:col-span-8 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-3">
              <h2 className="text-sm font-semibold text-neutral-900">Find potential customers</h2>
              <p className="text-xs text-neutral-500">
                Describe the businesses or customers you want to reach in plain English.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='e.g. "Dental clinics in Austin" or "Independent coffee shops in Manchester"'
                  className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy === "discover" || !searchQuery.trim()}
                  className="px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer shrink-0"
                >
                  {busy === "discover" ? "Searching…" : "Find leads"}
                </button>
              </div>
            </form>

            <form onSubmit={handleAddLead} className="lg:col-span-4 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-neutral-900">Add lead manually</h2>
              <input
                value={manualLead.companyName}
                onChange={(e) => setManualLead({ ...manualLead, companyName: e.target.value })}
                placeholder="Business name"
                className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={manualLead.contactName}
                  onChange={(e) => setManualLead({ ...manualLead, contactName: e.target.value })}
                  placeholder="Contact name"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
                />
                <input
                  value={manualLead.email}
                  onChange={(e) => setManualLead({ ...manualLead, email: e.target.value })}
                  placeholder="Email"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-200"
                />
              </div>
              <button
                type="submit"
                disabled={busy === "add-lead"}
                className="w-full py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                {busy === "add-lead" ? "Adding…" : "+ Add lead"}
              </button>
            </form>
          </div>

          <div className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Your leads ({prospects.length})</h3>
              {prospects.length > 0 && (
                <button
                  onClick={() => setTab("outreach")}
                  className="px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                >
                  Prepare outreach →
                </button>
              )}
            </div>
            {loading ? (
              <div className="p-8 text-center text-xs text-neutral-400">Loading leads…</div>
            ) : prospects.length === 0 ? (
              <div className="p-10 text-center text-xs text-neutral-500">
                No leads yet. Describe your ideal customer above or ask Lloura to find leads for your business.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-100 text-[11px] text-neutral-400 bg-neutral-50/70">
                      <th className="py-3 px-6 font-medium">Business</th>
                      <th className="py-3 px-4 font-medium">Contact</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-6 font-medium text-right">Next step</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {prospects.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/60">
                        <td className="py-3.5 px-6">
                          <div className="font-medium text-neutral-900">{p.companyName}</div>
                          <div className="text-[11px] text-neutral-400">{p.contactName || "Decision maker"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-neutral-600">
                          <div>{p.email || "No email found"}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {p.linkedinUrl && (
                              <a href={p.linkedinUrl} target="_blank" rel="noreferrer" className="text-[11px] text-[#2373F4] hover:underline">
                                LinkedIn ↗
                              </a>
                            )}
                            {p.xHandle && (
                              <a
                                href={`https://x.com/${String(p.xHandle).replace(/^@/, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-neutral-500 hover:underline"
                              >
                                {p.xHandle} ↗
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 text-[11px]">
                            {p.outreachStatus || "New"}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <button
                            onClick={() => {
                              setCallForm({ ...callForm, companyName: p.companyName || "", contactName: p.contactName || "" });
                              setTab("outreach");
                            }}
                            className="text-xs font-medium text-neutral-700 hover:text-neutral-900 underline underline-offset-2 cursor-pointer"
                          >
                            Prepare call
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EMAIL OUTREACH & AI COLD CALLING */}
      {tab === "outreach" && (
        <div className="space-y-6">
          {/* Email Outreach */}
          <div className="bg-white border border-neutral-200/90 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Email outreach campaigns</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Lloura drafts personalised emails for each lead and waits for your approval before sending.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                disabled={busy === "emails" || !campaign?.id}
                onClick={handlePrepareEmails}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                {busy === "emails" ? "Drafting…" : "1. Draft emails"}
              </button>
              <button
                disabled={busy === "approve-email" || !campaign?.id}
                onClick={handleRequestEmailApproval}
                className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "approve-email" ? "Sending to Approvals…" : "2. Send for approval"}
              </button>
            </div>
          </div>

          {/* AI Cold Calling */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handlePrepareCall} className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-3.5 h-fit">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Prepare a cold call</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Draft a clear call script and review it in Approvals before placing the call.
                </p>
              </div>
              <input
                required
                value={callForm.companyName}
                onChange={(e) => setCallForm({ ...callForm, companyName: e.target.value })}
                placeholder="Business name *"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={callForm.contactName}
                  onChange={(e) => setCallForm({ ...callForm, contactName: e.target.value })}
                  placeholder="Contact name"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
                />
                <input
                  required
                  value={callForm.phoneNumber}
                  onChange={(e) => setCallForm({ ...callForm, phoneNumber: e.target.value })}
                  placeholder="Phone number *"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
                />
              </div>
              <textarea
                rows={2}
                value={callForm.objective}
                onChange={(e) => setCallForm({ ...callForm, objective: e.target.value })}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
              />
              <button
                type="submit"
                disabled={busy === "call"}
                className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "call" ? "Preparing script…" : "Prepare call & request approval"}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {voiceCalls.length === 0 ? (
                <div className="p-10 bg-white rounded-2xl border border-neutral-200/80 text-center text-xs text-neutral-500">
                  Prepared phone outreach scripts and completed call notes appear here.
                </div>
              ) : (
                voiceCalls.map((c) => (
                  <div key={c.id} className="bg-white border border-neutral-200/90 rounded-2xl p-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-sm font-medium text-neutral-900">{c.companyName}</span>
                        <span className="text-xs text-neutral-500 ml-2">{c.phoneNumber}</span>
                      </div>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {c.status === "WAITING_APPROVAL" ? "Awaiting approval" : c.status}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 bg-neutral-50 p-3 rounded-xl whitespace-pre-wrap">
                      {c.callScript}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: UNIFIED INBOX & WHATSAPP CONVERSATIONS */}
      {tab === "inbox" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {["ALL", "WHATSAPP", "EMAIL", "WEBSITE"].map((ch) => (
                <button
                  key={ch}
                  onClick={() => setChannelFilter(ch)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                    channelFilter === ch
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {ch === "ALL" ? "All" : ch.charAt(0) + ch.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={busy === "sync-email"}
                onClick={handleSyncEmail}
                className="px-3.5 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer"
              >
                {busy === "sync-email" ? "Syncing…" : "Sync email"}
              </button>
              <button
                onClick={() => setShowEnquiryModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer"
              >
                + Log enquiry
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[440px]">
            <div className="lg:col-span-4 bg-white border border-neutral-200/90 rounded-2xl overflow-hidden flex flex-col">
              {filteredConvs.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500 my-auto">
                  No conversations here yet. Sync your email or log a WhatsApp enquiry.
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 overflow-y-auto max-h-[480px]">
                  {filteredConvs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSelectedConvId(c.id);
                        setReplyText(c.aiSuggestedReply || "");
                      }}
                      className={`w-full text-left p-4 hover:bg-neutral-50 transition-colors cursor-pointer ${
                        activeConv?.id === c.id ? "bg-neutral-50 border-l-2 border-neutral-900" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-neutral-900 truncate">{c.contactName}</span>
                        <span className="text-[11px] text-neutral-400">{c.channel}</span>
                      </div>
                      <p className="text-xs text-neutral-500 truncate mt-1">{c.lastMessagePreview || c.aiIntentSummary}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-8 bg-white border border-neutral-200/90 rounded-2xl flex flex-col justify-between overflow-hidden">
              {!activeConv ? (
                <div className="p-10 text-center text-xs text-neutral-400 my-auto">
                  Select a customer conversation to read messages and send a reply.
                </div>
              ) : (
                <>
                  <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-neutral-900">{activeConv.contactName}</div>
                      <div className="text-xs text-neutral-500">
                        {activeConv.channel} {activeConv.contactEmail || activeConv.contactPhone ? `· ${activeConv.contactEmail || activeConv.contactPhone}` : ""}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setQuoteForm({ ...quoteForm, clientName: activeConv.contactName || "", clientEmail: activeConv.contactEmail || "" });
                        setShowQuoteModal(true);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      Prepare quote
                    </button>
                  </div>

                  <div className="p-6 space-y-3 overflow-y-auto max-h-[280px] flex-1">
                    {(activeConv.messages || []).map((m: any, i: number) => (
                      <div
                        key={i}
                        className={`max-w-[82%] p-3.5 rounded-2xl text-xs leading-relaxed ${
                          m.sender === "CUSTOMER"
                            ? "bg-neutral-100 text-neutral-800 mr-auto"
                            : "bg-neutral-900 text-white ml-auto"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{m.text}</div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 border-t border-neutral-100 bg-neutral-50/70 space-y-2.5">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Review or edit suggested reply…"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        disabled={busy === "reply" || !replyText.trim()}
                        onClick={handleSendReply}
                        className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                      >
                        {busy === "reply" ? "Sending…" : "Send reply"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SALES PIPELINE, QUOTES & FOLLOW-UPS */}
      {tab === "pipeline" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-neutral-900">Sales pipeline</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowQuoteModal(true)}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                + Prepare quote
              </button>
              <button
                onClick={() => setShowDealModal(true)}
                className="px-3.5 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer"
              >
                + New deal
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PIPELINE_STAGES.map((st) => {
              const stageDeals = deals.filter((d) => d.stage === st.id);
              const total = stageDeals.reduce((s, d) => s + (Number(d.value) || 0), 0);
              return (
                <div key={st.id} className="bg-white border border-neutral-200/90 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-900">
                      {st.label} <span className="text-neutral-400 font-normal">({stageDeals.length})</span>
                    </span>
                    <span className="text-xs font-medium text-neutral-600">{fmtMoney(total)}</span>
                  </div>
                  {stageDeals.length === 0 ? (
                    <div className="py-5 text-center text-[11px] text-neutral-400 border border-dashed border-neutral-200 rounded-xl">
                      No deals
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {stageDeals.map((deal) => (
                        <div key={deal.id} className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/70 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-medium text-neutral-900">{deal.title}</div>
                            <span className="text-xs font-semibold text-neutral-900">{fmtMoney(deal.value)}</span>
                          </div>
                          <select
                            value={deal.stage}
                            onChange={(e) => handleMoveStage(deal.id, e.target.value)}
                            className="w-full text-[11px] px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white"
                          >
                            {PIPELINE_STAGES.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                Stage: {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Follow-up Management & Quotes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-neutral-900">Follow up with non-responders</h3>
              <p className="text-xs text-neutral-500">
                Draft a friendly check-in for customers and leads who haven’t replied yet. Sent to Approvals before going out.
              </p>
              <div className="flex gap-2">
                <input
                  value={followUpOffer}
                  onChange={(e) => setFollowUpOffer(e.target.value)}
                  placeholder="Optional note or offer (e.g. Quick check-in this week)"
                  className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
                />
                <button
                  disabled={busy === "followups"}
                  onClick={handlePrepareFollowUps}
                  className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer shrink-0"
                >
                  {busy === "followups" ? "Drafting…" : "Prepare follow-up"}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-neutral-900">Recent quotations & payments</h3>
              {quotes.length === 0 ? (
                <p className="text-xs text-neutral-500">Quotes you prepare will appear here for payment tracking.</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {quotes.slice(0, 4).map((q) => (
                    <div key={q.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-medium text-neutral-900">{q.clientName} · {fmtMoney(q.totalAmount)}</div>
                        <div className="text-[11px] text-neutral-500">{q.quoteNumber} · {q.paymentStatus}</div>
                      </div>
                      {q.paymentStatus !== "PAID" && (
                        <button
                          disabled={busy === `pay-${q.id}`}
                          onClick={() => handleMarkPaid(q)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium cursor-pointer"
                        >
                          Mark paid
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals: Log Enquiry, New Deal, Prepare Quote */}
      {showEnquiryModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleLogEnquiry} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-md p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Log customer enquiry</h3>
              <button type="button" onClick={() => setShowEnquiryModal(false)} className="text-neutral-400 cursor-pointer">✕</button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["WHATSAPP", "EMAIL", "WEBSITE"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setEnquiryForm({ ...enquiryForm, channel: ch })}
                  className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    enquiryForm.channel === ch ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-neutral-200"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
            <input
              required
              value={enquiryForm.contactName}
              onChange={(e) => setEnquiryForm({ ...enquiryForm, contactName: e.target.value })}
              placeholder="Customer name *"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <textarea
              required
              rows={3}
              value={enquiryForm.message}
              onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })}
              placeholder="What did the customer ask?"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowEnquiryModal(false)} className="px-3.5 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy === "enquiry"} className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer">
                {busy === "enquiry" ? "Saving…" : "Save & draft reply"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showDealModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleCreateDeal} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-md p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Add sales deal</h3>
              <button type="button" onClick={() => setShowDealModal(false)} className="text-neutral-400 cursor-pointer">✕</button>
            </div>
            <input
              required
              value={dealForm.title}
              onChange={(e) => setDealForm({ ...dealForm, title: e.target.value })}
              placeholder="Deal name *"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={dealForm.contactName}
                onChange={(e) => setDealForm({ ...dealForm, contactName: e.target.value })}
                placeholder="Customer name"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
              />
              <input
                type="number"
                value={dealForm.value}
                onChange={(e) => setDealForm({ ...dealForm, value: Number(e.target.value) })}
                placeholder="Value ($)"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowDealModal(false)} className="px-3.5 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy === "deal"} className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer">Save deal</button>
            </div>
          </form>
        </div>
      )}

      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/25 flex items-center justify-center p-4">
          <form onSubmit={handleCreateQuote} className="bg-white rounded-2xl border border-neutral-200 shadow-xl w-full max-w-md p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">Prepare quotation</h3>
              <button type="button" onClick={() => setShowQuoteModal(false)} className="text-neutral-400 cursor-pointer">✕</button>
            </div>
            <input
              required
              value={quoteForm.clientName}
              onChange={(e) => setQuoteForm({ ...quoteForm, clientName: e.target.value })}
              placeholder="Customer name *"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <input
              type="email"
              value={quoteForm.clientEmail}
              onChange={(e) => setQuoteForm({ ...quoteForm, clientEmail: e.target.value })}
              placeholder="Customer email"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <textarea
              required
              rows={3}
              value={quoteForm.scopeNotes}
              onChange={(e) => setQuoteForm({ ...quoteForm, scopeNotes: e.target.value })}
              placeholder="What products or services should be included? *"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
            />
            <div>
              <label className="block text-xs text-neutral-600 mb-1">Optional discount (%)</label>
              <input
                type="number"
                min={0}
                max={80}
                value={quoteForm.discountPercent}
                onChange={(e) => setQuoteForm({ ...quoteForm, discountPercent: Number(e.target.value) })}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-200"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowQuoteModal(false)} className="px-3.5 py-2 rounded-xl border border-neutral-200 text-xs cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy === "quote"} className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-medium cursor-pointer">
                {busy === "quote" ? "Preparing…" : "Send to Approvals"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
