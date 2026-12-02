/**
 * Autonomous Content, Market Research, Social Scheduler & Algorithm Intelligence Engine
 *
 * Gives the CMO (and Lloura post-onboarding) real end-to-end growth operations:
 *   1. Live Market & Competitor Research (Reddit JSON API + Hacker News Algolia + X Search)
 *   2. Weekly Content Strategy & Platform-Native Scripts (X, LinkedIn, Instagram Reels, YouTube, TikTok)
 *   3. Real Scheduled Auto-Publisher (publishes due SCHEDULED posts to connected X & LinkedIn automatically)
 *   4. Live Analytics Sync & Algorithm Study (fetches real X/YouTube metrics, analyzes winning hooks/times,
 *      persists learnings into CompanyFact so every next week's content improves automatically)
 *   5. Company SOP Generator & Post-Onboarding Autonomous Kickoff
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";

const FETCH_TIMEOUT_MS = 8000;

function extractJsonObject(raw: string): any | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {}
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function safeFetchJson(url: string, init: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    return { ok: false, status: 0, data: err?.message || "network error" };
  } finally {
    clearTimeout(timer);
  }
}

async function getConnectedToken(companyId: string, providerId: string) {
  const norm = normalizeProviderId(providerId);
  const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
  const acc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === norm);
  if (!acc) return null;
  const accessToken = decryptToken(acc.encryptedToken || "");
  const refreshToken = acc.refreshToken ? decryptToken(acc.refreshToken) : "";
  if (!accessToken) return null;
  return { acc, accessToken, refreshToken };
}

async function resolveCmo(companyId: string, employeeId?: string) {
  if (employeeId) {
    const emp = await prisma.aIEmployee.findFirst({ where: { id: employeeId, companyId } });
    if (emp) return emp;
  }
  const all = await prisma.aIEmployee.findMany({ where: { companyId } });
  return (
    (all || []).find((e: any) => /cmo|marketing|growth|content/i.test(`${e.role || ""} ${e.department || ""}`)) ||
    (all || [])[0] ||
    null
  );
}

// ─── 1. Live Market & Competitor Research (Reddit + HN + X) ──────────────────

export async function runMarketResearch(
  companyId: string,
  input: { employeeId?: string; focusTopic?: string } = {}
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");
  const cmo = await resolveCmo(companyId, input.employeeId);

  // Derive 2 crisp niche research queries from product description / goals / custom topic
  let queries: string[] = [];
  if (input.focusTopic?.trim()) {
    queries = [input.focusTopic.trim()];
  } else {
    const qLlm = await callLLM({
      preferredModel: "mistral-small-latest",
      messages: [
        {
          role: "system",
          content: "Extract 2 short search queries (2-5 words each) to find real buyer pain points, competitor discussions, and viral trends on Reddit & Hacker News for this product. Return STRICT JSON: {\"queries\":[\"q1\",\"q2\"]}.",
        },
        {
          role: "user",
          content: `Product: ${company.name} — ${company.productDescription || ""}\nGoals: ${(company.goals || []).join("; ")}`,
        },
      ],
      temperature: 0.2,
      maxTokens: 160,
      jsonMode: true,
      timeoutMs: 12000,
    });
    const parsed = qLlm.success ? extractJsonObject(qLlm.content) : null;
    if (Array.isArray(parsed?.queries) && parsed.queries.length > 0) {
      queries = parsed.queries.map((q: any) => String(q).trim()).filter(Boolean).slice(0, 2);
    }
  }
  if (queries.length === 0) {
    queries = [company.name || "AI SaaS automation", "solo founder growth"];
  }

  type RawHit = {
    source: "reddit" | "hackernews" | "x";
    title: string;
    url: string;
    author: string;
    community: string;
    snippet: string;
    score: number;
    commentsCount: number;
  };
  const rawHits: RawHit[] = [];

  // Scrape live Reddit + Hacker News (+ X if connected)
  const xConn = await getConnectedToken(companyId, "x");
  await Promise.all(
    queries.map(async (q) => {
      // Reddit public search JSON
      const rRes = await safeFetchJson(
        `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=top&t=month&limit=8`,
        { headers: { "User-Agent": "LlouraMarketResearch/1.0" } },
        7500
      );
      if (rRes.ok && Array.isArray(rRes.data?.data?.children)) {
        for (const child of rRes.data.data.children.slice(0, 8)) {
          const p = child?.data;
          if (!p?.title) continue;
          rawHits.push({
            source: "reddit",
            title: String(p.title).slice(0, 200),
            url: p.permalink ? `https://www.reddit.com${p.permalink}` : String(p.url || ""),
            author: p.author ? `u/${p.author}` : "",
            community: p.subreddit_name_prefixed || (p.subreddit ? `r/${p.subreddit}` : "Reddit"),
            snippet: String(p.selftext || p.title || "").replace(/\s+/g, " ").slice(0, 320),
            score: Number(p.ups || p.score || 0),
            commentsCount: Number(p.num_comments || 0),
          });
        }
      }

      // Hacker News Algolia live discussions
      const hnRes = await safeFetchJson(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=8`,
        {},
        7000
      );
      if (hnRes.ok && Array.isArray(hnRes.data?.hits)) {
        for (const h of hnRes.data.hits.slice(0, 8)) {
          if (!h?.title) continue;
          rawHits.push({
            source: "hackernews",
            title: String(h.title).slice(0, 200),
            url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
            author: h.author || "",
            community: "Hacker News",
            snippet: String(h.story_text || h.title || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 320),
            score: Number(h.points || 0),
            commentsCount: Number(h.num_comments || 0),
          });
        }
      }

      // Optional live X recent posts search if X is connected
      if (xConn) {
        const xRes = await safeFetchJson(
          `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(`${q} -is:retweet lang:en`)}&max_results=10&tweet.fields=public_metrics,created_at`,
          { headers: { Authorization: `Bearer ${xConn.accessToken}` } },
          6500
        );
        if (xRes.ok && Array.isArray(xRes.data?.data)) {
          for (const t of xRes.data.data.slice(0, 5)) {
            rawHits.push({
              source: "x",
              title: String(t.text || "").slice(0, 140),
              url: `https://x.com/i/web/status/${t.id}`,
              author: t.author_id || "X user",
              community: "X (Twitter)",
              snippet: String(t.text || "").slice(0, 280),
              score: Number(t.public_metrics?.like_count || 0),
              commentsCount: Number(t.public_metrics?.reply_count || 0),
            });
          }
        }
      }
    })
  );

  // Deduplicate by URL and pick top 12 highest-signal discussions
  const seenUrls = new Set<string>();
  const topHits = rawHits
    .filter((h) => {
      if (!h.url || seenUrls.has(h.url)) return false;
      seenUrls.add(h.url);
      return true;
    })
    .sort((a, b) => b.score + b.commentsCount * 2 - (a.score + a.commentsCount * 2))
    .slice(0, 12);

  // Synthesize CMO market intelligence, competitor gaps, and exact content angles
  const synthLlm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: `You are ${cmo?.name || "Maya"}, Chief Marketing Officer. Analyze live Reddit/Hacker News/X market discussions for ${company.name} and produce actionable competitive & content intelligence. Output STRICT JSON.`,
      },
      {
        role: "user",
        content: `Company: ${company.name} — ${company.productDescription || ""}
Research Queries: ${queries.join(", ")}
LIVE SCRAPED DISCUSSIONS (${topHits.length}):
${topHits.map((h, i) => `[${i}] (${h.community}, score=${h.score}, comments=${h.commentsCount}) "${h.title}" — ${h.snippet}`).join("\n") || "(No live web hits returned — synthesize strategic market research & competitor positioning angles from company profile.)"}

Return STRICT JSON:
{
  "executiveBrief": "Crisp 4-6 bullet Markdown brief covering: Top Buyer Pain Points This Week, Competitor Gaps, Viral Hook Formats, and Recommended Content Pillars.",
  "items": [
    {
      "index": 0,
      "sentiment": "PAIN_POINT" | "COMPETITOR_GAP" | "VIRAL_FORMAT" | "OPPORTUNITY",
      "insight": "1 crisp sentence on what this signals about buyers or competitors",
      "contentAngle": "Exact scroll-stopping hook/post angle ${company.name} should publish based on this"
    }
  ]
}`,
      },
    ],
    temperature: 0.25,
    maxTokens: 2000,
    jsonMode: true,
    timeoutMs: 26000,
  });

  const parsed = synthLlm.success ? extractJsonObject(synthLlm.content) : null;
  const byIdx = new Map<number, any>();
  if (Array.isArray(parsed?.items)) {
    for (const it of parsed.items) {
      if (typeof it?.index === "number") byIdx.set(it.index, it);
    }
  }

  const savedItems: any[] = [];
  for (let i = 0; i < topHits.length; i++) {
    const h = topHits[i];
    const existing = await prisma.marketResearchItem.findFirst({ where: { companyId, url: h.url } });
    if (existing) {
      savedItems.push(existing);
      continue;
    }
    const ai = byIdx.get(i) || {};
    const sentiment = ["PAIN_POINT", "COMPETITOR_GAP", "VIRAL_FORMAT", "OPPORTUNITY"].includes(ai.sentiment)
      ? ai.sentiment
      : "OPPORTUNITY";
    const created = await prisma.marketResearchItem.create({
      data: {
        companyId,
        employeeId: cmo?.id || undefined,
        source: h.source,
        title: h.title,
        url: h.url,
        author: h.author,
        community: h.community,
        snippet: h.snippet,
        score: h.score,
        commentsCount: h.commentsCount,
        sentiment,
        insight: String(ai.insight || `High-engagement thread in ${h.community} (${h.score} upvotes, ${h.commentsCount} comments).`),
        contentAngle: String(ai.contentAngle || `Write a breakdown addressing "${h.title.slice(0, 90)}" and how ${company.name} solves it.`),
        scrapedAt: new Date(),
      },
    });
    savedItems.push(created);
  }

  const executiveBrief =
    parsed?.executiveBrief ||
    `Scraped ${savedItems.length} live market discussions across ${[...new Set(savedItems.map((s) => s.community))].join(", ") || "web"} for "${queries.join(", ")}".`;

  // Persist into CompanyFact & StudioExecution (Deliverables vault)
  await prisma.companyFact
    .upsert({
      where: { companyId_key: { companyId, key: "cmo_latest_market_research" } },
      create: {
        companyId,
        key: "cmo_latest_market_research",
        content: executiveBrief.slice(0, 1800),
        kind: "VERIFIED",
        confidence: 0.9,
        knowledgeDomain: "growth",
        sourceVersion: `research:${Date.now()}`,
        lastVerifiedAt: new Date(),
      },
      update: { content: executiveBrief.slice(0, 1800), lastVerifiedAt: new Date() },
    })
    .catch(() => null);

  const execution = await prisma.studioExecution.create({
    data: {
      companyId,
      employeeId: cmo?.id || undefined,
      employeeName: cmo?.name || "CMO",
      employeeRole: cmo?.role || "Chief Marketing Officer (CMO)",
      studioDomain: "growth",
      trigger: "PLAYBOOK",
      title: `Market & Competitor Research (${queries.join(", ")})`,
      whyNow: "Live community & competitor intelligence grounds this week's content strategy in real buyer pain points.",
      actionType: "cmo.market_research",
      status: "COMPLETED",
      riskLevel: "AUTO_SAFE",
      summary: `Scraped ${savedItems.length} live discussions (${savedItems.filter((s) => s.source === "reddit").length} Reddit, ${savedItems.filter((s) => s.source === "hackernews").length} HN, ${savedItems.filter((s) => s.source === "x").length} X) and synthesized actionable content angles.`,
      artifact: { kind: "market_research", queries, markdown: executiveBrief, itemCount: savedItems.length },
      steps: [
        { timestamp: new Date().toISOString(), step: "SCRAPE_MARKETS", status: "OK", detail: `Queried Reddit, Hacker News${xConn ? ", and X" : ""} for: ${queries.join(", ")}` },
        { timestamp: new Date().toISOString(), step: "SYNTHESIZE", status: "OK", detail: `Stored ${savedItems.length} enriched research signals & content angles.` },
      ],
      completedAt: new Date(),
    },
  });

  return { items: savedItems, executiveBrief, queries, execution };
}

// ─── 2. Autonomous Weekly Content Strategy & Scheduled Social Calendar ───────

export async function generateWeeklyContentStrategy(
  companyId: string,
  input: { employeeId?: string; platforms?: string[]; focusGoal?: string } = {}
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");
  const cmo = await resolveCmo(companyId, input.employeeId);

  const [connected, researchItems, facts] = await Promise.all([
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    prisma.marketResearchItem.findMany({ where: { companyId }, take: 10, orderBy: { score: -1 } }),
    prisma.companyFact.findMany({ where: { companyId }, take: 15 }),
  ]);

  const connectedProviders: string[] = [...new Set<string>((connected || []).map((c: any) => normalizeProviderId(String(c.provider || ""))))];
  const socialSet = ["x", "linkedin", "instagram", "youtube", "tiktok"];
  const connectedSocials: string[] = connectedProviders.filter((p: string) => socialSet.includes(p));
  const targetPlatforms: string[] =
    input.platforms?.length
      ? input.platforms.filter((p) => socialSet.includes(p))
      : connectedSocials.length > 0
      ? [...new Set<string>([...connectedSocials, "x", "linkedin", "instagram"])].slice(0, 4)
      : ["x", "linkedin", "instagram", "youtube"];

  const algoFact = (facts || []).find((f: any) => f.key === "cmo_algorithm_learnings")?.content || "";
  const icpFact = (facts || []).find((f: any) => f.key === "cmo_icp_profile")?.content || "";

  const now = new Date();
  const weekOf = now.toISOString().slice(0, 10);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const prompt = `You are ${cmo?.name || "Maya"}, Autonomous Chief Marketing Officer & Content Director for ${company.name}.
Build a COMPLETE, READY-TO-PUBLISH 7-day Weekly Content Strategy & Post/Script Calendar across: ${targetPlatforms.join(", ")}.

COMPANY CONTEXT:
- Name: ${company.name} (${company.websiteUrl || ""})
- Product: ${company.productDescription || ""}
- Goals: ${(company.goals || []).join("; ") || ""}
- Extra Direction: ${input.focusGoal || "Maximize organic reach, authority, and inbound signups this week."}
${icpFact ? `- Verified ICP: ${icpFact}` : ""}
${algoFact ? `- PREVIOUS ALGORITHM & ANALYTICS LEARNINGS (APPLY THESE!): ${algoFact}` : ""}

LIVE MARKET RESEARCH SIGNALS (build posts directly from these real buyer pain points):
${researchItems.slice(0, 6).map((r: any) => `- [${r.community}] "${r.title}" -> Angle: ${r.contentAngle}`).join("\n") || "(Use core product value & founder pain points.)"}

Generate 7 high-craft, platform-native items (Mon-Sun):
- For "x": punchy post (<260 chars, strong opening line, zero cringe hashtag spam) or crisp 3-tweet thread
- For "linkedin": sharp founder story/insight post (5-8 short punchy lines, whitespace for dwell time, NO external link in body)
- For "instagram" or "tiktok": complete short-form vertical video script with [0-3s HOOK], [BODY BEATS], [VISUAL/B-ROLL CUES], [CTA]
- For "youtube": high-CTR title, thumbnail angle, 0-30s retention hook, and structured video script outline

Return STRICT JSON:
{
  "strategyOverview": "3-5 crisp sentences summarizing this week's themes, posting cadence, and algorithm optimization plan.",
  "items": [
    {
      "dayOffset": 0,
      "dayOfWeek": "Mon",
      "postHourUtc": 14,
      "platform": "x" | "linkedin" | "instagram" | "youtube" | "tiktok",
      "format": "post" | "thread" | "reel_script" | "youtube_script" | "carousel" | "short",
      "pillar": "Problem Awareness" | "Product Proof" | "Founder Story" | "Competitor Teardown" | "Tutorial",
      "title": "Short title for calendar card",
      "hook": "The exact scroll-stopping opening line",
      "body": "Full ready-to-publish copy or full script",
      "cta": "Clear low-friction CTA",
      "hashtags": ["optional", "max2"],
      "mediaNotes": "Visual/creative direction or B-roll note",
      "algorithmNotes": "Why this structure wins this platform's algorithm"
    }
  ]
}`;

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      { role: "system", content: "You are an elite CMO & viral content director. Write sharp, non-generic, platform-native posts and scripts. Output STRICT JSON only." },
      { role: "user", content: prompt },
    ],
    temperature: 0.35,
    maxTokens: 3400,
    jsonMode: true,
    timeoutMs: 32000,
  });

  const parsed = llm.success ? extractJsonObject(llm.content) : null;
  const rawItems: any[] =
    Array.isArray(parsed?.items) && parsed.items.length > 0
      ? parsed.items.slice(0, 10)
      : targetPlatforms.map((plat, i) => ({
          dayOffset: i,
          dayOfWeek: days[i % 7],
          postHourUtc: 14,
          platform: plat,
          format: plat === "youtube" ? "youtube_script" : plat === "instagram" || plat === "tiktok" ? "reel_script" : "post",
          pillar: "Product Proof",
          title: `${company.name} — ${plat.toUpperCase()} Weekly Spotlight`,
          hook: `Most founders still do manually what ${company.name} automates in minutes.`,
          body: `Most founders still waste hours on manual ops every week.\n\nWe built ${company.name} so your autonomous AI team handles research, execution, and follow-through while you focus on product.\n\n${company.productDescription || ""}`,
          cta: company.websiteUrl ? `Try it at ${company.websiteUrl}` : "Reply for early access.",
          mediaNotes: "Clean product screen recording showing real workflow.",
          algorithmNotes: "Strong contrast hook in line 1 to maximize dwell time and replies.",
        }));

  const savedItems: any[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i];
    const platform = socialSet.includes(String(it.platform).toLowerCase()) ? String(it.platform).toLowerCase() : targetPlatforms[i % targetPlatforms.length];
    const dayOffset = Math.max(0, Math.min(7, Number(it.dayOffset ?? i)));
    const scheduled = new Date(now.getTime() + (dayOffset === 0 ? 1 : dayOffset) * 24 * 60 * 60 * 1000);
    scheduled.setUTCHours(Math.max(8, Math.min(20, Number(it.postHourUtc) || 14)), 0, 0, 0);

    // Auto-schedule posts for connected auto-publishable platforms (X / LinkedIn); mark video scripts as SCRIPTED
    const canAutoPublish = (platform === "x" || platform === "linkedin") && connectedSocials.includes(platform);
    const status = canAutoPublish ? "SCHEDULED" : "SCRIPTED";

    const created = await prisma.contentItem.create({
      data: {
        companyId,
        employeeId: cmo?.id || undefined,
        employeeName: cmo?.name || "CMO",
        platform,
        format: ["post", "thread", "reel_script", "youtube_script", "carousel", "short"].includes(it.format)
          ? it.format
          : platform === "youtube"
          ? "youtube_script"
          : platform === "instagram" || platform === "tiktok"
          ? "reel_script"
          : "post",
        status,
        title: String(it.title || `${platform.toUpperCase()} Post`).slice(0, 140),
        hook: String(it.hook || "").slice(0, 260),
        body: String(it.body || "").slice(0, 4000),
        cta: String(it.cta || "").slice(0, 240),
        hashtags: Array.isArray(it.hashtags) ? it.hashtags.slice(0, 4).map(String) : [],
        mediaNotes: String(it.mediaNotes || "").slice(0, 400),
        pillar: String(it.pillar || "Product Proof").slice(0, 60),
        weekOf,
        dayOfWeek: String(it.dayOfWeek || days[dayOffset % 7]),
        scheduledFor: scheduled,
        algorithmNotes: String(it.algorithmNotes || "").slice(0, 400),
      },
    });
    savedItems.push(created);
  }

  const strategyOverview =
    parsed?.strategyOverview ||
    `Generated a 7-day multi-channel content calendar (${savedItems.length} posts & scripts across ${targetPlatforms.join(", ")}) grounded in live market research.`;

  const execution = await prisma.studioExecution.create({
    data: {
      companyId,
      employeeId: cmo?.id || undefined,
      employeeName: cmo?.name || "CMO",
      employeeRole: cmo?.role || "Chief Marketing Officer (CMO)",
      studioDomain: "growth",
      trigger: "PLAYBOOK",
      title: `Weekly Content Strategy & Calendar (Week of ${weekOf})`,
      whyNow: "Consistent multi-channel publishing calibrated to live market research & algorithm signals compounds organic acquisition.",
      actionType: "cmo.weekly_content_strategy",
      status: "COMPLETED",
      riskLevel: "AUTO_SAFE",
      summary: `${strategyOverview} Created ${savedItems.length} items (${savedItems.filter((x) => x.status === "SCHEDULED").length} auto-scheduled, ${savedItems.filter((x) => x.status === "SCRIPTED").length} scripts ready).`,
      artifact: {
        kind: "content_strategy",
        weekOf,
        markdown: `### Weekly Content Strategy (${weekOf})\n\n${strategyOverview}\n\n` +
          savedItems.map((s) => `- **${s.dayOfWeek} · ${s.platform.toUpperCase()} (${s.status})** — ${s.title}\n  - *Hook:* ${s.hook}`).join("\n"),
        itemCount: savedItems.length,
      },
      steps: [
        { timestamp: new Date().toISOString(), step: "STRATEGY_DESIGN", status: "OK", detail: `Planned ${savedItems.length} posts & scripts across ${targetPlatforms.join(", ")}.` },
        { timestamp: new Date().toISOString(), step: "CALENDAR_SCHEDULED", status: "OK", detail: `Scheduled ${savedItems.filter((x) => x.status === "SCHEDULED").length} post(s) for connected social auto-publishing.` },
      ],
      completedAt: new Date(),
    },
  });

  return { items: savedItems, strategyOverview, execution };
}

// ─── 3. Real Live Social Publisher & Autonomous Due-Post Scheduler ───────────

export async function publishContentItemNow(companyId: string, contentItemId: string) {
  const item = await prisma.contentItem.findUnique({ where: { id: contentItemId } });
  if (!item || String(item.companyId) !== String(companyId)) throw new Error("Content item not found");

  const platform = String(item.platform || "x").toLowerCase();
  if (platform !== "x" && platform !== "linkedin") {
    throw new Error(`Direct API auto-publishing is currently supported for X and LinkedIn. For ${platform.toUpperCase()}, copy the ready script & visual cues from the card.`);
  }

  const conn = await getConnectedToken(companyId, platform);
  if (!conn) {
    throw new Error(`${platform.toUpperCase()} is not connected. Connect ${platform.toUpperCase()} in Connect Apps (/integrations) first.`);
  }

  const registry = IntegrationRegistry.getInstance();
  const provider = registry.getProvider(platform);
  if (!provider) throw new Error(`Provider ${platform} unavailable`);

  const textBody = [item.body, item.cta && !item.body.includes(item.cta) ? `\n\n${item.cta}` : ""].filter(Boolean).join("").trim();
  const toolName = platform === "x" ? "x.post_tweet" : "linkedin.publish_post";
  const toolArgs =
    platform === "x"
      ? { accessToken: conn.accessToken, text: textBody.slice(0, 280) }
      : { accessToken: conn.accessToken, commentary: textBody.slice(0, 3000) };

  const res = await provider.executeTool({
    connectionId: conn.acc.id,
    toolName,
    arguments: toolArgs,
    employeeId: item.employeeId || "cmo",
    companyId,
  });

  if (!res?.success) {
    await prisma.contentItem.update({
      where: { id: item.id },
      data: { status: "FAILED", publishError: res?.error || "Publish failed" },
    });
    throw new Error(res?.error || `Failed to publish to ${platform.toUpperCase()}`);
  }

  const externalPostId = String((res.data as any)?.tweetId || (res.data as any)?.shareUrn || "");
  const publishedUrl = String((res.data as any)?.url || "");
  const updated = await prisma.contentItem.update({
    where: { id: item.id },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date(),
      externalPostId,
      publishedUrl,
      publishError: "",
    },
  });

  await prisma.activityLog
    .create({
      data: {
        companyId,
        employeeId: item.employeeId || undefined,
        actorName: item.employeeName || "CMO",
        action: `CONTENT_PUBLISHED_${platform.toUpperCase()}`,
        resource: item.title,
        status: "COMPLETED",
        details: `Published "${item.title}" to ${platform.toUpperCase()}${publishedUrl ? `: ${publishedUrl}` : ""}`,
      },
    })
    .catch(() => null);

  return updated;
}

/** Called automatically by the background scheduler every 2 minutes */
export async function processDueScheduledPosts() {
  try {
    const due = await prisma.contentItem.findMany({
      where: { status: "SCHEDULED", scheduledFor: { lte: new Date() } },
      take: 10,
    });
    let published = 0;
    for (const item of due || []) {
      if (item.platform !== "x" && item.platform !== "linkedin") continue;
      try {
        await publishContentItemNow(String(item.companyId), String(item.id));
        published += 1;
      } catch (err: any) {
        console.warn(`[ContentScheduler] Could not auto-publish ${item.id}:`, err?.message);
      }
    }
    return published;
  } catch {
    return 0;
  }
}

