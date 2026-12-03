"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type StudioTab = "content" | "graphics" | "video" | "calendar";

const ASSET_LABELS: Record<string, string> = {
  SOCIAL_POST: "Social Post",
  BLOG: "SEO Blog Article",
  AD_COPY: "Paid Ad Copy Pack",
  REPURPOSED_BUNDLE: "5-Channel Repurposed Kit",
  IMAGE_GRAPHIC: "Brand Graphic",
  UGC_VIDEO: "UGC Video Script",
  VIDEO_AD: "AI Video Ad Storyboard",
};

export default function MarketingStudioPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tab, setTab] = useState<StudioTab>("content");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [assets, setAssets] = useState<any[]>([]);
  const [contentItems, setContentItems] = useState<any[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<any | null>(null);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);

  // Content / Ad / Repurpose form
  const [contentType, setContentType] = useState<"SOCIAL_POST" | "BLOG" | "AD_COPY" | "REPURPOSED_BUNDLE">("SOCIAL_POST");
  const [contentTopic, setContentTopic] = useState("");
  const [contentChannel, setContentChannel] = useState("linkedin");
  const [targetAudience, setTargetAudience] = useState("");
  const [sourceContent, setSourceContent] = useState("");

  // Image / Graphic form
  const [graphicTopic, setGraphicTopic] = useState("");
  const [graphicFormat, setGraphicFormat] = useState<"landscape" | "square">("landscape");

  // UGC / Video Ad form
  const [videoType, setVideoType] = useState<"UGC_VIDEO" | "VIDEO_AD">("UGC_VIDEO");
  const [videoTopic, setVideoTopic] = useState("");
  const [videoChannel, setVideoChannel] = useState("tiktok");

  // Calendar goal
  const [calendarGoal, setCalendarGoal] = useState("");

  const loadData = useCallback(async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getLlouraMarketingAssets(companyId);
      setAssets(res.assets || []);
      setContentItems(res.contentItems || []);
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Failed to load Marketing Studio" });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateAsset = async (payload: any, label: string) => {
    if (!companyId) return;
    setBusy(label);
    setBanner(null);
    try {
      const res = await api.generateLlouraMarketingAsset(companyId, payload);
      setSelectedAsset(res.asset);
      setActiveSceneIdx(0);
      setBanner({ type: "ok", text: `Generated "${res.asset?.title}" successfully.` });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Generation failed" });
    } finally {
      setBusy(null);
    }
  };

  const handleRequestApproval = async (assetId: string) => {
    if (!companyId) return;
    setBusy(`approve-${assetId}`);
    setBanner(null);
    try {
      await api.requestLlouraAssetPublishApproval(companyId, assetId);
      setBanner({
        type: "ok",
        text: "Queued for Human-in-the-Loop approval. Review and publish live from the Approvals workspace.",
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not queue approval" });
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!companyId) return;
    try {
      await api.deleteLlouraMarketingAsset(companyId, assetId);
      if (selectedAsset?.id === assetId) setSelectedAsset(null);
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Delete failed" });
    }
  };

  const handleDownloadGraphicPng = (asset: any) => {
    const src = asset?.imageUrl || asset?.mediaUrl;
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width || 1200;
      canvas.height = img.height || 630;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${(asset.title || "lloura-graphic").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      a.click();
    };
    img.src = src;
  };

  const handleGenerateWeeklyCalendar = async () => {
    if (!companyId) return;
    setBusy("calendar");
    setBanner(null);
    try {
      const res = await api.generateStudioWeeklyContent(companyId, {
        platforms: ["x", "linkedin", "instagram"],
        focusGoal: calendarGoal || undefined,
      });
      setBanner({ type: "ok", text: `Generated ${(res.items || []).length} scheduled posts for your weekly content calendar.` });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Could not generate weekly calendar" });
    } finally {
      setBusy(null);
    }
  };

  const handlePublishCalendarItem = async (itemId: string) => {
    if (!companyId) return;
    setBusy(`pub-${itemId}`);
    setBanner(null);
    try {
      await api.publishStudioContentItem(companyId, itemId);
      setBanner({ type: "ok", text: "Published to connected social account." });
      await loadData();
    } catch (err: any) {
      setBanner({ type: "err", text: err?.message || "Publish failed — check connected social account in Integrations." });
    } finally {
      setBusy(null);
    }
  };

  const contentAssets = assets.filter((a) => ["SOCIAL_POST", "BLOG", "AD_COPY", "REPURPOSED_BUNDLE"].includes(a.assetType));
  const graphicAssets = assets.filter((a) => a.assetType === "IMAGE_GRAPHIC");
  const videoAssets = assets.filter((a) => ["UGC_VIDEO", "VIDEO_AD"].includes(a.assetType));

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1360px] mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">Division 1</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">Marketing Studio</h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate social posts, blogs, paid ad copy, brand graphics, UGC scripts, AI video ads, and content calendars.
          </p>
        </div>
        <Link
          href="/approvals"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium self-start"
        >
          Review Publish Approvals →
        </Link>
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
          { id: "content", label: `Content, Blogs & Ads (${contentAssets.length})` },
          { id: "graphics", label: `AI Graphics (${graphicAssets.length})` },
          { id: "video", label: `UGC & Video Ads (${videoAssets.length})` },
          { id: "calendar", label: `Content Calendar (${contentItems.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as StudioTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              tab === t.id ? "bg-white text-slate-900 shadow-2xs font-semibold" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CONTENT, BLOGS, AD COPY & REPURPOSING */}
      {tab === "content" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs h-fit">
            <h2 className="text-sm font-semibold text-slate-900">AI Copy & Repurposing Engine</h2>

            <div className="grid grid-cols-2 gap-2">
              {(["SOCIAL_POST", "BLOG", "AD_COPY", "REPURPOSED_BUNDLE"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setContentType(type)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium text-left cursor-pointer transition-all ${
                    contentType === type
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {ASSET_LABELS[type]}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {contentType === "REPURPOSED_BUNDLE" ? "Campaign Theme / Title" : "Topic, Offer, or Angle"}
              </label>
              <input
                value={contentTopic}
                onChange={(e) => setContentTopic(e.target.value)}
                placeholder="e.g. Spring 20% off launch offer for busy dental clinics"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>

            {contentType !== "REPURPOSED_BUNDLE" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Channel</label>
                  <select
                    value={contentChannel}
                    onChange={(e) => setContentChannel(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:border-slate-400 focus:outline-none"
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="x">X / Twitter</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook / Meta</option>
                    <option value="google_ads">Google Search Ads</option>
                    <option value="blog">Company Blog</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target Audience</label>
                  <input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. Local SMB owners"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {contentType === "REPURPOSED_BUNDLE" && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Source Content to Repurpose (Blog, Video Transcript, or Post)
                </label>
                <textarea
                  rows={5}
                  value={sourceContent}
                  onChange={(e) => setSourceContent(e.target.value)}
                  placeholder="Paste your article, case study, or rough notes — Lloura turns it into X, LinkedIn, Instagram, Email Newsletter, and Short Video scripts..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
                />
              </div>
            )}

            <button
              disabled={busy === "content" || contentTopic.trim().length < 3}
              onClick={() =>
                handleGenerateAsset(
                  {
                    assetType: contentType,
                    topic: contentTopic.trim(),
                    channel: contentChannel,
                    targetAudience: targetAudience.trim() || undefined,
                    sourceContent: sourceContent.trim() || undefined,
                  },
                  "content"
                )
              }
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition-colors"
            >
              {busy === "content" ? "Generating with Business Brain..." : `Generate ${ASSET_LABELS[contentType]}`}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {loading ? (
              <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                Loading marketing assets...
              </div>
            ) : contentAssets.length === 0 ? (
              <div className="p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No content assets yet</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Generate your first social post, SEO blog article, paid ad copy pack, or 5-channel repurposed bundle on the left.
                </p>
              </div>
            ) : (
              contentAssets.map((asset) => (
                <div key={asset.id} className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                          {ASSET_LABELS[asset.assetType] || asset.assetType}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                          {asset.channel}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            asset.status === "PUBLISHED"
                              ? "bg-emerald-50 text-emerald-700"
                              : asset.status === "PENDING_APPROVAL"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {asset.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-1.5">{asset.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {asset.status === "DRAFT" && (
                        <button
                          disabled={busy === `approve-${asset.id}`}
                          onClick={() => handleRequestApproval(asset.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer"
                        >
                          Request Publish Approval
                        </button>
                      )}
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(asset.content || asset.body || "");
                          setBanner({ type: "ok", text: "Copied copy to clipboard." });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-medium cursor-pointer"
                      >
                        Copy
                      </button>
                      <button
                        onClick={() => handleDeleteAsset(asset.id)}
                        className="px-2 py-1.5 rounded-lg text-slate-400 hover:text-rose-600 text-[11px] cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/60 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                    {asset.content || asset.body}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AI IMAGE & GRAPHIC STUDIO */}
      {tab === "graphics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs h-fit">
            <h2 className="text-sm font-semibold text-slate-900">AI Brand Graphic Generator</h2>
            <p className="text-xs text-slate-500">
              Generate high-contrast campaign creatives, social banners, and ad cards ready for SVG or PNG export.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Campaign Headline / Creative Brief</label>
              <textarea
                rows={3}
                value={graphicTopic}
                onChange={(e) => setGraphicTopic(e.target.value)}
                placeholder="e.g. Cut customer response time from 4 hours to 30 seconds — Book a free audit"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Format</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGraphicFormat("landscape")}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    graphicFormat === "landscape" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  Landscape (1200×630)
                </button>
                <button
                  type="button"
                  onClick={() => setGraphicFormat("square")}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    graphicFormat === "square" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  Square (1080×1080)
                </button>
              </div>
            </div>
            <button
              disabled={busy === "graphic" || graphicTopic.trim().length < 3}
              onClick={() =>
                handleGenerateAsset(
                  { assetType: "IMAGE_GRAPHIC", topic: graphicTopic.trim(), format: graphicFormat, channel: "multi" },
                  "graphic"
                )
              }
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "graphic" ? "Designing Graphic..." : "Generate Marketing Graphic"}
            </button>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {graphicAssets.length === 0 ? (
              <div className="md:col-span-2 p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No graphics generated yet</div>
                <p className="text-xs text-slate-500">Create your first social banner or ad creative using the brief panel.</p>
              </div>
            ) : (
              graphicAssets.map((g) => (
                <div key={g.id} className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs flex flex-col">
                  <div className="bg-slate-950 p-3 flex items-center justify-center min-h-[210px]">
                    {g.imageUrl || g.mediaUrl ? (
                      <img src={g.imageUrl || g.mediaUrl} alt={g.title} className="w-full h-auto rounded-lg object-contain max-h-64" />
                    ) : (
                      <div className="text-xs text-slate-400">Preview unavailable</div>
                    )}
                  </div>
                  <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{g.title}</div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{g.content || g.body}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
                      <button
                        onClick={() => handleDownloadGraphicPng(g)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Download PNG
                      </button>
                      {(g.imageUrl || g.mediaUrl) && (
                        <a
                          href={g.imageUrl || g.mediaUrl}
                          download={`${(g.title || "graphic").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.svg`}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium"
                        >
                          SVG
                        </a>
                      )}
                      {g.status === "DRAFT" && (
                        <button
                          onClick={() => handleRequestApproval(g.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-medium cursor-pointer"
                        >
                          Queue Approval
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: UGC VIDEO & AI VIDEO AD STUDIO */}
      {tab === "video" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs h-fit">
            <h2 className="text-sm font-semibold text-slate-900">UGC & AI Video Ad Studio</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["UGC_VIDEO", "VIDEO_AD"] as const).map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => setVideoType(vt)}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    videoType === vt ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  {vt === "UGC_VIDEO" ? "UGC Video Script" : "AI Video Ad"}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Video Hook / Product Focus</label>
              <textarea
                rows={3}
                value={videoTopic}
                onChange={(e) => setVideoTopic(e.target.value)}
                placeholder="e.g. Show a founder saving 10 hours/week on sales follow-ups with Lloura"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Placement</label>
              <select
                value={videoChannel}
                onChange={(e) => setVideoChannel(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
              >
                <option value="tiktok">TikTok / Reels (9:16 Vertical)</option>
                <option value="youtube_shorts">YouTube Shorts</option>
                <option value="meta_video">Meta / Instagram Video Ad</option>
                <option value="linkedin_video">LinkedIn Feed Video</option>
              </select>
            </div>
            <button
              disabled={busy === "video" || videoTopic.trim().length < 3}
              onClick={() =>
                handleGenerateAsset(
                  { assetType: videoType, topic: videoTopic.trim(), channel: videoChannel },
                  "video"
                )
              }
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "video" ? "Directing Scenes..." : `Generate ${videoType === "UGC_VIDEO" ? "UGC Script" : "Video Ad Storyboard"}`}
            </button>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {videoAssets.length === 0 ? (
              <div className="p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800">No video scripts or storyboards yet</div>
                <p className="text-xs text-slate-500">
                  Generate scene-by-scene UGC creator scripts or paid AI video ad storyboards with hooks, voiceovers, and captions.
                </p>
              </div>
            ) : (
              videoAssets.map((v) => {
                const scenes: any[] = v.structuredData?.scenes || v.metadata?.scenes || [];
                const isSelected = selectedAsset?.id === v.id;
                const currentScene = scenes[isSelected ? activeSceneIdx : 0] || scenes[0];
                return (
                  <div key={v.id} className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-2xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-violet-50 text-violet-700">
                            {ASSET_LABELS[v.assetType] || v.assetType}
                          </span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                            {v.channel}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 mt-1.5">{v.title}</h3>
                      </div>
                      <button
                        onClick={() => handleRequestApproval(v.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Queue Approval
                      </button>
                    </div>

                    {scenes.length > 0 && currentScene && (
                      <div className="rounded-xl bg-slate-950 text-white p-5 space-y-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>STORYBOARD PREVIEW · {currentScene.timecode || `Scene ${(isSelected ? activeSceneIdx : 0) + 1}`}</span>
                          <span>{scenes.length} Scenes</span>
                        </div>
                        <div className="text-lg font-semibold tracking-tight text-white">
                          “{currentScene.onScreenCaption || currentScene.onScreenText || currentScene.caption || v.title}”
                        </div>
                        <p className="text-xs text-indigo-200 leading-relaxed">
                          <span className="font-semibold text-white">Voiceover:</span> {currentScene.voiceover || currentScene.dialogue}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-300">Visual / Shot:</span> {currentScene.visualPrompt || currentScene.visual || currentScene.shot}
                        </p>
                        <div className="flex items-center gap-1.5 pt-2 flex-wrap">
                          {scenes.map((sc: any, idx: number) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setSelectedAsset(v);
                                setActiveSceneIdx(idx);
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                                (isSelected ? activeSceneIdx : 0) === idx
                                  ? "bg-white text-slate-950"
                                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                              }`}
                            >
                              Scene {idx + 1} {sc.timecode ? `(${sc.timecode})` : ""}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <details className="text-xs text-slate-600">
                      <summary className="cursor-pointer font-medium text-slate-700 hover:text-slate-900">
                        View Full Production Script
                      </summary>
                      <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200/70 whitespace-pre-wrap">
                        {v.content || v.body}
                      </div>
                    </details>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SOCIAL CONTENT CALENDAR & CAMPAIGNS */}
      {tab === "calendar" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex-1 space-y-1">
              <h2 className="text-sm font-semibold text-slate-900">AI Weekly Social Content Calendar</h2>
              <p className="text-xs text-slate-500">
                Generate a 7-day multi-platform schedule tailored to your Business Brain and publish to connected channels.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                value={calendarGoal}
                onChange={(e) => setCalendarGoal(e.target.value)}
                placeholder="Optional weekly focus (e.g. drive demo bookings)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 w-64 focus:border-slate-400 focus:outline-none"
              />
              <button
                disabled={busy === "calendar"}
                onClick={handleGenerateWeeklyCalendar}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "calendar" ? "Generating 7-Day Plan..." : "Generate Weekly Calendar"}
              </button>
            </div>
          </div>

          {contentItems.length === 0 ? (
            <div className="p-10 bg-white rounded-xl border border-slate-200/80 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-800">Your content calendar is empty</div>
              <p className="text-xs text-slate-500">
                Click “Generate Weekly Calendar” to draft a complete 7-day strategy across X, LinkedIn, and Instagram.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {contentItems.map((item) => (
                <div key={item.id} className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 shadow-2xs flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {item.platform}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-700"
                            : item.status === "SCHEDULED"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900">{item.title || "Scheduled Post"}</div>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap line-clamp-5">{item.body}</p>
                  </div>
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {item.scheduledFor ? new Date(item.scheduledFor).toLocaleDateString() : "Unscheduled"}
                    </span>
                    {item.status !== "PUBLISHED" && (
                      <button
                        disabled={busy === `pub-${item.id}`}
                        onClick={() => handlePublishCalendarItem(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer"
                      >
                        {busy === `pub-${item.id}` ? "Publishing..." : "Publish Now"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
