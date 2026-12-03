/**
 * Lloura Social Media & Web Lead Discovery Engine
 *
 * Compliant multi-platform prospect discovery across:
 *   - Open Web (public business sites + search indexes)
 *   - LinkedIn (public indexed profiles & company pages)
 *   - Instagram (public indexed business & creator profiles)
 *   - Facebook (public indexed business pages)
 *   - X / Twitter (public indexed profiles & posts)
 *   - TikTok (public indexed creator & business accounts)
 *   - YouTube (official YouTube Data API v3 when YOUTUBE_API_KEY is set + public indexed channels)
 *
 * Principles:
 *   - NEVER fabricate emails, phone numbers, or contact details.
 *   - Clearly distinguish VERIFIED (public + DNS MX confirmed), PUBLICLY_LISTED (verbatim public source),
 *     and UNAVAILABLE (not publicly listed).
 *   - Deduplicate across platforms and preserve original clickable source links.
 */

import dns from "dns/promises";
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { analyzeWebsiteAndICP, generatePersonalizedOutreach } from "../marketing/marketing.service";
import { queueColdOutreachApproval } from "./acquisition.service";
import {
  crawlAndAuditWebsite,
  enrichWithExpleeApi,
  recordProviderUsage,
  runApifySocialSearch,
  searchOverpassLocalBusinesses,
} from "./provider-adapters.service";
import {
  extractDomainName,
  normalizeWebsiteUrl,
  searchLiveWeb,
  searchRealLocalBusinessesOSM,
  searchRealOrgsGitHub,
  searchRealTechCompaniesHN,
  WebSearchHit,
} from "./web-intel.service";

export type DiscoveryPlatform = "web" | "linkedin" | "instagram" | "facebook" | "x" | "tiktok" | "youtube";

export const ALL_DISCOVERY_PLATFORMS: DiscoveryPlatform[] = [
  "web",
  "linkedin",
  "instagram",
  "facebook",
  "x",
  "tiktok",
  "youtube",
];

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const DIRECTORY_DOMAINS = new Set([
  "google.com",
  "bing.com",
  "duckduckgo.com",
  "wikipedia.org",
  "yelp.com",
  "yellowpages.com",
  "tripadvisor.com",
  "trustpilot.com",
  "g2.com",
  "capterra.com",
  "clutch.co",
  "glassdoor.com",
  "indeed.com",
  "crunchbase.com",
  "zoominfo.com",
  "apollo.io",
  "rocketreach.co",
  "dnb.com",
  "bloomberg.com",
  "forbes.com",
  "reddit.com",
  "quora.com",
  "medium.com",
  "pinterest.com",
  "amazon.com",
  "ebay.com",
  "apple.com",
  "play.google.com",
]);

const JUNK_EMAIL_DOMAINS = new Set([
  "example.com",
  "domain.com",
  "email.com",
  "sentry.io",
  "wixpress.com",
  "squarespace.com",
  "w3.org",
  "schema.org",
  "googleapis.com",
]);

interface CandidateEntity {
  dedupeKey: string;
  contactName: string;
  companyName: string;
  contactRole: string;
  location: string;
  websiteUrl: string;
  domain: string;
  description: string;
  email: string;
  emailStatus: "VERIFIED" | "PUBLICLY_LISTED" | "UNAVAILABLE";
  mxProvider: string;
  phone: string;
  phoneStatus: "PUBLICLY_LISTED" | "UNAVAILABLE";
  socialProfiles: Partial<Record<Exclude<DiscoveryPlatform, "web">, string>>;
  discoveredPlatforms: DiscoveryPlatform[];
  relevantActivity: Array<{ platform: string; summary: string; url: string; discoveredAt: string }>;
  sourceLinks: Array<{ platform: string; label: string; url: string }>;
  buyingSignals: string[];
  websiteProblems: string[];
  websiteAuditSummary: string;
  aiLeadSummary: string;
  fitScore: number;
  fitReason: string;
}

function extractJsonSafe(raw: string): any | null {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {}
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s >= 0 && e > s) {
    try {
      return JSON.parse(cleaned.slice(s, e + 1));
    } catch {}
  }
  return null;
}

function cleanStr(val: any, maxLen = 300): string {
  if (typeof val === "string") return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
  if (typeof val === "number") return String(val);
  return "";
}

function normalizeNameKey(name: string): string {
  return String(name || "")
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|co|corp|company|group|agency|studio|official)\b/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 40);
}

function extractPublicEmailsFromText(text: string): string[] {
  const found = new Set<string>();
  const cleaned = String(text || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  for (const m of cleaned.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})\b/g)) {
    const email = m[1].toLowerCase().trim();
    const dom = email.split("@")[1] || "";
    if (
      !JUNK_EMAIL_DOMAINS.has(dom) &&
      !email.startsWith("noreply") &&
      !email.startsWith("no-reply") &&
      !email.startsWith("donotreply") &&
      !/\.(png|jpg|jpeg|svg|webp|gif|css|js|woff|ttf)$/i.test(email) &&
      email.length <= 75
    ) {
      found.add(email);
    }
  }
  return [...found].slice(0, 5);
}

/** Extract ONLY verbatim, realistically formatted public phone numbers (never fabricated). */
function extractPublicPhonesFromText(text: string): string[] {
  const found = new Set<string>();
  const cleaned = String(text || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");

  // Prefer explicit tel: links first
  for (const m of cleaned.matchAll(/href=["']tel:([^"']+)["']/gi)) {
    const num = m[1].replace(/[^\d+()\-\s.]/g, "").trim();
    const digits = num.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15) found.add(num);
  }

  // Strictly formatted phone patterns (requires separators or country code to avoid zip codes/timestamps)
  const visible = cleaned.replace(/<[^>]+>/g, " ");
  for (const m of visible.matchAll(/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{3})[\s.-]\d{3,4}[\s.-]\d{4}\b/g)) {
    const num = m[0].trim();
    const digits = num.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15 && !/^0+$/.test(digits) && !/^(19|20)\d{2}/.test(digits)) {
      found.add(num);
    }
    if (found.size >= 3) break;
  }
  return [...found].slice(0, 3);
}