// ─── 4. Live Analytics Sync & Algorithm Intelligence Study ───────────────────

export async function trackAnalyticsAndStudyAlgorithm(companyId: string, input: { employeeId?: string } = {}) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");
  const cmo = await resolveCmo(companyId, input.employeeId);

  const [publishedItems, xConn, ytConn] = await Promise.all([
    prisma.contentItem.findMany({ where: { companyId, status: "PUBLISHED" }, take: 30 }),
    getConnectedToken(companyId, "x"),
    getConnectedToken(companyId, "youtube"),
  ]);

  const liveMetricsLines: string[] = [];
  let syncedCount = 0;

  // 1. Fetch live X metrics for published posts AND recent timeline tweets
  if (xConn) {
    const headers = { Authorization: `Bearer ${xConn.accessToken}` };
    const xIds = (publishedItems || []).filter((i: any) => i.platform === "x" && i.externalPostId).map((i: any) => i.externalPostId);
    if (xIds.length > 0) {
      const tRes = await safeFetchJson(
        `https://api.x.com/2/tweets?ids=${encodeURIComponent(xIds.slice(0, 20).join(","))}&tweet.fields=public_metrics,created_at`,
        { headers }
      );
      if (tRes.ok && Array.isArray(tRes.data?.data)) {
        for (const t of tRes.data.data) {
          const pm = t.public_metrics || {};
          const impressions = Number(pm.impression_count || 0);
          const likes = Number(pm.like_count || 0);
          const replies = Number(pm.reply_count || 0);
          const reposts = Number(pm.retweet_count || 0);
          const er = impressions > 0 ? Number((((likes + replies * 2 + reposts * 2) / impressions) * 100).toFixed(2)) : 0;
          const match = (publishedItems || []).find((i: any) => i.externalPostId === t.id);
          if (match) {
            await prisma.contentItem.update({
              where: { id: match.id },
              data: { metrics: { impressions, views: impressions, likes, replies, reposts, clicks: 0, engagementRate: er, fetchedAt: new Date() } },
            });
            syncedCount += 1;
            liveMetricsLines.push(`[X Published] "${match.title}" | impressions=${impressions}, likes=${likes}, replies=${replies}, reposts=${reposts}, ER=${er}%`);
          }
        }
      }
    }

    // Also inspect overall X account recent tweets for baseline algorithm patterns
    const meRes = await safeFetchJson("https://api.x.com/2/users/me?user.fields=public_metrics,username", { headers });
    if (meRes.ok && meRes.data?.data?.id) {
      const uid = meRes.data.data.id;
      const uTweets = await safeFetchJson(
        `https://api.x.com/2/users/${encodeURIComponent(uid)}/tweets?max_results=10&tweet.fields=public_metrics,created_at`,
        { headers }
      );
      if (uTweets.ok && Array.isArray(uTweets.data?.data)) {
        for (const t of uTweets.data.data.slice(0, 6)) {
          const pm = t.public_metrics || {};
          liveMetricsLines.push(
            `[X Account @${meRes.data.data.username}] "${String(t.text || "").slice(0, 100)}" | likes=${pm.like_count || 0}, replies=${pm.reply_count || 0}, reposts=${pm.retweet_count || 0}, impressions=${pm.impression_count || 0}`
          );
        }
      }
    }
  }

  // 2. Fetch live YouTube channel & recent video statistics if connected
  if (ytConn) {
    const chRes = await safeFetchJson(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${ytConn.accessToken}` } }
    );
    const ch = chRes.ok ? chRes.data?.items?.[0] : null;
    if (ch) {
      liveMetricsLines.push(
        `[YouTube Channel "${ch.snippet?.title}"] subscribers=${ch.statistics?.subscriberCount || 0}, totalViews=${ch.statistics?.viewCount || 0}, videos=${ch.statistics?.videoCount || 0}`
      );
      syncedCount += 1;
    }
  }

  // 3. Study performance & platform algorithms using Mistral Large
  const studyLlm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: `You are ${cmo?.name || "Maya"}, Chief Marketing Officer & Growth Algorithm Analyst. Study live performance data + platform distribution algorithms and output concrete optimization rules for next week's content. Never fabricate metrics.`,
      },
      {
        role: "user",
        content: `Company: ${company.name} — ${company.productDescription || ""}
Published Content Tracked (${publishedItems.length}):
${(publishedItems || []).slice(0, 10).map((i: any) => `- [${i.platform}] "${i.title}" pillar="${i.pillar}" hook="${i.hook}"`).join("\n") || "(No posts published through Lloura yet)"}

LIVE PLATFORM ANALYTICS FETCHED:
${liveMetricsLines.join("\n") || "(No live analytics returned yet — connect X / YouTube / LinkedIn and publish scheduled posts to build live engagement data. Provide crisp, platform-specific algorithm optimization playbook tailored to this product.)"}

Return STRICT JSON:
{
  "summary": "2-sentence executive summary of current performance & top algorithmic lever",
  "algorithmPlaybookMarkdown": "Clean Markdown study covering: 1) Observed Performance Patterns, 2) Platform Algorithm Rules (X, LinkedIn, Instagram/TikTok, YouTube), 3) Exact Adjustments for Next Week's Hooks, Formats & Posting Windows.",
  "nextWeekRules": ["Concrete rule 1 to feed into next week's content generator", "Rule 2", "Rule 3", "Rule 4"]
}`,
      },
    ],
    temperature: 0.25,
    maxTokens: 1600,
    jsonMode: true,
    timeoutMs: 26000,
  });

  const parsed = studyLlm.success ? extractJsonObject(studyLlm.content) : null;
  const rules: string[] = Array.isArray(parsed?.nextWeekRules)
    ? parsed.nextWeekRules.map(String)
    : [
        "Open every post with a concrete pain point or contrarian claim in line 1 to maximize scroll-stop and dwell time.",
        "Keep external links out of LinkedIn and X main post bodies (put links in the reply/comment) to avoid reach throttling.",
        "End posts with a specific single question to trigger early 30-minute reply velocity.",
      ];
  const markdown = parsed?.algorithmPlaybookMarkdown || `### Algorithm & Performance Study\n\n${rules.map((r) => `- ${r}`).join("\n")}`;
  const summary = parsed?.summary || `Synced ${syncedCount} live analytics source(s) and updated ${rules.length} algorithm optimization rules for next week's content.`;

  // Save learnings into CompanyFact so future Weekly Content Strategies automatically apply them!
  await prisma.companyFact
    .upsert({
      where: { companyId_key: { companyId, key: "cmo_algorithm_learnings" } },
      create: {
        companyId,
        key: "cmo_algorithm_learnings",
        content: rules.join(" | "),
        kind: "VERIFIED",
        confidence: 0.9,
        knowledgeDomain: "growth",
        sourceVersion: `algo:${Date.now()}`,
        lastVerifiedAt: new Date(),
      },
      update: { content: rules.join(" | "), lastVerifiedAt: new Date() },
    })
    .catch(() => null);

  const execution = await prisma.studioExecution.create({
    data: {
      companyId,
      employeeId: cmo?.id || undefined,
      employeeName: cmo?.name || "CMO",
      employeeRole: cmo?.role || "Chief Marketing Officer (CMO)",
      studioDomain: "growth",
      trigger: "PLAYBOOK",
      title: "Social Analytics & Algorithm Intelligence Study",
      whyNow: "Studying live engagement metrics and platform algorithms continuously improves next week's hooks, formats, and reach.",
      actionType: "cmo.algorithm_study",
      status: "COMPLETED",
      riskLevel: "AUTO_SAFE",
      summary,
      artifact: { kind: "algorithm_study", syncedCount, rules, liveMetricsLines, markdown },
      steps: [
        { timestamp: new Date().toISOString(), step: "FETCH_METRICS", status: "OK", detail: `Synced ${syncedCount} live metric source(s) across connected social channels.` },
        { timestamp: new Date().toISOString(), step: "STUDY_ALGORITHM", status: "OK", detail: `Saved ${rules.length} optimization rules into company memory for next week's strategy.` },
      ],
      completedAt: new Date(),
    },
  });

  return { syncedCount, summary, rules, markdown, execution };
}

