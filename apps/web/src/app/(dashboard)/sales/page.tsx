"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type SalesTab = "inbox" | "pipeline" | "quotes" | "reactivation";

const PIPELINE_STAGES = [
  { id: "NEW_LEAD", label: "New Lead", badge: "bg-slate-100 text-slate-700" },
  { id: "QUALIFIED", label: "Qualified", badge: "bg-sky-50 text-sky-700" },
  { id: "PROPOSAL_SENT", label: "Proposal Sent", badge: "bg-indigo-50 text-indigo-700" },
  { id: "NEGOTIATION", label: "Negotiation", badge: "bg-amber-50 text-amber-800" },
  { id: "WON", label: "Won", badge: "bg-emerald-50 text-emerald-700" },
  { id: "LOST", label: "Lost", badge: "bg-rose-50 text-rose-700" },
];

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
}

export default function SalesWorkspacePage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tab, setTab] = useState<SalesTab>("inbox");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [conversations, setConversations] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);

  // Inbox state
  const [channelFilter, setChannelFilter] = useState<string>("ALL");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [showInboundModal, setShowInboundModal] = useState(false);
  const [inboundForm, setInboundForm] = useState({
    channel: "WHATSAPP" as "WHATSAPP" | "EMAIL" | "WEBSITE",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    companyName: "",
    message: "",
  });

  // Pipeline New Deal form
  const [showDealModal, setShowDealModal] = useState(false);
  const [dealForm, setDealForm] = useState({
    title: "",
    contactName: "",
    contactEmail: "",
    companyName: "",
    value: 2500,
    stage: "NEW_LEAD",
    nextStep: "Send discovery follow-up",
  });

  // Quote Generator form
  const [quoteForm, setQuoteForm] = useState({
    dealId: "",
    clientName: "",
    clientEmail: "",
    clientCompany: "",
    title: "",
    scopeNotes: "",
    discountPercent: 0,
    taxPercent: 0,
  });

  // Reactivation form
  const [reactivationSegment, setReactivationSegment] = useState("DORMANT");
  const [reactivationOffer, setReactivationOffer] = useState("");
  const [reactivationPreview, setReactivationPreview] = useState<any>(null);

  const loadData = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getLlouraSalesOverview(companyId);
      const convs = res.conversations || [];
      setConversations(convs);
      setDeals(res.deals || []);
      setQuotes(res.quotes || []);
      if (!selectedConvId && convs.length > 0) {
        setSelectedConvId(convs[0].id);
        setReplyText(convs[0].aiSuggestedReply || "");
      }
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load Sales workspace" });
    } finally {
      setLoading(false);
    }
  }, [companyId, selectedConvId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredConversations = conversations.filter((c) => channelFilter === "ALL" || c.channel === channelFilter);
  const activeConv = conversations.find((c) => c.id === selectedConvId) || filteredConversations[0] || null;

  const handleSelectConversation = (conv: any) => {
    setSelectedConvId(conv.id);
    setReplyText(conv.aiSuggestedReply || "");
  };

  const handleSyncGmail = async () => {
    if (!companyId) return;
    setBusy("sync-gmail");
    setBanner(null);
    try {
      const res = await api.syncLlouraGmailInbox(companyId);
      setBanner({ type: "ok", text: `Synced ${res.synced ?? 0} recent customer email(s) into the Unified Inbox.` });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Gmail sync failed — connect Gmail in Integrations first." });
    } finally {
      setBusy(null);
    }
  };

  const handleIngestInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !inboundForm.contactName.trim() || !inboundForm.message.trim()) return;
    setBusy("ingest");
    setBanner(null);
    try {
      const res = await api.ingestLlouraInboundMessage(companyId, {
        ...inboundForm,
        contactEmail: inboundForm.contactEmail.trim() || undefined,
        contactPhone: inboundForm.contactPhone.trim() || undefined,
        companyName: inboundForm.companyName.trim() || undefined,
      });
      setShowInboundModal(false);
      setInboundForm({ channel: "WHATSAPP", contactName: "", contactEmail: "", contactPhone: "", companyName: "", message: "" });
      setSelectedConvId(res.conversation?.id);
      setReplyText(res.conversation?.aiSuggestedReply || "");
      setBanner({ type: "ok", text: "Inbound message logged and AI Co-Pilot reply drafted." });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not log inbound message" });
    } finally {
      setBusy(null);
    }
  };

  const handleDraftAiReply = async (convId: string) => {
    if (!companyId) return;
    setBusy("draft-ai");
    try {
      const res = await api.draftLlouraAiReply(companyId, convId);
      setReplyText(res.conversation?.aiSuggestedReply || "");
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "AI reply draft failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleSendReply = async () => {
    if (!companyId || !activeConv || !replyText.trim()) return;
    setBusy("send-reply");
    setBanner(null);
    try {
      const res = await api.sendLlouraConversationReply(companyId, activeConv.id, {
        text: replyText.trim(),
        sender: "OWNER",
      });
      setReplyText("");
      setBanner({ type: "ok", text: `Reply sent (${res.deliveryStatus || "LOGGED"}).` });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to send reply" });
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateSegment = async (convId: string, segment: string) => {
    if (!companyId) return;
    await api.updateLlouraConversation(companyId, convId, { segment });
    await loadData();
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !dealForm.title.trim()) return;
    setBusy("create-deal");
    setBanner(null);
    try {
      await api.createLlouraDeal(companyId, { ...dealForm, value: Number(dealForm.value) || 0 });
      setShowDealModal(false);
      setDealForm({ title: "", contactName: "", contactEmail: "", companyName: "", value: 2500, stage: "NEW_LEAD", nextStep: "" });
      setBanner({ type: "ok", text: "Deal added to Sales Pipeline." });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to create deal" });
    } finally {
      setBusy(null);
    }
  };

  const handleMoveDealStage = async (dealId: string, stage: string) => {
    if (!companyId) return;
    await api.updateLlouraDeal(companyId, dealId, { stage });
    await loadData();
  };

  const handleGenerateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !quoteForm.clientName.trim() || !quoteForm.scopeNotes.trim()) return;
    setBusy("quote");
    setBanner(null);
    try {
      const res = await api.generateLlouraQuote(companyId, {
        dealId: quoteForm.dealId || undefined,
        clientName: quoteForm.clientName.trim(),
        clientEmail: quoteForm.clientEmail.trim() || undefined,
        clientCompany: quoteForm.clientCompany.trim() || undefined,
        title: quoteForm.title.trim() || undefined,
        scopeNotes: quoteForm.scopeNotes.trim(),
        discountPercent: Number(quoteForm.discountPercent) || 0,
        taxPercent: Number(quoteForm.taxPercent) || 0,
      });
      setQuoteForm({ dealId: "", clientName: "", clientEmail: "", clientCompany: "", title: "", scopeNotes: "", discountPercent: 0, taxPercent: 0 });
      setBanner({
        type: "ok",
        text: `Quotation ${res.quote?.quoteNumber} generated (${fmtMoney(res.quote?.totalAmount)}) and queued in Approvals for owner sign-off before sending.`,
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to generate quotation" });
    } finally {
      setBusy(null);
    }
  };

  const handleUpdatePayment = async (quoteId: string, paymentStatus: "UNPAID" | "PARTIAL" | "PAID" | "OVERDUE", totalAmount: number) => {
    if (!companyId) return;
    setBusy(`pay-${quoteId}`);
    setBanner(null);
    try {
      await api.recordLlouraQuotePayment(companyId, quoteId, {
        paymentStatus,
        paidAmount: paymentStatus === "PAID" ? totalAmount : paymentStatus === "PARTIAL" ? Math.round(totalAmount / 2) : 0,
      });
      setBanner({
        type: "ok",
        text: paymentStatus === "PAID" ? "Payment marked PAID and linked deal updated to WON!" : `Payment status updated to ${paymentStatus}.`,
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not update payment" });
    } finally {
      setBusy(null);
    }
  };

  const handleCreateReactivation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;
    setBusy("reactivation");
    setBanner(null);
    try {
      const res = await api.createLlouraReactivationCampaign(companyId, {
        segment: reactivationSegment,
        offerNotes: reactivationOffer.trim() || undefined,
      });
      setReactivationPreview(res);
      setBanner({
        type: "ok",
        text: `Win-back campaign drafted for ${res.targetCount} contact(s) and queued in Approvals.`,
      });
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not create reactivation campaign" });
    } finally {
      setBusy(null);
    }
  };

  const totalPipelineValue = deals.filter((d) => !["WON", "LOST"].includes(d.stage)).reduce((s, d) => s + (Number(d.value) || 0), 0);
  const wonRevenue = deals.filter((d) => d.stage === "WON").reduce((s, d) => s + (Number(d.value) || 0), 0);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1360px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">Division 3</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">Sales & Conversion</h1>
          <p className="text-sm text-slate-500 mt-1">
            Unified WhatsApp, Email & Website inbox, visual sales pipeline, AI proposals & quotations, payment tracking, and customer reactivation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-[11px] text-slate-500">Active Pipeline · Won</div>
            <div className="text-xs font-semibold text-slate-900">
              {fmtMoney(totalPipelineValue)} · <span className="text-emerald-700">{fmtMoney(wonRevenue)}</span>
            </div>
          </div>
          <Link
            href="/approvals"
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            Quote Approvals →
          </Link>
        </div>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="opacity-60 hover:opacity-100 cursor-pointer ml-4">
            ✕
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 w-fit flex-wrap">
        {[
          { id: "inbox", label: `Unified Inbox (${conversations.length})` },
          { id: "pipeline", label: `Sales Pipeline (${deals.length})` },
          { id: "quotes", label: `Proposals & Payments (${quotes.length})` },
          { id: "reactivation", label: "Customer Reactivation" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as SalesTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              tab === t.id ? "bg-white text-slate-900 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: UNIFIED INBOX */}
      {tab === "inbox" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {["ALL", "WHATSAPP", "EMAIL", "WEBSITE"].map((ch) => (
                <button
                  key={ch}
                  onClick={() => setChannelFilter(ch)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                    channelFilter === ch
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {ch === "ALL" ? "All Channels" : ch}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={busy === "sync-gmail"}
                onClick={handleSyncGmail}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
              >
                {busy === "sync-gmail" ? "Syncing Gmail..." : "↻ Sync Gmail Inbox"}
              </button>
              <button
                onClick={() => setShowInboundModal(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
              >
                + Log Inbound Message
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[460px]">
            {/* Thread List */}
            <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs flex flex-col">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-700">
                Conversations ({filteredConversations.length})
              </div>
              {loading ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading inbox...</div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                  <div>No threads in this channel yet.</div>
                  <button
                    onClick={() => setShowInboundModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    + Simulate WhatsApp / Web Inquiry
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 overflow-y-auto max-h-[500px]">
                  {filteredConversations.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleSelectConversation(c)}
                      className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                        activeConv?.id === c.id ? "bg-indigo-50/50 border-l-2 border-indigo-600" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">{c.contactName}</span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {c.channel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-1">{c.lastMessagePreview}</p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                          {c.segment}
                        </span>
                        {c.status === "AI_DRAFT_READY" && (
                          <span className="text-[10px] font-medium text-emerald-700">● AI Draft Ready</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Thread Detail & AI Co-Pilot */}
            <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-xl shadow-2xs flex flex-col justify-between overflow-hidden">
              {!activeConv ? (
                <div className="p-12 text-center text-xs text-slate-400 my-auto">
                  Select a conversation to inspect history, qualify the lead, and send AI-assisted replies.
                </div>
              ) : (
                <>
                  <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{activeConv.contactName}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {activeConv.channel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {activeConv.companyName || ""} {activeConv.contactEmail || activeConv.contactPhone || ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={activeConv.segment || "NEW"}
                        onChange={(e) => handleUpdateSegment(activeConv.id, e.target.value)}
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        {["NEW", "QUALIFIED", "HOT", "CUSTOMER", "DORMANT"].map((seg) => (
                          <option key={seg} value={seg}>
                            Segment: {seg}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => {
                          setQuoteForm({
                            ...quoteForm,
                            clientName: activeConv.contactName || "",
                            clientEmail: activeConv.contactEmail || "",
                            clientCompany: activeConv.companyName || "",
                          });
                          setTab("quotes");
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Create Quote
                      </button>
                    </div>
                  </div>

                  {activeConv.aiIntentSummary && (
                    <div className="px-5 py-2 bg-indigo-50/60 border-b border-indigo-100 text-[11px] text-indigo-900">
                      <span className="font-semibold">AI Intent Summary:</span> {activeConv.aiIntentSummary}
                    </div>
                  )}

                  <div className="p-5 space-y-3 overflow-y-auto max-h-[290px] flex-1">
                    {(activeConv.messages || []).map((m: any, idx: number) => (
                      <div
                        key={idx}
                        className={`max-w-[82%] p-3 rounded-xl text-xs leading-relaxed ${
                          m.sender === "CUSTOMER"
                            ? "bg-slate-100 text-slate-800 mr-auto"
                            : "bg-slate-900 text-white ml-auto"
                        }`}
                      >
                        <div className="text-[10px] opacity-70 mb-1">
                          {m.sender === "CUSTOMER" ? activeConv.contactName : "Lloura / You"}
                        </div>
                        <div className="whitespace-pre-wrap">{m.text}</div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700">AI Co-Pilot Reply Composer</span>
                      <button
                        disabled={busy === "draft-ai"}
                        onClick={() => handleDraftAiReply(activeConv.id)}
                        className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        {busy === "draft-ai" ? "Drafting..." : "↻ Regenerate AI Reply"}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write or refine AI suggested reply..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:border-slate-400 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        disabled={busy === "send-reply" || !replyText.trim()}
                        onClick={handleSendReply}
                        className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                      >
                        {busy === "send-reply" ? "Sending..." : `Send via ${activeConv.channel}`}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALES PIPELINE */}
      {tab === "pipeline" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Deal Pipeline Board</h2>
            <button
              onClick={() => setShowDealModal(true)}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              + New Deal
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {PIPELINE_STAGES.map((st) => {
              const stageDeals = deals.filter((d) => d.stage === st.id);
              const stageSum = stageDeals.reduce((s, d) => s + (Number(d.value) || 0), 0);
              return (
                <div key={st.id} className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${st.badge}`}>
                      {st.label} ({stageDeals.length})
                    </span>
                    <span className="text-xs font-semibold text-slate-800">{fmtMoney(stageSum)}</span>
                  </div>
                  {stageDeals.length === 0 ? (
                    <div className="p-4 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-lg">
                      No deals in {st.label}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {stageDeals.map((deal) => (
                        <div key={deal.id} className="bg-white border border-slate-200/80 rounded-lg p-3.5 space-y-2 shadow-2xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-900">{deal.title}</div>
                            <span className="text-xs font-bold text-slate-900">{fmtMoney(deal.value)}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {deal.contactName || "Contact"} {deal.companyName ? `· ${deal.companyName}` : ""}
                          </div>
                          {deal.nextStep && (
                            <div className="text-[11px] text-slate-600 bg-slate-50 px-2 py-1 rounded">
                              Next: {deal.nextStep}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                            <select
                              value={deal.stage}
                              onChange={(e) => handleMoveDealStage(deal.id, e.target.value)}
                              className="text-[11px] px-2 py-1 rounded border border-slate-200 bg-white"
                            >
                              {PIPELINE_STAGES.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Move → {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                setQuoteForm({
                                  ...quoteForm,
                                  dealId: deal.id,
                                  clientName: deal.contactName || deal.title,
                                  clientEmail: deal.contactEmail || "",
                                  clientCompany: deal.companyName || "",
                                  title: `${deal.title} Proposal`,
                                });
                                setTab("quotes");
                              }}
                              className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                            >
                              Quote →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PROPOSALS, QUOTATIONS & PAYMENT TRACKING */}
      {tab === "quotes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleGenerateQuote} className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 space-y-3.5 shadow-2xs h-fit">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Proposal & Quotation Generator</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Generates itemized pricing and executive summary. Automatically pauses in Approvals before emailing the client or applying discounts.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Client Name *</label>
                <input
                  required
                  value={quoteForm.clientName}
                  onChange={(e) => setQuoteForm({ ...quoteForm, clientName: e.target.value })}
                  placeholder="Jordan Lee"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Client Company</label>
                <input
                  value={quoteForm.clientCompany}
                  onChange={(e) => setQuoteForm({ ...quoteForm, clientCompany: e.target.value })}
                  placeholder="Northstar Logistics"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Client Email</label>
              <input
                type="email"
                value={quoteForm.clientEmail}
                onChange={(e) => setQuoteForm({ ...quoteForm, clientEmail: e.target.value })}
                placeholder="jordan@northstar.com"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project / Package Scope *</label>
              <textarea
                required
                rows={3}
                value={quoteForm.scopeNotes}
                onChange={(e) => setQuoteForm({ ...quoteForm, scopeNotes: e.target.value })}
                placeholder="e.g. Monthly SEO + paid ads management, CRM setup, and 4 UGC video creatives"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Discount % (Approval Gated)</label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={quoteForm.discountPercent}
                  onChange={(e) => setQuoteForm({ ...quoteForm, discountPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tax %</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={quoteForm.taxPercent}
                  onChange={(e) => setQuoteForm({ ...quoteForm, taxPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy === "quote"}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "quote" ? "Generating Proposal..." : "Generate Quote & Request Approval"}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {quotes.length === 0 ? (
              <div className="p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No quotations issued yet</div>
                <p className="text-xs text-slate-500">
                  Draft a customer proposal on the left — once approved, Lloura sends it via Gmail and tracks payment collection here.
                </p>
              </div>
            ) : (
              quotes.map((q) => (
                <div key={q.id} className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-slate-500">{q.quoteNumber}</span>
                        <span className="text-sm font-semibold text-slate-900">{q.title}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {q.clientName} {q.clientCompany ? `· ${q.clientCompany}` : ""} {q.clientEmail ? `(${q.clientEmail})` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold text-slate-900">{fmtMoney(q.totalAmount)}</div>
                      {q.discountPercent > 0 && (
                        <div className="text-[11px] text-amber-700 font-medium">Includes {q.discountPercent}% discount</div>
                      )}
                    </div>
                  </div>

                  {q.executiveSummary && <p className="text-xs text-slate-600">{q.executiveSummary}</p>}

                  {(q.lineItems || []).length > 0 && (
                    <div className="rounded-lg border border-slate-200/70 overflow-hidden text-xs">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-[10px] uppercase text-slate-400">
                          <tr>
                            <th className="py-1.5 px-3">Deliverable</th>
                            <th className="py-1.5 px-3 text-right">Qty</th>
                            <th className="py-1.5 px-3 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {q.lineItems.map((li: any, i: number) => (
                            <tr key={i}>
                              <td className="py-1.5 px-3 text-slate-700">{li.description}</td>
                              <td className="py-1.5 px-3 text-right text-slate-500">{li.qty}</td>
                              <td className="py-1.5 px-3 text-right font-medium text-slate-900">{fmtMoney(li.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                          q.status === "SENT" || q.status === "ACCEPTED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        Quote: {q.status}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                          q.paymentStatus === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : q.paymentStatus === "PARTIAL"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        Payment: {q.paymentStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(["UNPAID", "PARTIAL", "PAID"] as const).map((ps) => (
                        <button
                          key={ps}
                          disabled={busy === `pay-${q.id}` || q.paymentStatus === ps}
                          onClick={() => handleUpdatePayment(q.id, ps, q.totalAmount)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer disabled:opacity-40 ${
                            ps === "PAID"
                              ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          Mark {ps}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CUSTOMER REACTIVATION */}
      {tab === "reactivation" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateReactivation} className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs h-fit">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Customer Reactivation Campaign</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Re-engage dormant leads and past buyers with a warm check-in or loyalty offer. Queued in Approvals before dispatch.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Segment</label>
              <select
                value={reactivationSegment}
                onChange={(e) => setReactivationSegment(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
              >
                <option value="DORMANT">Dormant / Stale Leads</option>
                <option value="CUSTOMER">Past Customers (Repeat Purchase / Upsell)</option>
                <option value="QUALIFIED">Qualified Leads (No Recent Reply)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Win-Back Hook / Offer Notes</label>
              <textarea
                rows={3}
                value={reactivationOffer}
                onChange={(e) => setReactivationOffer(e.target.value)}
                placeholder="e.g. Complimentary Q2 performance review or 15% returning client credit"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <button
              type="submit"
              disabled={busy === "reactivation"}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "reactivation" ? "Drafting Campaign..." : "Draft Reactivation & Request Approval"}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 shadow-2xs">
            {!reactivationPreview ? (
              <div className="p-10 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">Turn dormant contacts back into revenue</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Lloura crafts personalized email and WhatsApp win-back messages tailored to your brand voice and pauses for your approval before sending.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 text-sm">Drafted Win-Back Kit ({reactivationPreview.targetCount} contacts)</span>
                  <Link href="/approvals" className="text-indigo-600 font-medium hover:text-indigo-800">
                    Approve & Send →
                  </Link>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/70 space-y-1.5">
                  <div className="font-semibold text-slate-800">Email Subject: {reactivationPreview.subject}</div>
                  <p className="text-slate-600 whitespace-pre-wrap">{reactivationPreview.body}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inbound Message Modal */}
      {showInboundModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form onSubmit={handleIngestInbound} className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Log Inbound Customer Message</h3>
              <button type="button" onClick={() => setShowInboundModal(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["WHATSAPP", "EMAIL", "WEBSITE"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setInboundForm({ ...inboundForm, channel: ch })}
                  className={`py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    inboundForm.channel === ch ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
            <input
              required
              value={inboundForm.contactName}
              onChange={(e) => setInboundForm({ ...inboundForm, contactName: e.target.value })}
              placeholder="Customer Name *"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={inboundForm.contactEmail}
                onChange={(e) => setInboundForm({ ...inboundForm, contactEmail: e.target.value })}
                placeholder="Email (optional)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
              <input
                value={inboundForm.contactPhone}
                onChange={(e) => setInboundForm({ ...inboundForm, contactPhone: e.target.value })}
                placeholder="WhatsApp phone"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <textarea
              required
              rows={3}
              value={inboundForm.message}
              onChange={(e) => setInboundForm({ ...inboundForm, message: e.target.value })}
              placeholder="Customer inquiry (e.g. Hi, how much is your monthly plan and can we start next week?)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowInboundModal(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy === "ingest"} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer">
                {busy === "ingest" ? "Drafting AI Reply..." : "Log & Draft AI Reply"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Deal Modal */}
      {showDealModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateDeal} className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Create Sales Deal</h3>
              <button type="button" onClick={() => setShowDealModal(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <input
              required
              value={dealForm.title}
              onChange={(e) => setDealForm({ ...dealForm, title: e.target.value })}
              placeholder="Deal Title (e.g. Acme Growth Retainer) *"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={dealForm.contactName}
                onChange={(e) => setDealForm({ ...dealForm, contactName: e.target.value })}
                placeholder="Contact Name"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
              <input
                value={dealForm.companyName}
                onChange={(e) => setDealForm({ ...dealForm, companyName: e.target.value })}
                placeholder="Company"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={dealForm.value}
                onChange={(e) => setDealForm({ ...dealForm, value: Number(e.target.value) })}
                placeholder="Value ($)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
              />
              <select
                value={dealForm.stage}
                onChange={(e) => setDealForm({ ...dealForm, stage: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={dealForm.nextStep}
              onChange={(e) => setDealForm({ ...dealForm, nextStep: e.target.value })}
              placeholder="Next Step"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowDealModal(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy === "create-deal"} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer">
                {busy === "create-deal" ? "Saving..." : "Create Deal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