function extractSocialLinksFromHtml(html: string): Partial<Record<Exclude<DiscoveryPlatform, "web">, string>> {
  const out: Partial<Record<Exclude<DiscoveryPlatform, "web">, string>> = {};
  const li = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9._-]+/i);
  if (li) out.linkedin = li[0];

  const ig = html.match(/https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,30})(?:[/"'?\s]|$)/i);
  if (ig && !["p", "reel", "explore", "stories", "accounts"].includes(ig[1].toLowerCase())) {
    out.instagram = `https://instagram.com/${ig[1]}`;
  }

  const fb = html.match(/https?:\/\/(?:www\.)?facebook\.com\/([a-zA-Z0-9._-]{2,50})(?:[/"'?\s]|$)/i);
  if (fb && !["sharer", "share", "tr", "plugins", "pages", "groups", "watch"].includes(fb[1].toLowerCase())) {
    out.facebook = `https://facebook.com/${fb[1]}`;
  }

  const x = html.match(/https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{2,20})(?:[/"'?\s]|$)/i);
  if (x && !["intent", "share", "home", "search", "i", "hashtag", "status"].includes(x[1].toLowerCase())) {
    out.x = `https://x.com/${x[1]}`;
  }

  const tt = html.match(/https?:\/\/(?:www\.)?tiktok\.com\/@([a-zA-Z0-9._]{2,30})/i);
  if (tt) out.tiktok = `https://tiktok.com/@${tt[1]}`;

  const yt = html.match(/https?:\/\/(?:www\.)?youtube\.com\/(?:@[a-zA-Z0-9._-]+|channel\/[a-zA-Z0-9_-]+|c\/[a-zA-Z0-9_-]+)/i);
  if (yt) out.youtube = yt[0];

  return out;
}

async function verifyMxRecords(domain: string): Promise<{ hasMx: boolean; mxProvider: string }> {
  if (!domain || !domain.includes(".")) return { hasMx: false, mxProvider: "" };
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("MX timeout")), 3000)),
    ]);
    if (!Array.isArray(records) || records.length === 0) return { hasMx: false, mxProvider: "" };
    const ex = records.map((r) => String(r.exchange || "").toLowerCase()).join(" ");
    let provider = "Mail Server Verified";
    if (ex.includes("google.com") || ex.includes("googlemail.com")) provider = "Google Workspace";
    else if (ex.includes("outlook.com") || ex.includes("protection.outlook")) provider = "Microsoft 365";
    else if (ex.includes("zoho")) provider = "Zoho Mail";
    else if (ex.includes("proton")) provider = "Proton Mail";
    else if (ex.includes("fastmail")) provider = "Fastmail";
    else if (ex.includes("cloudflare") || ex.includes("improvmx")) provider = "Cloud Mail";
    return { hasMx: true, mxProvider: provider };
  } catch {
    return { hasMx: false, mxProvider: "" };
  }
}

async function safeFetchHtml(url: string, timeoutMs = 5500): Promise<{ ok: boolean; text: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, text: "", finalUrl: res.url || url };
    const text = (await res.text()).slice(0, 140_000);
    return { ok: true, text, finalUrl: res.url || url };
  } catch {
    return { ok: false, text: "", finalUrl: url };
  } finally {
    clearTimeout(timer);
  }
}

// ─── Optional Official YouTube Data API v3 Search ────────────────────────────

async function searchYouTubeApi(query: string, maxResults = 6): Promise<WebSearchHit[]> {
  const apiKey = (process.env.YOUTUBE_API_KEY || "").trim();
  if (!apiKey) return [];
  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=${maxResults}&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data: any = await res.json();
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    return items.map((it) => ({
      title: `${it.snippet?.channelTitle || it.snippet?.title || "YouTube Channel"} | YouTube`,
      url: `https://www.youtube.com/channel/${it.id?.channelId || it.snippet?.channelId}`,
      snippet: String(it.snippet?.description || "").slice(0, 260),
      source: "bing",
    }));
  } catch {
    return [];
  }
}

// ─── Step 1: Natural-Language Query Planner ──────────────────────────────────

async function planPlatformQueries(
  naturalQuery: string,
  platforms: DiscoveryPlatform[],
  locationHint?: string
): Promise<{
  coreKeywords: string;
  businessType: string;
  location: string;
  requestedCount: number;
  websiteProblemsToCheck: string[];
  queriesByPlatform: Partial<Record<DiscoveryPlatform, string>>;
}> {
  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "Convert a user's natural-language ideal customer description into structured search filters for web, local directories (Overpass/OSM), and social platforms. Return STRICT JSON only.",
      },
      {
        role: "user",
        content: `Ideal customer description: "${naturalQuery}"
Optional location filter: "${locationHint || ""}"

Return STRICT JSON:
{
  "businessType": "Short category like restaurant, dental clinic, coffee shop, SaaS startup, salon",
  "coreKeywords": "3-6 concise business keywords (no quotes or boolean operators)",
  "personRoles": "Founder OR CEO OR Owner OR Director",
  "location": "City, state, or country if mentioned, else empty string",
  "requestedCount": 20,
  "websiteProblemsToCheck": ["e.g. outdated website", "missing online ordering"]
}`,
      },
    ],
    temperature: 0.15,
    maxTokens: 350,
    jsonMode: true,
    timeoutMs: 12000,
  });

  const parsed = llm.success ? extractJsonSafe(llm.content) : null;
  const businessType = cleanStr(parsed?.businessType, 60) || naturalQuery.slice(0, 50);
  const coreKeywords = cleanStr(parsed?.coreKeywords, 100) || naturalQuery.slice(0, 90);
  const personRoles = cleanStr(parsed?.personRoles, 80) || "Founder OR Owner OR CEO OR Director";
  const location = cleanStr(locationHint || parsed?.location, 60);
  const numMatch = naturalQuery.match(/\b(\d{1,3})\b/);
  const requestedCount = Math.min(100, Math.max(10, Number(parsed?.requestedCount || numMatch?.[1] || 20)));
  const websiteProblemsToCheck = Array.isArray(parsed?.websiteProblemsToCheck)
    ? parsed.websiteProblemsToCheck.map((x: any) => cleanStr(x, 80)).filter(Boolean)
    : [];
  const locClause = location ? ` "${location}"` : "";

  const queriesByPlatform: Partial<Record<DiscoveryPlatform, string>> = {};
  if (platforms.includes("web")) {
    queriesByPlatform.web = `${coreKeywords}${locClause} contact OR about`;
  }
  if (platforms.includes("linkedin")) {
    queriesByPlatform.linkedin = `(site:linkedin.com/in OR site:linkedin.com/company) ${coreKeywords}${locClause} (${personRoles})`;
  }
  if (platforms.includes("instagram")) {
    queriesByPlatform.instagram = `site:instagram.com ${coreKeywords}${locClause}`;
  }
  if (platforms.includes("facebook")) {
    queriesByPlatform.facebook = `site:facebook.com ${coreKeywords}${locClause}`;
  }
  if (platforms.includes("x")) {
    queriesByPlatform.x = `(site:x.com OR site:twitter.com) ${coreKeywords}${locClause}`;
  }
  if (platforms.includes("tiktok")) {
    queriesByPlatform.tiktok = `site:tiktok.com/@ ${coreKeywords}${locClause}`;
  }
  if (platforms.includes("youtube")) {
    queriesByPlatform.youtube = `(site:youtube.com/@ OR site:youtube.com/channel) ${coreKeywords}${locClause}`;
  }

  return { coreKeywords, businessType, location, requestedCount, websiteProblemsToCheck, queriesByPlatform };
}