// ─── 5. Seed / Generate Company SOPs & Post-Onboarding Autonomous Kickoff ────

export async function generateCompanySOP(
  companyId: string,
  input: { employeeId?: string; title?: string; category?: string; triggerSchedule?: string }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");
  const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
  const emp =
    (input.employeeId && (employees || []).find((e: any) => String(e.id) === String(input.employeeId))) ||
    (employees || [])[0] ||
    null;

  const title = input.title || `${emp?.role || "Operations"} Standard Operating Procedure`;
  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      { role: "system", content: "Write a sharp, executable operational SOP for an autonomous AI team. Output STRICT JSON." },
      {
        role: "user",
        content: `Company: ${company.name} — ${company.productDescription || ""}
Owner Clone: ${emp?.name || "Lloura"} (${emp?.role || "Operations"})
SOP Title: ${title}
Return STRICT JSON: {"summary":"1-2 sentences","triggerSchedule":"e.g. Daily 9:00 AM UTC / Weekly Monday","steps":["Step 1","Step 2","Step 3","Step 4","Step 5"],"contentMarkdown":"Concise markdown runbook"}`,
      },
    ],
    temperature: 0.2,
    maxTokens: 1000,
    jsonMode: true,
    timeoutMs: 20000,
  });

  const parsed = llm.success ? extractJsonObject(llm.content) : null;
  const sop = await prisma.companySOP.create({
    data: {
      companyId,
      employeeId: emp?.id || undefined,
      employeeName: emp?.name || "Lloura",
      employeeRole: emp?.role || "Operations",
      category: input.category || emp?.department || "Operations",
      title,
      summary: String(parsed?.summary || `Repeatable execution runbook owned by ${emp?.name || "Lloura"}.`),
      triggerSchedule: String(input.triggerSchedule || parsed?.triggerSchedule || "Weekly"),
      steps: Array.isArray(parsed?.steps) && parsed.steps.length > 0 ? parsed.steps.map(String) : ["Inspect live signals", "Execute authorized actions", "Log verified deliverable"],
      contentMarkdown: String(parsed?.contentMarkdown || `### ${title}\n\nOwned by ${emp?.name || "Lloura"}.`),
      status: "ACTIVE",
    },
  });
  return sop;
}

