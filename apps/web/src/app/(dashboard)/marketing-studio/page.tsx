"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";

type MarketingTab = "content" | "video" | "calendar" | "publishing";

const TYPE_LABELS: Record<string, string> = {
  SOCIAL_POST: "Social Post",
  BLOG: "Blog Article",
  AD_COPY: "Advertisement",
  REPURPOSED_BUNDLE: "Multi-Channel Pack",
  IMAGE_GRAPHIC: "Marketing Visual",
  UGC_VIDEO: "UGC Video",
  VIDEO_AD: "Video Ad",
};

export default function MarketingPage() {
  const { activeCompany } = useAuth();
  const companyId = activeCompany?.id;

  const [tab, setTab] = useState<MarketingTab>("content");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [assets, setAssets] = useState<any[]>([]);
  const [contentItems, setContentItems] = useState<any[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);

  // Content & Ads form
  const [assetType, setAssetType] = useState<"SOCIAL_POST" | "BLOG" | "AD_COPY" | "REPURPOSED_BUNDLE">("SOCIAL_POST");
  const [topic, setTopic] = useState("");
  const [channel, setChannel] = useState("instagram");
  const [sourceContent, setSourceContent] = useState("");

  // Video & Visual form
  const [mediaType, setMediaType] = useState<"UGC_VIDEO" | "VIDEO_AD" | "IMAGE_GRAPHIC">("UGC_VIDEO");
  const [mediaTopic, setMediaTopic] = useState("");
  const [mediaChannel, setMediaChannel] = useState("instagram");

  // Calendar goal
  const [calendarFocus, setCalendarFocus] = useState("");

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
      setNotice({ type: "err", text: err?.message || "Could not load marketing workspace." });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (payload: any, busyKey: string) => {
    if (!companyId) return;
    setBusy(busyKey);
    setNotice(null);
    try {
      const res = await api.generateLlouraMarketingAsset(companyId, payload);
      setNotice({ type: "ok", text: `Prepared "${res.asset?.title}". Review or send for publishing approval below.` });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not create content." });
    } finally {
      setBusy(null);
    }
  };

  const handleSendForApproval = async (assetId: string) => {
    if (!companyId) return;
    setBusy(`approve-${assetId}`);
    setNotice(null);
    try {
      await api.requestLlouraAssetPublishApproval(companyId, assetId);
      setNotice({ type: "ok", text: "Sent to Approvals. Nothing publishes until you approve it." });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not queue approval." });
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (assetId: string) => {
    if (!companyId) return;
    await api.deleteLlouraMarketingAsset(companyId, assetId).catch(() => null);
    await loadData();
  };

  const handleDownloadPng = (asset: any) => {
    const src = asset?.imageUrl;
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
      a.download = `${(asset.title || "visual").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      a.click();
    };
    img.src = src;
  };

  const handleGenerateCalendar = async () => {
    if (!companyId) return;
    setBusy("calendar");
    setNotice(null);
    try {
      const res = await api.generateStudioWeeklyContent(companyId, {
        platforms: ["instagram", "linkedin", "x"],
        focusGoal: calendarFocus.trim() || undefined,
      });
      setNotice({ type: "ok", text: `Drafted ${(res.items || []).length} posts for your weekly content calendar.` });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Could not create content calendar." });
    } finally {
      setBusy(null);
    }
  };

  const handlePublishCalendarItem = async (id: string) => {
    if (!companyId) return;
    setBusy(`pub-${id}`);
    setNotice(null);
    try {
      await api.publishStudioContentItem(companyId, id);
      setNotice({ type: "ok", text: "Published to your connected channel." });
      await loadData();
    } catch (err: any) {
      setNotice({ type: "err", text: err?.message || "Connect your social channel in Settings → Connected Channels first." });
    } finally {
      setBusy(null);
    }
  };

  const copyAssets = assets.filter((a) => ["SOCIAL_POST", "BLOG", "AD_COPY", "REPURPOSED_BUNDLE"].includes(a.assetType));
  const mediaAssets = assets.filter((a) => ["UGC_VIDEO", "VIDEO_AD", "IMAGE_GRAPHIC"].includes(a.assetType));

  return (
    <div className="p-6 sm:p-10 max-w-[1120px] mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Marketing</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Create social posts, UGC videos, advertisements, and plan your weekly content calendar.
          </p>
        </div>
        <Link
          href="/approvals"
          className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 self-start"
        >
          Review publishing approvals →
        </Link>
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

      {/* Clean Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: "content", label: `Posts & Ads (${copyAssets.length})` },
          { id: "video", label: `UGC Videos & Visuals (${mediaAssets.length})` },
          { id: "calendar", label: `Content Calendar (${contentItems.length})` },
          { id: "publishing", label: `Publishing (${assets.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as MarketingTab)}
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

      {/* TAB 1: POSTS, BLOGS & ADVERTISEMENTS */}
      {tab === "content" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-neutral-900">Create marketing content</h2>

            <div className="grid grid-cols-2 gap-2">
              {(["SOCIAL_POST", "AD_COPY", "BLOG", "REPURPOSED_BUNDLE"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAssetType(t)}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer transition-colors ${
                    assetType === t
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {TYPE_LABELS[t]}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">What would you like to promote?</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Free consultation week for new local customers"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
              />
            </div>

            {assetType !== "REPURPOSED_BUNDLE" ? (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-white"
                >
                  <option value="instagram">Instagram</option>
                  <option value="linkedin">LinkedIn</option>
                  <option value="facebook">Facebook</option>
                  <option value="x">X / Twitter</option>
                  <option value="google_ads">Google Ads</option>
                  <option value="blog">Website Blog</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">Paste existing text to repurpose</label>
                <textarea
                  rows={4}
                  value={sourceContent}
                  onChange={(e) => setSourceContent(e.target.value)}
                  placeholder="Paste an article, customer story, or rough notes…"
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
                />
              </div>
            )}

            <button
              disabled={busy === "content" || topic.trim().length < 3}
              onClick={() =>
                handleGenerate(
                  { assetType, topic: topic.trim(), channel, sourceContent: sourceContent.trim() || undefined },
                  "content"
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "content" ? "Writing draft…" : `Create ${TYPE_LABELS[assetType]}`}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {loading ? (
              <div className="p-10 bg-white rounded-2xl border border-neutral-200/80 text-center text-xs text-neutral-400">
                Loading drafts…
              </div>
            ) : copyAssets.length === 0 ? (
              <div className="p-10 bg-white rounded-2xl border border-neutral-200/80 text-center space-y-1.5">
                <div className="text-sm font-medium text-neutral-900">No drafts yet</div>
                <p className="text-xs text-neutral-500">
                  Describe an offer or topic on the left to create ready-to-approve posts, blogs, or ads.
                </p>
              </div>
            ) : (
              copyAssets.map((a) => (
                <div key={a.id} className="bg-white border border-neutral-200/90 rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                          {TYPE_LABELS[a.assetType] || a.assetType}
                        </span>
                        <span className="text-[11px] text-neutral-400 uppercase">{a.channel}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-neutral-900 mt-1.5">{a.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {a.status === "DRAFT" && (
                        <button
                          disabled={busy === `approve-${a.id}`}
                          onClick={() => handleSendForApproval(a.id)}
                          className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                        >
                          Send for approval
                        </button>
                      )}
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(a.content || "");
                          setNotice({ type: "ok", text: "Copied to clipboard." });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                      >
                        Copy
                      </button>
                      <button onClick={() => handleDelete(a.id)} className="px-2 py-1.5 text-neutral-400 hover:text-rose-600 text-xs cursor-pointer">
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/60 text-xs text-neutral-700 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                    {a.content}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: UGC VIDEOS, VIDEO ADS & VISUALS */}
      {tab === "video" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-neutral-200/90 rounded-2xl p-6 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-neutral-900">Create UGC video or visual</h2>
            <div className="grid grid-cols-3 gap-2">
              {(["UGC_VIDEO", "VIDEO_AD", "IMAGE_GRAPHIC"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMediaType(t)}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    mediaType === t ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-neutral-200"
                  }`}
                >
                  {TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">Product or offer focus</label>
              <textarea
                rows={3}
                value={mediaTopic}
                onChange={(e) => setMediaTopic(e.target.value)}
                placeholder="e.g. Quick customer story showing how fast we deliver results"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:border-neutral-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">Placement</label>
              <select
                value={mediaChannel}
                onChange={(e) => setMediaChannel(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 bg-white"
              >
                <option value="instagram">Instagram Reels / Feed</option>
                <option value="tiktok">TikTok</option>
                <option value="linkedin">LinkedIn</option>
                <option value="youtube">YouTube Shorts</option>
              </select>
            </div>
            <button
              disabled={busy === "media" || mediaTopic.trim().length < 3}
              onClick={() =>
                handleGenerate({ assetType: mediaType, topic: mediaTopic.trim(), channel: mediaChannel }, "media")
              }
              className="w-full py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              {busy === "media" ? "Preparing creative…" : `Create ${TYPE_LABELS[mediaType]}`}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {mediaAssets.length === 0 ? (
              <div className="p-10 bg-white rounded-2xl border border-neutral-200/80 text-center space-y-1.5">
                <div className="text-sm font-medium text-neutral-900">No videos or visuals yet</div>
                <p className="text-xs text-neutral-500">
                  Generate a UGC video script, video advertisement storyboard, or downloadable campaign visual.
                </p>
              </div>
            ) : (
              mediaAssets.map((m) => {
                const scenes: any[] = m.structuredData?.scenes || [];
                const activeScene = scenes[selectedVideoId === m.id ? sceneIdx : 0] || scenes[0];
                return (
                  <div key={m.id} className="bg-white border border-neutral-200/90 rounded-2xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                          {TYPE_LABELS[m.assetType] || m.assetType}
                        </span>
                        <h3 className="text-sm font-semibold text-neutral-900 mt-1.5">{m.title}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        {m.imageUrl && (
                          <button
                            onClick={() => handleDownloadPng(m)}
                            className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                          >
                            Download PNG
                          </button>
                        )}
                        {m.status === "DRAFT" && (
                          <button
                            onClick={() => handleSendForApproval(m.id)}
                            className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                          >
                            Send for approval
                          </button>
                        )}
                      </div>
                    </div>

                    {m.imageUrl && (
                      <div className="rounded-xl overflow-hidden border border-neutral-200">
                        <img src={m.imageUrl} alt={m.title} className="w-full h-auto max-h-72 object-contain bg-neutral-100" />
                      </div>
                    )}

                    {scenes.length > 0 && activeScene && (
                      <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] text-neutral-500">
                          <span>Scene {(selectedVideoId === m.id ? sceneIdx : 0) + 1} of {scenes.length}</span>
                          <span>{activeScene.timecode}</span>
                        </div>
                        <div className="text-sm font-semibold text-neutral-900">
                          “{activeScene.onScreenCaption || m.title}”
                        </div>
                        <p className="text-xs text-neutral-700">
                          <span className="font-medium text-neutral-900">Spoken line:</span> {activeScene.voiceover}
                        </p>
                        <p className="text-xs text-neutral-500">
                          <span className="font-medium text-neutral-700">Shot direction:</span> {activeScene.visualPrompt}
                        </p>
                        <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                          {scenes.map((_: any, i: number) => (
                            <button
                              key={i}
                              onClick={() => {
                                setSelectedVideoId(m.id);
                                setSceneIdx(i);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${
                                (selectedVideoId === m.id ? sceneIdx : 0) === i
                                  ? "bg-neutral-900 text-white"
                                  : "bg-white border border-neutral-200 text-neutral-600"
                              }`}
                            >
                              Scene {i + 1}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONTENT CALENDAR */}
      {tab === "calendar" && (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200/90 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Weekly content calendar</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Plan a week of posts tailored to your customers and schedule them across your channels.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                value={calendarFocus}
                onChange={(e) => setCalendarFocus(e.target.value)}
                placeholder="Optional weekly theme"
                className="px-3.5 py-2 text-xs rounded-xl border border-neutral-200 w-56"
              />
              <button
                disabled={busy === "calendar"}
                onClick={handleGenerateCalendar}
                className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {busy === "calendar" ? "Planning week…" : "Generate weekly plan"}
              </button>
            </div>
          </div>

          {contentItems.length === 0 ? (
            <div className="p-10 bg-white rounded-2xl border border-neutral-200/80 text-center text-xs text-neutral-500">
              No scheduled posts yet. Generate a weekly plan above to fill your calendar.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {contentItems.map((item) => (
                <div key={item.id} className="bg-white border border-neutral-200/90 rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase text-neutral-500">{item.platform}</span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {item.status}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-neutral-900">{item.title || "Scheduled post"}</div>
                    <p className="text-xs text-neutral-600 whitespace-pre-wrap line-clamp-5">{item.body}</p>
                  </div>
                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
                    <span className="text-[11px] text-neutral-400">
                      {item.scheduledFor ? new Date(item.scheduledFor).toLocaleDateString() : "Draft"}
                    </span>
                    {item.status !== "PUBLISHED" && (
                      <button
                        disabled={busy === `pub-${item.id}`}
                        onClick={() => handlePublishCalendarItem(item.id)}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                      >
                        {busy === `pub-${item.id}` ? "Publishing…" : "Publish"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PUBLISHING MANAGEMENT */}
      {tab === "publishing" && (
        <div className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">Publishing queue</h2>
            <Link href="/approvals" className="text-xs font-medium text-neutral-700 hover:text-neutral-900">
              Open Approvals →
            </Link>
          </div>
          {assets.length === 0 ? (
            <div className="p-10 text-center text-xs text-neutral-500">
              Your drafts, items waiting for approval, and published campaigns will appear here.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {assets.map((a) => (
                <div key={a.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-neutral-900 truncate">{a.title}</div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {TYPE_LABELS[a.assetType] || a.assetType} · {a.channel}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                        a.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-700"
                          : a.status === "PENDING_APPROVAL"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {a.status === "PENDING_APPROVAL" ? "Awaiting approval" : a.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>
                    {a.status === "DRAFT" && (
                      <button
                        onClick={() => handleSendForApproval(a.id)}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                      >
                        Request approval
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