// ─── Step 2: Parse Hits by Platform & Deduplicate Cross-Platform ─────────────

function parseHitToCandidate(platform: DiscoveryPlatform, hit: WebSearchHit, defaultLocation: string): CandidateEntity | null {
  const url = hit.url;
  const title = cleanStr(hit.title, 180);
  const snippet = cleanStr(hit.snippet, 360);
  if (!url || !title) return null;

  let contactName = "";
  let companyName = "";
  let contactRole = "";
  let websiteUrl = "";
  let domain = "";
  const socialProfiles: Partial<Record<Exclude<DiscoveryPlatform, "web">, string>> = {};

  if (platform === "web") {
    domain = extractDomainName(url);
    if (!domain || DIRECTORY_DOMAINS.has(domain) || /linkedin\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|tiktok\.com|youtube\.com/i.test(domain)) {
      return null;
    }
    websiteUrl = `https://${domain}`;
    companyName = title.split(/\s*[|\-–—:]\s*/)[0].trim().slice(0, 70) || domain;
  } else if (platform === "linkedin") {
    if (!/linkedin\.com\/(in|company)\//i.test(url)) return null;
    socialProfiles.linkedin = url.split("?")[0];
    const cleanTitle = title.replace(/\s*\|\s*LinkedIn.*$/i, "").trim();
    if (/linkedin\.com\/in\//i.test(url)) {
      const parts = cleanTitle.split(/\s+[-–—|]\s+/);
      contactName = (parts[0] || "").trim().slice(0, 60);
      contactRole = (parts[1] || "Decision Maker").trim().slice(0, 80);
      companyName = (parts[2] || parts[1] || contactName).trim().slice(0, 70);
    } else {
      companyName = cleanTitle.split(/\s+[-–—:]\s+/)[0].trim().slice(0, 70);
    }
  } else if (platform === "instagram") {
    const m = url.match(/instagram\.com\/([a-zA-Z0-9._]{2,30})(?:\/|\?|$)/i);
    if (!m || ["p", "reel", "explore", "tags", "stories", "accounts"].includes(m[1].toLowerCase())) return null;
    const handle = m[1];
    socialProfiles.instagram = `https://instagram.com/${handle}`;
    companyName = title.replace(/\s*\(@[^)]+\).*$/i, "").replace(/\s*•\s*Instagram.*$/i, "").trim().slice(0, 70) || `@${handle}`;
  } else if (platform === "facebook") {
    const m = url.match(/facebook\.com\/([a-zA-Z0-9._-]{2,60})(?:\/|\?|$)/i);
    if (!m || ["groups", "watch", "marketplace", "events", "share", "sharer", "hashtag", "posts"].includes(m[1].toLowerCase())) return null;
    socialProfiles.facebook = `https://facebook.com/${m[1]}`;
    companyName = title.replace(/\s*[|\-–—]\s*Facebook.*$/i, "").trim().slice(0, 70) || m[1];
  } else if (platform === "x") {
    const m = url.match(/(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{2,20})(?:\/|\?|$)/i);
    if (!m || ["search", "hashtag", "i", "home", "explore", "intent"].includes(m[1].toLowerCase())) return null;
    const handle = m[1];
    socialProfiles.x = `https://x.com/${handle}`;
    const cleaned = title.replace(/\s*\(@[^)]+\).*$/i, "").replace(/\s*\/\s*X.*$/i, "").replace(/\s*on X:.*$/i, "").trim();
    companyName = cleaned.slice(0, 70) || `@${handle}`;
  } else if (platform === "tiktok") {
    const m = url.match(/tiktok\.com\/@([a-zA-Z0-9._]{2,30})/i);
    if (!m) return null;
    const handle = m[1];
    socialProfiles.tiktok = `https://tiktok.com/@${handle}`;
    companyName = title.replace(/\s*\(@[^)]+\).*$/i, "").replace(/\s*[|\-–—]\s*TikTok.*$/i, "").trim().slice(0, 70) || `@${handle}`;
  } else if (platform === "youtube") {
    if (!/youtube\.com\/(@|channel\/|c\/)/i.test(url)) return null;
    socialProfiles.youtube = url.split("?")[0];
    companyName = title.replace(/\s*[-–—|]\s*YouTube.*$/i, "").trim().slice(0, 70);
  }

  if (!companyName && !contactName) return null;
  if (!companyName) companyName = contactName;

  // Check if snippet mentions a real business website
  if (!websiteUrl) {
    const webM = snippet.match(/\b((?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.(?:com|io|co|ai|net|org|co\.uk|ca|au|de|fr))\b/i);
    if (webM) {
      const candidateDom = extractDomainName(webM[1]);
      if (candidateDom && !DIRECTORY_DOMAINS.has(candidateDom) && !/linkedin|instagram|facebook|twitter|tiktok|youtube|x\.com/i.test(candidateDom)) {
        domain = candidateDom;
        websiteUrl = `https://${candidateDom}`;
      }
    }
  }

  // Extract ONLY verbatim publicly listed email/phone from the snippet (never fabricate)
  const emails = extractPublicEmailsFromText(snippet);
  const phones = extractPublicPhonesFromText(snippet);

  const dedupeKey =
    domain ||
    normalizeNameKey(companyName) ||
    Object.values(socialProfiles)[0]?.toLowerCase() ||
    url.toLowerCase();

  return {
    dedupeKey,
    contactName,
    companyName,
    contactRole,
    location: defaultLocation,
    websiteUrl,
    domain: domain || `${normalizeNameKey(companyName) || "social"}.${platform}`,
    description: snippet,
    email: emails[0] || "",
    emailStatus: emails[0] ? "PUBLICLY_LISTED" : "UNAVAILABLE",
    mxProvider: "",
    phone: phones[0] || "",
    phoneStatus: phones[0] ? "PUBLICLY_LISTED" : "UNAVAILABLE",
    socialProfiles,
    discoveredPlatforms: [platform],
    relevantActivity: [
      {
        platform,
        summary: snippet || title,
        url,
        discoveredAt: new Date().toISOString(),
      },
    ],
    sourceLinks: [{ platform, label: title.slice(0, 80), url }],
    buyingSignals: [],
    websiteProblems: [],
    websiteAuditSummary: "",
    aiLeadSummary: "",
    fitScore: 60,
    fitReason: "",
  };
}