/**
 * Automatically fires right after onboarding completes (or on demand):
 * Populates initial SOPs per clone, launches live Market Research + Weekly Content Strategy
 * for the CMO, and enables Autopilot so Lloura immediately knows what to do and starts executing!
 */
const _kickoffInFlight = new Set<string>();

export async function kickoffPostOnboardingAutonomy(companyId: string) {
  if (_kickoffInFlight.has(companyId)) return { started: false, reason: "already_running" };
  _kickoffInFlight.add(companyId);

  try {
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return { started: false, reason: "company_not_found" };

    // Enable AUTOPILOT automatically post-onboarding unless founder explicitly set OFF
    if (company.autonomyMode !== "OFF") {
      await prisma.company.update({
        where: { id: companyId },
        data: { autonomyMode: "AUTOPILOT", autonomyIntervalMinutes: company.autonomyIntervalMinutes || 30 },
      });
    }

    const [employees, existingSops, existingContent, existingResearch] = await Promise.all([
      prisma.aIEmployee.findMany({ where: { companyId } }),
      prisma.companySOP.findMany({ where: { companyId }, take: 5 }),
      prisma.contentItem.findMany({ where: { companyId }, take: 5 }),
      prisma.marketResearchItem.findMany({ where: { companyId }, take: 5 }),
    ]);

    const cmo = (employees || []).find((e: any) => /cmo|marketing|growth/i.test(`${e.role || ""} ${e.department || ""}`));
    const cto = (employees || []).find((e: any) => /cto|engineer|tech/i.test(`${e.role || ""} ${e.department || ""}`));
    const coo = (employees || []).find((e: any) => /coo|operat|ops/i.test(`${e.role || ""} ${e.department || ""}`));

    // 1. Seed core autonomous SOPs if none exist yet
    if ((existingSops || []).length === 0) {
      const defaultSops = [
        cmo && {
          employeeId: cmo.id,
          employeeName: cmo.name,
          employeeRole: cmo.role,
          category: "Growth & Content",
          title: "Weekly Market Research, Content Calendar & Algorithm Loop",
          summary: "Scrape live Reddit/HN buyer pain points, draft 7-day multi-platform posts/scripts, auto-publish to connected channels, and study analytics weekly.",
          triggerSchedule: "Weekly Monday · Auto-Publish Daily",
          steps: [
            "Run live Reddit, Hacker News & X market/competitor research",
            "Generate 7-day content strategy & platform-native scripts (X, LinkedIn, IG, YouTube)",
            "Schedule posts on connected social accounts and auto-publish at optimal windows",
            "Fetch live engagement metrics and update algorithm rules for next week",
          ],
        },
        cto && {
          employeeId: cto.id,
          employeeName: cto.name,
          employeeRole: cto.role,
          category: "Engineering",
          title: "Continuous Deployment & Repository Health Triage",
          summary: "Monitor Vercel builds, GitHub PRs, and CI runs; diagnose failures and file prioritized GitHub issues.",
          triggerSchedule: "Every 30m in Autopilot",
          steps: [
            "Inspect live Vercel production & preview deployments and error build logs",
            "Audit GitHub open pull requests, issues, and failing Actions workflows",
            "Diagnose root causes and file actionable GitHub issues with evidence",
          ],
        },
        coo && {
          employeeId: coo.id,
          employeeName: coo.name,
          employeeRole: coo.role,
          category: "Operations",
          title: "Daily Operations Pulse & Executive Briefing",
          summary: "Track cross-clone execution velocity, unblock stalled Linear/task items, and compile daily founder brief.",
          triggerSchedule: "Daily 8:00 AM UTC",
          steps: [
            "Review War Room Kanban board (Backlog / In Progress / Done)",
            "Sync Linear issues, Slack channels, and pending founder approvals",
            "Deliver concise executive briefing with next 48h action priorities",
          ],
        },
      ].filter(Boolean) as any[];

      for (const s of defaultSops) {
        await prisma.companySOP
          .create({
            data: {
              companyId,
              ...s,
              contentMarkdown: `### ${s.title}\n\n${s.summary}\n\n` + s.steps.map((st: string, idx: number) => `${idx + 1}. ${st}`).join("\n"),
              status: "ACTIVE",
            },
          })
          .catch(() => null);
      }
    }

    // 2. Run CMO Market Research -> Weekly Content Strategy automatically if not populated yet
    let researchCount = existingResearch.length;
    let contentCount = existingContent.length;
    if (cmo) {
      if (researchCount === 0) {
        const res = await runMarketResearch(companyId, { employeeId: cmo.id }).catch(() => null);
        researchCount = res?.items?.length || 0;
      }
      if (contentCount === 0) {
        const strat = await generateWeeklyContentStrategy(companyId, { employeeId: cmo.id }).catch(() => null);
        contentCount = strat?.items?.length || 0;
      }
    }

    await prisma.activityLog
      .create({
        data: {
          companyId,
          actorName: "Lloura OS",
          action: "POST_ONBOARDING_AUTONOMY_KICKOFF",
          resource: company.name,
          status: "COMPLETED",
          details: `Autopilot activated: seeded SOPs, scraped ${researchCount} live market signals, and scheduled ${contentCount} weekly content items.`,
        },
      })
      .catch(() => null);

    return { started: true, researchCount, contentCount };
  } finally {
    _kickoffInFlight.delete(companyId);
  }
}
