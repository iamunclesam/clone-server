/**
 * Lloura Division 1 — Marketing Studio Service
 *
 * Generates brand-grounded marketing assets:
 *   - Social posts, SEO blogs, multi-platform ad copy, and content repurposing bundles
 *   - Brand-styled downloadable marketing graphics (SVG/PNG)
 *   - UGC-style video scripts & AI video advertisement storyboards
 *   - Human-in-the-loop approval gating before campaign publishing
 */
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";

function extractJson(raw: string): any | null {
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
  let inStr = false;
  let esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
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

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function buildBrandGraphicSvg(opts: {
  companyName: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  cta: string;
  palette: { bg: string; accent: string; text: string; muted: string };
  format?: "landscape" | "square";
}): string {
  const isSquare = opts.format === "square";
  const W = isSquare ? 1080 : 1200;
  const H = isSquare ? 1080 : 630;
  const headLines = wrapLines(opts.headline, isSquare ? 22 : 28, 3);
  const subLines = wrapLines(opts.subheadline, isSquare ? 44 : 58, 2);

  const headSvg = headLines
    .map(
      (line, i) =>
        `<text x="84" y="${(isSquare ? 310 : 210) + i * (isSquare ? 78 : 68)}" fill="${escapeXml(opts.palette.text)}" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="${isSquare ? 64 : 56}" font-weight="700" letter-spacing="-1.5">${escapeXml(line)}</text>`
    )
    .join("");

  const subStartY = (isSquare ? 310 : 210) + headLines.length * (isSquare ? 78 : 68) + 28;
  const subSvg = subLines
    .map(
      (line, i) =>
        `<text x="84" y="${subStartY + i * 36}" fill="${escapeXml(opts.palette.muted)}" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="24" font-weight="400">${escapeXml(line)}</text>`
    )
    .join("");

  const ctaY = H - 126;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="g1" cx="85%" cy="18%" r="65%">
      <stop offset="0%" stop-color="${escapeXml(opts.palette.accent)}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="${escapeXml(opts.palette.bg)}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escapeXml(opts.palette.bg)}"/>
      <stop offset="100%" stop-color="#090A0F"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g2)"/>
  <rect width="${W}" height="${H}" fill="url(#g1)"/>
  <rect x="44" y="44" width="${W - 88}" height="${H - 88}" rx="28" fill="none" stroke="${escapeXml(opts.palette.text)}" stroke-opacity="0.12" stroke-width="1.5"/>
  <rect x="84" y="88" width="10" height="10" rx="5" fill="${escapeXml(opts.palette.accent)}"/>
  <text x="106" y="98" fill="${escapeXml(opts.palette.accent)}" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="700" letter-spacing="2">${escapeXml(opts.eyebrow.toUpperCase().slice(0, 42))}</text>
  ${headSvg}
  ${subSvg}
  <rect x="84" y="${ctaY}" width="290" height="58" rx="29" fill="${escapeXml(opts.palette.accent)}"/>
  <text x="229" y="${ctaY + 36}" text-anchor="middle" fill="#FFFFFF" font-family="Inter,system-ui,sans-serif" font-size="19" font-weight="700">${escapeXml(opts.cta.slice(0, 26))}</text>
  <text x="${W - 84}" y="${ctaY + 36}" text-anchor="end" fill="${escapeXml(opts.palette.muted)}" font-family="Inter,system-ui,sans-serif" font-size="18" font-weight="600">${escapeXml(opts.companyName)}</text>