function mergeCandidates(list: CandidateEntity[]): CandidateEntity[] {
  const byKey = new Map<string, CandidateEntity>();
  for (const item of list) {
    const existing = byKey.get(item.dedupeKey);
    if (!existing) {
      byKey.set(item.dedupeKey, item);
      continue;
    }
    if (!existing.contactName && item.contactName) existing.contactName = item.contactName;
    if (!existing.contactRole && item.contactRole) existing.contactRole = item.contactRole;
    if (!existing.websiteUrl && item.websiteUrl) {
      existing.websiteUrl = item.websiteUrl;
      existing.domain = item.domain;
    }
    if (!existing.email && item.email) {
      existing.email = item.email;
      existing.emailStatus = item.emailStatus;
    }
    if (!existing.phone && item.phone) {
      existing.phone = item.phone;
      existing.phoneStatus = item.phoneStatus;
    }
    existing.socialProfiles = { ...existing.socialProfiles, ...item.socialProfiles };
    for (const pl of item.discoveredPlatforms) {
      if (!existing.discoveredPlatforms.includes(pl)) existing.discoveredPlatforms.push(pl);
    }
    for (const act of item.relevantActivity) {
      if (!existing.relevantActivity.some((a) => a.url === act.url)) {
        existing.relevantActivity.push(act);
      }
    }
    for (const src of item.sourceLinks) {
      if (!existing.sourceLinks.some((s) => s.url === src.url)) {
        existing.sourceLinks.push(src);
      }
    }
    if (item.description.length > existing.description.length) existing.description = item.description;
  }
  return [...byKey.values()];
}

// ─── Step 3: Public Website Enrichment & DNS MX Email Verification ───────────

async function enrichAndVerifyCandidate(
  companyId: string,
  c: CandidateEntity,
  queryContext: string
): Promise<CandidateEntity> {
  // Crawl real website via Crawl4AI / built-in crawler & run real SMB website problem audit
  if (c.websiteUrl && /^https?:\/\//i.test(c.websiteUrl)) {
    const audit = await crawlAndAuditWebsite(companyId, c.websiteUrl, queryContext);
    c.websiteProblems = audit.problems;
    c.websiteAuditSummary = audit.auditSummary;

    if (audit.reachable && audit.html) {
      const socials = extractSocialLinksFromHtml(audit.html);
      c.socialProfiles = { ...socials, ...c.socialProfiles };

      let emails = extractPublicEmailsFromText(audit.html);
      let phones = extractPublicPhonesFromText(audit.html);

      if (emails.length === 0 || phones.length === 0) {
        const contactRes = await safeFetchHtml(`https://${c.domain}/contact`, 3800);
        if (contactRes.ok && contactRes.text) {
          if (emails.length === 0) emails = extractPublicEmailsFromText(contactRes.text);
          if (phones.length === 0) phones = extractPublicPhonesFromText(contactRes.text);
          c.socialProfiles = { ...extractSocialLinksFromHtml(contactRes.text), ...c.socialProfiles };
        }
      }

      if (!c.email && emails.length > 0) {
        c.email = emails.find((e) => e.endsWith(`@${c.domain}`)) || emails[0];
        c.emailStatus = "PUBLICLY_LISTED";
      }
      if (!c.phone && phones.length > 0) {
        c.phone = phones[0];
        c.phoneStatus = "PUBLICLY_LISTED";
      }
    }

    // Optional Explee B2B enrichment adapter if EXPLEE_API_KEY is configured
    if ((!c.email || !c.contactName) && c.domain && !c.domain.endsWith(".osm")) {
      const explee = await enrichWithExpleeApi(companyId, c.domain);
      if (explee) {
        if (!c.contactName && explee.contactName) c.contactName = explee.contactName;
        if (!c.contactRole && explee.contactRole) c.contactRole = explee.contactRole;
        if (!c.email && explee.email) {
          c.email = explee.email.toLowerCase();
          c.emailStatus = "PUBLICLY_LISTED";
        }
        if (!c.socialProfiles.linkedin && explee.linkedinUrl) c.socialProfiles.linkedin = explee.linkedinUrl;
      }
    }
  } else {
    c.websiteProblems = ["No official website publicly listed"];
    c.websiteAuditSummary = "No official website detected — potential opportunity for digital presence or online ordering.";
  }

  // Real DNS MX Verification on any publicly listed email (NEVER fabricates an email!)
  if (c.email && c.email.includes("@")) {
    const emailDom = c.email.split("@")[1];
    const mx = await verifyMxRecords(emailDom);
    if (mx.hasMx) {
      c.emailStatus = "VERIFIED";
      c.mxProvider = mx.mxProvider;
    } else {
      c.emailStatus = "PUBLICLY_LISTED";
    }
  } else {
    c.email = "";
    c.emailStatus = "UNAVAILABLE";
  }

  if (!c.phone) {
    c.phoneStatus = "UNAVAILABLE";
  }

  return c;
}

// ─── Step 4: AI-Powered Qualification, Buying Signals & Lead Scoring ─────────

async function scoreCandidatesWithAI(
  company: any,
  userQuery: string,
  candidates: CandidateEntity[]
): Promise<CandidateEntity[]> {
  if (candidates.length === 0) return [];

  const summaryRows = candidates.map((c, idx) => ({
    idx,
    name: c.contactName,
    business: c.companyName,
    role: c.contactRole,
    website: c.websiteUrl,
    platforms: c.discoveredPlatforms,
      emailStatus: c.emailStatus,
      phoneStatus: c.phoneStatus,
      websiteProblems: c.websiteProblems,
      activity: c.relevantActivity.slice(0, 2).map((a) => `${a.platform}: ${a.summary.slice(0, 140)}`),
    }));

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content:
          "You qualify and score real marketing & sales leads based strictly on scraped public evidence and website audit findings. NEVER invent emails, phone numbers, or facts not in the input. Return STRICT JSON only.",
      },
      {
        role: "user",
        content: `Seller Business: ${company?.name || "Business"} — ${company?.productDescription || ""}
User's Natural-Language Target Audience Query: "${userQuery}"

Scraped Prospects:
${JSON.stringify(summaryRows, null, 2)}

Return STRICT JSON:
{
  "scores": [
    {
      "idx": 0,
      "score": 84,
      "location": "City/Region only if clearly evidenced in text, else empty string",
      "jobTitle": "Clean job title if known, else empty string",
      "buyingSignals": ["Signal 1 from real snippet/platform/website audit", "Signal 2"],
      "aiLeadSummary": "2 concise sentences summarizing who this business is and the clearest outreach angle based on real evidence",
      "fitReason": "1 crisp sentence explaining why this prospect matches the query"
    }
  ]
}`,
      },
    ],
    temperature: 0.2,
    maxTokens: 1800,
    jsonMode: true,
    timeoutMs: 22000,
  });

  const parsed = llm.success ? extractJsonSafe(llm.content) : null;
  const byIdx = new Map<number, any>();
  if (Array.isArray(parsed?.scores)) {
    for (const s of parsed.scores) {
      if (typeof s?.idx === "number") byIdx.set(s.idx, s);
    }
  }

  return candidates.map((c, idx) => {
    const scored = byIdx.get(idx);
    const heuristicBase =
      55 +
      (c.emailStatus === "VERIFIED" ? 18 : c.emailStatus === "PUBLICLY_LISTED" ? 10 : 0) +
      (c.phoneStatus === "PUBLICLY_LISTED" ? 6 : 0) +
      Math.min(14, Object.keys(c.socialProfiles).length * 5) +
      (c.websiteProblems.length > 0 ? 6 : 0) +
      (c.websiteUrl ? 5 : 0);

    const score = Math.max(
      15,
      Math.min(99, typeof scored?.score === "number" ? Math.round(scored.score) : heuristicBase)
    );
    const signals =
      Array.isArray(scored?.buyingSignals) && scored.buyingSignals.length > 0
        ? scored.buyingSignals.map((x: any) => cleanStr(x, 140)).filter(Boolean).slice(0, 4)
        : [
            ...c.websiteProblems.slice(0, 2),
            `Active public presence on ${c.discoveredPlatforms.join(", ")}`,
          ];

    return {
      ...c,
      fitScore: score,
      location: c.location || cleanStr(scored?.location, 80),
      contactRole: c.contactRole || cleanStr(scored?.jobTitle, 80),
      buyingSignals: signals,
      aiLeadSummary:
        cleanStr(scored?.aiLeadSummary, 400) ||
        `${c.companyName}${c.location ? ` (${c.location})` : ""} was discovered via ${c.discoveredPlatforms.join(", ")}. ${c.websiteAuditSummary}`,
      fitReason: cleanStr(scored?.fitReason, 260) || `Matches "${userQuery.slice(0, 80)}" via ${c.discoveredPlatforms.join(", ")}.`,
    };
  });
}

// ─── Main Entry: Discover, Enrich, Verify, Score & Persist Leads ─────────────