</svg>`;
}

export async function generateMarketingAsset(
  companyId: string,
  input: {
    assetType: "SOCIAL_POST" | "BLOG" | "AD_COPY" | "IMAGE_GRAPHIC" | "UGC_VIDEO" | "VIDEO_AD" | "REPURPOSED_BUNDLE";
    topic: string;
    channel?: string;
    targetAudience?: string;
    sourceContent?: string;
    format?: "landscape" | "square";
    campaignId?: string;
  }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const brandContext = [
    `Business: ${company.name}`,
    `Website: ${company.websiteUrl || "N/A"}`,
    `Product/Service: ${company.productDescription || "N/A"}`,
    `Brand Voice: ${company.brandVoice || "Clear, helpful, confident, consultative"}`,
    `Target Market: ${input.targetAudience || company.targetMarket || "SMBs & founders"}`,
    company.pricingNotes ? `Offer/Pricing: ${company.pricingNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const type = input.assetType;
  const channel = input.channel || (type === "BLOG" ? "blog" : type === "AD_COPY" ? "meta_google" : "multi");

  // ── 1. AI IMAGE & GRAPHIC STUDIO ───────────────────────────────────────────
  if (type === "IMAGE_GRAPHIC") {
    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        { role: "system", content: "You are a senior brand art director. Output STRICT JSON for a high-converting marketing ad/social graphic." },
        {
          role: "user",
          content: `${brandContext}\nGraphic Brief: ${input.topic}\nChannel: ${channel}\nReturn STRICT JSON:\n{"title":"Asset title","eyebrow":"Short 2-4 word kicker","headline":"Punchy 4-8 word headline","subheadline":"Crisp 1-sentence value statement","cta":"2-4 word button CTA","palette":{"bg":"#0D1117","accent":"#2373F4","text":"#FFFFFF","muted":"#A1A1AA"},"imagePrompt":"Detailed photographic/3D art prompt if rendered via external image model"}`,
        },
      ],
      temperature: 0.35,
      maxTokens: 700,
      jsonMode: true,
      timeoutMs: 20000,
    });

    const parsed = llm.success ? extractJson(llm.content) : null;
    const spec = {
      title: parsed?.title || `${company.name} — ${input.topic.slice(0, 60)}`,
      eyebrow: parsed?.eyebrow || company.name,
      headline: parsed?.headline || input.topic.slice(0, 60),
      subheadline: parsed?.subheadline || company.productDescription?.slice(0, 110) || "Attract more customers and convert more deals.",
      cta: parsed?.cta || "Get Started Today",
      palette: {
        bg: parsed?.palette?.bg || "#0D1117",
        accent: parsed?.palette?.accent || "#2373F4",
        text: parsed?.palette?.text || "#FFFFFF",
        muted: parsed?.palette?.muted || "#A1A1AA",
      },
      imagePrompt: parsed?.imagePrompt || input.topic,
      format: input.format || "landscape",
    };

    const svg = buildBrandGraphicSvg({
      companyName: company.name,
      eyebrow: spec.eyebrow,
      headline: spec.headline,
      subheadline: spec.subheadline,
      cta: spec.cta,
      palette: spec.palette,
      format: spec.format as "landscape" | "square",
    });
    const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;

    const asset = await prisma.marketingAsset.create({
      data: {
        companyId,
        campaignId: input.campaignId || undefined,
        assetType: "IMAGE_GRAPHIC",
        channel,
        title: spec.title,
        prompt: input.topic,
        content: `${spec.headline}\n${spec.subheadline}\nCTA: ${spec.cta}`,
        structuredData: spec,
        imageUrl: dataUrl,
        status: "DRAFT",
      },
    });
    return asset;
  }

  // ── 2. UGC-STYLE VIDEO & AI VIDEO ADVERTISEMENTS ───────────────────────────
  if (type === "UGC_VIDEO" || type === "VIDEO_AD") {
    const isUgc = type === "UGC_VIDEO";
    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        {
          role: "system",
          content: `You are a performance video creative director specializing in high-ROAS ${isUgc ? "UGC creator videos" : "AI video advertisements"} for SMBs. Output STRICT JSON.`,
        },
        {
          role: "user",
          content: `${brandContext}
Video Brief: ${input.topic}
Target Platform: ${channel}
Return STRICT JSON:
{
  "title": "Short creative title",
  "durationSeconds": 30,
  "aspectRatio": "9:16",
  "creatorStyle": "e.g. Authentic founder talking-head / energetic customer demo",
  "hook": "Exact 0-3 second scroll-stopping opening line",
  "musicMood": "e.g. Clean modern upbeat minimal beat",
  "cta": "Clear closing CTA",
  "scenes": [
    {
      "sceneNumber": 1,
      "timecode": "0:00 - 0:03",
      "visualPrompt": "Exact visual / camera / B-roll direction",
      "voiceover": "Spoken dialogue line",
      "onScreenCaption": "Short bold caption overlay (3-7 words)"
    }
  ]
}`,
        },
      ],
      temperature: 0.35,
      maxTokens: 1600,
      jsonMode: true,
      timeoutMs: 26000,
    });

    const parsed = llm.success ? extractJson(llm.content) : null;
    const scenes =
      Array.isArray(parsed?.scenes) && parsed.scenes.length > 0
        ? parsed.scenes
        : [
            {
              sceneNumber: 1,
              timecode: "0:00 - 0:04",
              visualPrompt: "Close-up founder looking at camera with quick product cut-in",
              voiceover: `Still doing ${input.topic} manually every week? Here is how ${company.name} fixes it in 2 minutes.`,
              onScreenCaption: "Stop doing this manually",
            },
            {
              sceneNumber: 2,
              timecode: "0:04 - 0:15",
              visualPrompt: "Screen recording showing live dashboard workflow and fast results",
              voiceover: company.productDescription || `${company.name} automates your workflow end to end with full approval control.`,
              onScreenCaption: `Inside ${company.name}`,
            },
            {
              sceneNumber: 3,
              timecode: "0:15 - 0:25",
              visualPrompt: "Results metrics overlay + clean brand end card",
              voiceover: `Try ${company.name} today and turn leads into customers with half the effort.`,
              onScreenCaption: `Start with ${company.name}`,
            },
          ];

    const fullScript = scenes
      .map((s: any) => `[${s.timecode}] ${s.onScreenCaption}\nVisual: ${s.visualPrompt}\nVO: "${s.voiceover}"`)
      .join("\n\n");

    const asset = await prisma.marketingAsset.create({
      data: {
        companyId,
        campaignId: input.campaignId || undefined,
        assetType: type,
        channel,
        title: parsed?.title || `${isUgc ? "UGC Script" : "Video Ad"}: ${input.topic.slice(0, 60)}`,
        prompt: input.topic,
        content: fullScript,
        structuredData: {
          durationSeconds: parsed?.durationSeconds || 30,
          aspectRatio: parsed?.aspectRatio || "9:16",
          creatorStyle: parsed?.creatorStyle || (isUgc ? "Authentic UGC Creator" : "High-Contrast Product Ad"),
          hook: parsed?.hook || scenes[0]?.voiceover || "",
          musicMood: parsed?.musicMood || "Modern clean upbeat",
          cta: parsed?.cta || `Visit ${company.websiteUrl || company.name}`,
          scenes,
        },
        status: "DRAFT",
      },
    });
    return asset;
  }

  // ── 3. CONTENT REPURPOSING BUNDLE (1 Input -> 5 Channels) ──────────────────
  if (type === "REPURPOSED_BUNDLE") {
    const source = input.sourceContent || input.topic;
    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        { role: "system", content: "Repurpose one source piece into 5 distinct, platform-native marketing assets matching the brand voice. Output STRICT JSON." },
        {
          role: "user",
          content: `${brandContext}
SOURCE MATERIAL TO REPURPOSE:
${source.slice(0, 4000)}

Return STRICT JSON:
{
  "title": "Repurposed Campaign Pack title",
  "xThread": ["Tweet 1 (<260 chars)", "Tweet 2", "Tweet 3"],
  "linkedinPost": "Crisp founder-grade LinkedIn post with whitespace",
  "instagramCaption": "Punchy IG carousel/reel caption + 3 slide headlines",
  "shortVideoHook": "30-second vertical video script",
  "emailNewsletter": {"subject": "Email subject", "body": "Concise newsletter email"}
}`,
        },
      ],
      temperature: 0.35,
      maxTokens: 2000,
      jsonMode: true,
      timeoutMs: 26000,
    });
    const parsed = llm.success ? extractJson(llm.content) : null;
    const structured = {
      xThread: Array.isArray(parsed?.xThread) ? parsed.xThread : [source.slice(0, 240)],
      linkedinPost: parsed?.linkedinPost || source.slice(0, 800),
      instagramCaption: parsed?.instagramCaption || source.slice(0, 400),
      shortVideoHook: parsed?.shortVideoHook || source.slice(0, 400),
      emailNewsletter: parsed?.emailNewsletter || { subject: `From ${company.name}`, body: source.slice(0, 600) },
    };
    return prisma.marketingAsset.create({
      data: {
        companyId,
        campaignId: input.campaignId || undefined,
        assetType: "REPURPOSED_BUNDLE",
        channel: "multi",
        title: parsed?.title || `Repurposed 5-Channel Pack: ${input.topic.slice(0, 50)}`,
        prompt: input.topic,
        content: `X Thread:\n${structured.xThread.join("\n---\n")}\n\nLinkedIn:\n${structured.linkedinPost}`,
        structuredData: structured,
        status: "DRAFT",
      },
    });
  }

  // ── 4. AD COPY PACK (Meta + Google Search + LinkedIn) ──────────────────────
  if (type === "AD_COPY") {
    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        { role: "system", content: "You are a direct-response performance marketer. Generate high-converting paid ad copy for Meta, Google Search, and LinkedIn Ads. Output STRICT JSON." },
        {
          role: "user",
          content: `${brandContext}
Campaign Offer / Topic: ${input.topic}
Return STRICT JSON:
{
  "title": "Ad Campaign Copy Pack title",
  "metaAds": [{"angle":"Pain Point","headline":"<=40 chars","primaryText":"2-3 punchy sentences","cta":"Learn More"}],
  "googleSearchAds": [{"headline1":"<=30 chars","headline2":"<=30 chars","headline3":"<=30 chars","description":"<=90 chars"}],
  "linkedinAds": [{"introText":"2-3 sharp B2B lines","headline":"<=70 chars","cta":"Book Demo"}],
  "targetingSuggestions": ["Audience 1", "Audience 2", "Audience 3"]
}`,
        },
      ],
      temperature: 0.35,
      maxTokens: 1600,
      jsonMode: true,
      timeoutMs: 24000,
    });
    const parsed = llm.success ? extractJson(llm.content) : null;
    const structured = {
      metaAds: Array.isArray(parsed?.metaAds) ? parsed.metaAds : [{ angle: "Value", headline: `${company.name} for SMBs`, primaryText: input.topic, cta: "Learn More" }],
      googleSearchAds: Array.isArray(parsed?.googleSearchAds) ? parsed.googleSearchAds : [{ headline1: company.name, headline2: "Grow Faster", headline3: "Try Today", description: (company.productDescription || input.topic).slice(0, 90) }],
      linkedinAds: Array.isArray(parsed?.linkedinAds) ? parsed.linkedinAds : [{ introText: input.topic, headline: `${company.name} — Built for Growth`, cta: "Get Started" }],
      targetingSuggestions: Array.isArray(parsed?.targetingSuggestions) ? parsed.targetingSuggestions : ["SMB Owners", "Founders", "Marketing Managers"],
    };
    return prisma.marketingAsset.create({
      data: {
        companyId,
        campaignId: input.campaignId || undefined,
        assetType: "AD_COPY",
        channel,
        title: parsed?.title || `Paid Ad Copy Pack: ${input.topic.slice(0, 55)}`,
        prompt: input.topic,
        content: `Meta Ad: ${structured.metaAds[0]?.headline} — ${structured.metaAds[0]?.primaryText}`,
        structuredData: structured,
        status: "DRAFT",
      },
    });
  }

  // ── 5. SEO BLOG POST OR SOCIAL POST ────────────────────────────────────────
  const isBlog = type === "BLOG";
  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: isBlog
          ? "Write a crisp, high-ranking, genuinely useful SEO blog article in Markdown tailored to the brand voice. Include Meta Title, Meta Description, H2 sections, and a clear CTA."
          : `Write a sharp, platform-native social media post for ${channel.toUpperCase()} matching the brand voice. Zero fluff.`,
      },
      { role: "user", content: `${brandContext}\nTopic: ${input.topic}` },
    ],
    temperature: 0.35,
    maxTokens: isBlog ? 2200 : 700,
    timeoutMs: 26000,
  });

  const bodyText = llm.success && llm.content ? llm.content : `${company.name}: ${input.topic}`;
  return prisma.marketingAsset.create({
    data: {
      companyId,
      campaignId: input.campaignId || undefined,
      assetType: type,
      channel,
      title: `${isBlog ? "Blog" : channel.toUpperCase()}: ${input.topic.slice(0, 70)}`,
      prompt: input.topic,
      content: bodyText,
      structuredData: { channel },
      status: "DRAFT",
    },
  });
}

export async function requestAssetPublishApproval(companyId: string, assetId: string) {
  const asset = await prisma.marketingAsset.findUnique({ where: { id: assetId } });
  if (!asset || String(asset.companyId) !== String(companyId)) throw new Error("Marketing asset not found");

  const approval = await prisma.approvalRequest.create({
    data: {
      companyId,
      actionName: `Publish Marketing Asset: ${asset.title}`,
      toolName: "lloura.publish_marketing_asset",
      proposedParams: JSON.stringify({
        assetId: asset.id,
        assetType: asset.assetType,
        channel: asset.channel,
        title: asset.title,
        preview: String(asset.content || "").slice(0, 400),
      }),
      riskLevel: "MEDIUM",
      riskReason: "Human-in-the-loop gate: publishing external marketing content requires business owner approval.",
      status: "PENDING",
    },
  });

  const updated = await prisma.marketingAsset.update({
    where: { id: asset.id },
    data: { status: "WAITING_APPROVAL", approvalRequestId: approval.id },
  });

  return { asset: updated, approval };
}