export async function discoverSocialAndWebLeads(
  companyId: string,
  input: {
    query: string;
    platforms?: DiscoveryPlatform[];
    location?: string;
    maxLeads?: number;
  }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const selectedPlatforms: DiscoveryPlatform[] =
    Array.isArray(input.platforms) && input.platforms.length > 0
      ? input.platforms.filter((p) => ALL_DISCOVERY_PLATFORMS.includes(p))
      : ALL_DISCOVERY_PLATFORMS;

  const maxLeads = Math.min(50, Math.max(5, input.maxLeads || 20));

  // Ensure a campaign exists to group discovered leads
  const existingCampaigns = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
  let campaign = (existingCampaigns || [])[0];
  if (!campaign) {
    const created = await analyzeWebsiteAndICP(companyId, {
      websiteUrl: company.websiteUrl || undefined,
      campaignName: `${company.name} Lead Discovery`,
    });
    campaign = created.campaign;
  }

  // 1. Plan platform-specific public queries
  const plan = await planPlatformQueries(input.query, selectedPlatforms, input.location);

  // 2. Run parallel compliant public searches across all selected platforms + cloud-reliable real business APIs (OSM, HN, GitHub)
  const platformPromises = selectedPlatforms.map(async (pl) => {
    const q = plan.queriesByPlatform[pl];
    if (!q) return [] as Array<{ platform: DiscoveryPlatform; hit: WebSearchHit }>;
    if (pl === "youtube") {
      const [ytApi, ytWeb] = await Promise.all([searchYouTubeApi(plan.coreKeywords, 6), searchLiveWeb(q, 6)]);
      return [...ytApi, ...ytWeb].map((hit) => ({ platform: pl, hit }));
    }
    if (pl === "web") {
      const [webHits, hnHits, ghHits] = await Promise.all([
        searchLiveWeb(q, 8),
        searchRealTechCompaniesHN(plan.coreKeywords, 6),
        searchRealOrgsGitHub(plan.coreKeywords, 5),
      ]);
      return [...webHits, ...hnHits, ...ghHits].map((hit) => ({ platform: pl, hit }));
    }
    const hits = await searchLiveWeb(q, 7);
    return hits.map((hit) => ({ platform: pl, hit }));
  });

  const [platformResults, osmNominatim, overpassBiz, apifySocial] = await Promise.all([
    Promise.all(platformPromises),
    selectedPlatforms.includes("web") ? searchRealLocalBusinessesOSM(plan.coreKeywords, plan.location, 12) : Promise.resolve([]),
    plan.location
      ? searchOverpassLocalBusinesses(companyId, plan.businessType || plan.coreKeywords, plan.location, Math.min(50, plan.requestedCount))
      : Promise.resolve([]),
    runApifySocialSearch(companyId, plan.coreKeywords, plan.location),
  ]);

  const osmBusinesses = [...overpassBiz, ...osmNominatim];
  const allRaw = platformResults.flat();

  // 3. Parse and deduplicate across platforms (including Overpass + OpenStreetMap + Apify!)
  const parsedCandidates: CandidateEntity[] = [];
  for (const osm of osmBusinesses) {
    const domain = osm.websiteUrl ? extractDomainName(osm.websiteUrl) : "";
    parsedCandidates.push({
      dedupeKey: domain || normalizeNameKey(osm.name) || osm.sourceUrl,
      contactName: "",
      companyName: osm.name,
      contactRole: "",
      location: osm.location || plan.location,
      websiteUrl: osm.websiteUrl,
      domain: domain || `${normalizeNameKey(osm.name) || "local"}.osm`,
      description: `Real listed ${osm.category}${osm.location ? ` in ${osm.location}` : ""}`,
      email: osm.email || "",
      emailStatus: osm.email ? "PUBLICLY_LISTED" : "UNAVAILABLE",
      mxProvider: "",
      phone: osm.phone || "",
      phoneStatus: osm.phone ? "PUBLICLY_LISTED" : "UNAVAILABLE",
      socialProfiles: osm.socialProfiles || {},
      discoveredPlatforms: ["web", ...(Object.keys(osm.socialProfiles || {}) as DiscoveryPlatform[])],
      relevantActivity: [
        {
          platform: "web",
          summary: `Verified public business listing (${osm.category})${osm.location ? ` in ${osm.location}` : ""}`,
          url: osm.websiteUrl || osm.sourceUrl,
          discoveredAt: new Date().toISOString(),
        },
      ],
      sourceLinks: [
        ...(osm.websiteUrl ? [{ platform: "web", label: osm.name, url: osm.websiteUrl }] : []),
        { platform: "web", label: `OpenStreetMap · ${osm.name}`, url: osm.sourceUrl },
      ],
      buyingSignals: [],
      websiteProblems: [],
      websiteAuditSummary: "",
      aiLeadSummary: "",
      fitScore: 65,
      fitReason: "",
    });
  }

  for (const ap of apifySocial) {
    parsedCandidates.push({
      dedupeKey: normalizeNameKey(ap.name) || ap.url.toLowerCase(),
      contactName: "",
      companyName: ap.name,
      contactRole: "",
      location: plan.location,
      websiteUrl: "",
      domain: `${normalizeNameKey(ap.name) || "social"}.${ap.platform}`,
      description: ap.snippet,
      email: "",
      emailStatus: "UNAVAILABLE",
      mxProvider: "",
      phone: "",
      phoneStatus: "UNAVAILABLE",
      socialProfiles: { [ap.platform]: ap.url },
      discoveredPlatforms: [ap.platform],
      relevantActivity: [{ platform: ap.platform, summary: ap.snippet || ap.name, url: ap.url, discoveredAt: new Date().toISOString() }],
      sourceLinks: [{ platform: ap.platform, label: ap.name, url: ap.url }],
      buyingSignals: [],
      websiteProblems: [],
      websiteAuditSummary: "",
      aiLeadSummary: "",
      fitScore: 65,
      fitReason: "",
    });
  }

  for (const { platform, hit } of allRaw) {
    const c = parseHitToCandidate(platform, hit, plan.location);
    if (c) parsedCandidates.push(c);
  }
  const merged = mergeCandidates(parsedCandidates).slice(0, maxLeads);

  // 4. Enrich from public websites, audit website problems & verify MX records (strictly no fabrication)
  const enriched = await Promise.all(merged.map((c) => enrichAndVerifyCandidate(companyId, c, input.query)));

  // 5. AI-powered lead scoring & buying signals
  const scored = await scoreCandidatesWithAI(company, input.query, enriched);
  scored.sort((a, b) => b.fitScore - a.fitScore);

  // 6. Deduplicate against existing database prospects and upsert cleanly
  const existingProspects = (await prisma.marketingProspect.findMany({ where: { companyId }, take: 250 })) || [];
  const existingByKey = new Map<string, any>();
  for (const ep of existingProspects) {
    const k = ep.dedupeKey || ep.domain || normalizeNameKey(ep.companyName);
    if (k) existingByKey.set(String(k).toLowerCase(), ep);
  }

  const savedLeads: any[] = [];
  let newCount = 0;
  let updatedCount = 0;

  for (const lead of scored) {
    const key = lead.dedupeKey.toLowerCase();
    const match = existingByKey.get(key);
    const xUrl = lead.socialProfiles.x || "";
    const xHandle = xUrl ? `@${xUrl.replace(/^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\//i, "").split("/")[0]}` : "";

    const dataPayload = {
      companyName: lead.companyName,
      domain: lead.domain,
      websiteUrl: lead.websiteUrl,
      description: lead.description,
      location: lead.location,
      contactName: lead.contactName,
      contactRole: lead.contactRole,
      email: lead.email,
      emailStatus: lead.emailStatus,
      mxProvider: lead.mxProvider,
      phone: lead.phone,
      phoneStatus: lead.phoneStatus,
      linkedinUrl: lead.socialProfiles.linkedin || "",
      xHandle,
      socialProfiles: lead.socialProfiles,
      discoveredPlatforms: lead.discoveredPlatforms,
      relevantActivity: lead.relevantActivity,
      sourceLinks: lead.sourceLinks,
      buyingSignals: lead.buyingSignals,
      websiteProblems: lead.websiteProblems,
      websiteAuditSummary: lead.websiteAuditSummary,
      aiLeadSummary: lead.aiLeadSummary,
      fitScore: lead.fitScore,
      icpScore: lead.fitScore,
      fitReason: lead.fitReason,
      leadStatus: lead.fitScore >= 75 ? "QUALIFIED" : "NEW",
      dedupeKey: key,
      sourceUrl: lead.sourceLinks[0]?.url || lead.websiteUrl || "",
    };

    if (match) {
      const mergedSocials = { ...(match.socialProfiles || {}), ...lead.socialProfiles };
      const mergedPlatforms = [...new Set([...(match.discoveredPlatforms || []), ...lead.discoveredPlatforms])];
      const mergedSources = [
        ...(Array.isArray(match.sourceLinks) ? match.sourceLinks : []),
        ...lead.sourceLinks.filter((s) => !(match.sourceLinks || []).some((es: any) => es.url === s.url)),
      ];
      const updated = await prisma.marketingProspect.update({
        where: { id: match.id },
        data: {
          ...dataPayload,
          email: match.email || lead.email,
          emailStatus: match.email ? match.emailStatus : lead.emailStatus,
          phone: match.phone || lead.phone,
          phoneStatus: match.phone ? match.phoneStatus : lead.phoneStatus,
          socialProfiles: mergedSocials,
          discoveredPlatforms: mergedPlatforms,
          sourceLinks: mergedSources,
        },
      });
      savedLeads.push(updated);
      updatedCount += 1;
    } else {
      const created = await prisma.marketingProspect.create({
        data: {
          companyId,
          campaignId: campaign.id,
          outreachStatus: "ENRICHED",
          ...dataPayload,
        },
      });
      savedLeads.push(created);
      existingByKey.set(key, created);
      newCount += 1;
    }
  }

  const verifiedEmails = savedLeads.filter((l) => l.emailStatus === "VERIFIED" || l.emailStatus === "VERIFIED_MX").length;
  const publiclyListedEmails = savedLeads.filter((l) => l.emailStatus === "PUBLICLY_LISTED" || l.emailStatus === "FOUND_ON_SITE").length;

  await prisma.activityLog
    .create({
      data: {
        companyId,
        actorName: "Lloura Lead Discovery",
        action: "SOCIAL_WEB_DISCOVERY",
        resource: input.query.slice(0, 120),
        status: "COMPLETED",
        details: `Discovered ${savedLeads.length} leads across ${selectedPlatforms.join(", ")} (${verifiedEmails} MX-verified emails, ${publiclyListedEmails} publicly listed).`,
      },
    })
    .catch(() => null);

  await recordProviderUsage(companyId, {
    provider: "lloura_discovery",
    operation: "multi_platform_discover",
    units: savedLeads.length || 1,
    estimatedCostUsd: 0.004,
    metadata: { query: input.query.slice(0, 120), platforms: selectedPlatforms, count: savedLeads.length },
  });

  return {
    leads: savedLeads,
    campaignId: campaign.id,
    structuredFilters: {
      businessType: plan.businessType,
      coreKeywords: plan.coreKeywords,
      location: plan.location || "Global",
      requestedCount: plan.requestedCount,
      platforms: selectedPlatforms,
      websiteProblemsToCheck: plan.websiteProblemsToCheck,
    },
    stats: {
      totalFound: savedLeads.length,
      newLeads: newCount,
      updatedLeads: updatedCount,
      platformsSearched: selectedPlatforms,
      verifiedEmails,
      publiclyListedEmails,
      unavailableEmails: savedLeads.length - verifiedEmails - publiclyListedEmails,
      leadsWithWebsiteProblems: savedLeads.filter((l) => (l.websiteProblems || []).length > 0).length,
    },
  };
}

// ─── Query, Filter, Save & Launch Outreach on Leads ──────────────────────────

export function normalizeVerificationBadge(status?: string): "VERIFIED" | "PUBLICLY_LISTED" | "UNAVAILABLE" {
  if (status === "VERIFIED" || status === "VERIFIED_MX") return "VERIFIED";
  if (status === "PUBLICLY_LISTED" || status === "FOUND_ON_SITE") return "PUBLICLY_LISTED";
  return "UNAVAILABLE";
}

export async function listCompanyLeads(
  companyId: string,
  filters?: {
    q?: string;
    platform?: string;
    emailStatus?: string;
    leadStatus?: string;
    tag?: string;
    listName?: string;
    minScore?: number;
    savedOnly?: boolean;
  }
) {
  const raw = (await prisma.marketingProspect.findMany({ where: { companyId }, take: 250 })) || [];
  let list = raw.map((p: any) => {
    const emailTier = normalizeVerificationBadge(p.emailStatus);
    const socialProfiles = {
      ...(p.socialProfiles || {}),
      ...(p.linkedinUrl ? { linkedin: p.linkedinUrl } : {}),
      ...(p.xHandle ? { x: `https://x.com/${String(p.xHandle).replace(/^@/, "")}` } : {}),
    };
    const platforms =
      Array.isArray(p.discoveredPlatforms) && p.discoveredPlatforms.length > 0
        ? p.discoveredPlatforms
        : [...(p.websiteUrl ? ["web"] : []), ...Object.keys(socialProfiles)];
    return {
      ...p,
      emailStatus: emailTier,
      phoneStatus: p.phone ? p.phoneStatus || "PUBLICLY_LISTED" : "UNAVAILABLE",
      socialProfiles,
      discoveredPlatforms: [...new Set(platforms)],
      icpScore: p.icpScore || p.fitScore || 50,
      leadStatus: p.leadStatus || "NEW",
      tags: Array.isArray(p.tags) ? p.tags : [],
      listNames: Array.isArray(p.listNames) ? p.listNames : [],
      websiteProblems: Array.isArray(p.websiteProblems) ? p.websiteProblems : [],
    };
  });

  if (filters?.q?.trim()) {
    const needle = filters.q.trim().toLowerCase();
    list = list.filter(
      (l: any) =>
        String(l.companyName || "").toLowerCase().includes(needle) ||
        String(l.contactName || "").toLowerCase().includes(needle) ||
        String(l.contactRole || "").toLowerCase().includes(needle) ||
        String(l.location || "").toLowerCase().includes(needle) ||
        String(l.email || "").toLowerCase().includes(needle) ||
        String(l.description || "").toLowerCase().includes(needle)
    );
  }
  if (filters?.platform && filters.platform !== "ALL") {
    list = list.filter((l: any) => (l.discoveredPlatforms || []).includes(filters.platform));
  }
  if (filters?.emailStatus && filters.emailStatus !== "ALL") {
    list = list.filter((l: any) => l.emailStatus === filters.emailStatus);
  }
  if (filters?.leadStatus && filters.leadStatus !== "ALL") {
    list = list.filter((l: any) => l.leadStatus === filters.leadStatus);
  }
  if (filters?.tag && filters.tag !== "ALL") {
    list = list.filter((l: any) => (l.tags || []).includes(filters.tag));
  }
  if (filters?.listName && filters.listName !== "ALL") {
    list = list.filter((l: any) => (l.listNames || []).includes(filters.listName));
  }
  if (typeof filters?.minScore === "number" && filters.minScore > 0) {
    list = list.filter((l: any) => Number(l.icpScore || 0) >= filters.minScore!);
  }
  if (filters?.savedOnly) {
    list = list.filter((l: any) => Boolean(l.saved));
  }

  list.sort((a: any, b: any) => Number(b.icpScore || 0) - Number(a.icpScore || 0));
  return { leads: list, total: list.length };
}

export async function updateCompanyLead(
  companyId: string,
  leadId: string,
  patch: {
    saved?: boolean;
    notes?: string;
    contactName?: string;
    contactRole?: string;
    email?: string;
    phone?: string;
    location?: string;
    leadStatus?: "NEW" | "QUALIFIED" | "CONTACTED" | "REPLIED" | "CONVERTED" | "ARCHIVED";
    tags?: string[];
    listNames?: string[];
  }
) {
  const existing = await prisma.marketingProspect.findUnique({ where: { id: leadId } });
  if (!existing || String(existing.companyId) !== String(companyId)) throw new Error("Lead not found");

  const data: Record<string, any> = {};
  if (typeof patch.saved === "boolean") data.saved = patch.saved;
  if (typeof patch.notes === "string") data.notes = patch.notes.slice(0, 1500);
  if (typeof patch.contactName === "string") data.contactName = patch.contactName.trim().slice(0, 120);
  if (typeof patch.contactRole === "string") data.contactRole = patch.contactRole.trim().slice(0, 120);
  if (typeof patch.location === "string") data.location = patch.location.trim().slice(0, 120);
  if (patch.leadStatus && ["NEW", "QUALIFIED", "CONTACTED", "REPLIED", "CONVERTED", "ARCHIVED"].includes(patch.leadStatus)) {
    data.leadStatus = patch.leadStatus;
  }
  if (Array.isArray(patch.tags)) {
    data.tags = [...new Set(patch.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean))].slice(0, 15);
  }
  if (Array.isArray(patch.listNames)) {
    data.listNames = [...new Set(patch.listNames.map((t) => String(t).trim().slice(0, 60)).filter(Boolean))].slice(0, 10);
  }
  if (typeof patch.phone === "string") {
    data.phone = patch.phone.trim().slice(0, 40);
    data.phoneStatus = data.phone ? "PUBLICLY_LISTED" : "UNAVAILABLE";
  }
  if (typeof patch.email === "string") {
    const cleanEmail = patch.email.trim().toLowerCase();
    data.email = cleanEmail;
    if (cleanEmail && cleanEmail.includes("@")) {
      const mx = await verifyMxRecords(cleanEmail.split("@")[1]);
      data.emailStatus = mx.hasMx ? "VERIFIED" : "PUBLICLY_LISTED";
      data.mxProvider = mx.mxProvider;
    } else {
      data.emailStatus = "UNAVAILABLE";
      data.mxProvider = "";
    }
  }

  const lead = await prisma.marketingProspect.update({ where: { id: leadId }, data });
  return { lead };
}

/** Phase 3: CSV Lead Import with automatic duplicate detection & MX email verification */
export async function importLeadsFromCsv(companyId: string, csvText: string, listName = "Imported CSV") {
  const lines = String(csvText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) throw new Error("CSV must include a header row and at least one lead row.");

  const parseCsvRow = (line: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const idxOf = (...names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));

  const companyIdx = idxOf("business", "company", "organization", "account");
  const nameIdx = idxOf("contactname", "fullname", "name", "person");
  const roleIdx = idxOf("title", "role", "position");
  const emailIdx = idxOf("email");
  const phoneIdx = idxOf("phone", "mobile", "tel");
  const websiteIdx = idxOf("website", "domain", "url");
  const locationIdx = idxOf("location", "city", "country");
  const linkedinIdx = idxOf("linkedin");

  const existingCampaigns = await prisma.marketingCampaign.findMany({ where: { companyId }, take: 1 });
  let campaign = (existingCampaigns || [])[0];
  if (!campaign) {
    const created = await analyzeWebsiteAndICP(companyId, { campaignName: listName });
    campaign = created.campaign;
  }

  const existingLeads = (await prisma.marketingProspect.findMany({ where: { companyId }, take: 500 })) || [];
  const seenKeys = new Set(
    existingLeads.map((l: any) => String(l.dedupeKey || l.email || l.domain || normalizeNameKey(l.companyName)).toLowerCase())
  );

  let imported = 0;
  let skippedDuplicates = 0;
  let verifiedEmails = 0;

  for (const rowLine of lines.slice(1, 201)) {
    const cols = parseCsvRow(rowLine);
    const companyName = (companyIdx >= 0 ? cols[companyIdx] : "") || (nameIdx >= 0 ? cols[nameIdx] : "") || "";
    const email = (emailIdx >= 0 ? cols[emailIdx] : "").toLowerCase().trim();
    const rawWeb = websiteIdx >= 0 ? cols[websiteIdx] : "";
    const websiteUrl = rawWeb ? normalizeWebsiteUrl(rawWeb) : "";
    const domain = websiteUrl ? extractDomainName(websiteUrl) : email.includes("@") ? email.split("@")[1] : `${normalizeNameKey(companyName)}.csv`;

    if (!companyName && !email) continue;
    const dedupeKey = (email || domain || normalizeNameKey(companyName)).toLowerCase();
    if (seenKeys.has(dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }
    seenKeys.add(dedupeKey);

    let emailStatus: "VERIFIED" | "PUBLICLY_LISTED" | "UNAVAILABLE" = "UNAVAILABLE";
    let mxProvider = "";
    if (email && email.includes("@")) {
      const mx = await verifyMxRecords(email.split("@")[1]);
      if (mx.hasMx) {
        emailStatus = "VERIFIED";
        mxProvider = mx.mxProvider;
        verifiedEmails += 1;
      } else {
        emailStatus = "PUBLICLY_LISTED";
      }
    }

    const phone = phoneIdx >= 0 ? cols[phoneIdx] : "";
    const linkedinUrl = linkedinIdx >= 0 ? cols[linkedinIdx] : "";

    await prisma.marketingProspect.create({
      data: {
        companyId,
        campaignId: campaign.id,
        companyName: companyName || domain,
        domain,
        websiteUrl,
        contactName: nameIdx >= 0 ? cols[nameIdx] : "",
        contactRole: roleIdx >= 0 ? cols[roleIdx] : "",
        location: locationIdx >= 0 ? cols[locationIdx] : "",
        email,
        emailStatus,
        mxProvider,
        phone,
        phoneStatus: phone ? "PUBLICLY_LISTED" : "UNAVAILABLE",
        linkedinUrl,
        socialProfiles: linkedinUrl ? { linkedin: linkedinUrl } : {},
        discoveredPlatforms: ["web"],
        listNames: [listName],
        tags: ["imported"],
        leadStatus: "NEW",
        dedupeKey,
        icpScore: emailStatus === "VERIFIED" ? 75 : 55,
        fitScore: emailStatus === "VERIFIED" ? 75 : 55,
        outreachStatus: "ENRICHED",
      },
    });
    imported += 1;
  }

  return { imported, skippedDuplicates, verifiedEmails, listName };
}

export async function launchOutreachForSelectedLeads(
  companyId: string,
  input: { leadIds: string[]; senderName?: string }
) {
  const leads = await prisma.marketingProspect.findMany({ where: { companyId }, take: 250 });
  const selected = (leads || []).filter((l: any) => input.leadIds.includes(l.id));
  if (selected.length === 0) throw new Error("Select at least one lead first.");

  const withEmail = selected.filter((l: any) => Boolean(l.email));
  if (withEmail.length === 0) {
    throw new Error("None of the selected leads have a verified or publicly listed email address yet.");
  }

  const campaignId = String(withEmail[0].campaignId);
  await generatePersonalizedOutreach(companyId, {
    campaignId,
    prospectIds: withEmail.map((l: any) => l.id),
    senderName: input.senderName,
  });

  const queued = await queueColdOutreachApproval(companyId, {
    campaignId,
    prospectIds: withEmail.map((l: any) => l.id),
  });

  return {
    approval: queued.approval,
    recipientCount: queued.recipientCount,
    skippedNoEmail: selected.length - withEmail.length,
  };
}
