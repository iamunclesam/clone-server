/**
 * Autonomous CMO / Explee-style GTM Engine
 *
 * Performs real, live go-to-market execution:
 *   1. Live Website & Domain Analysis -> ICP, Buyer Personas, Value Prop, Social Drafts
 *   2. Plain-English Prospect Discovery -> Live multi-source web search + homepage/contact crawl + DNS MX verification
 *   3. Hyper-Personalized 3-Step Cold Email Sequences -> Grounded in each prospect's real scraped site
 *   4. Real Action Execution -> Gmail Drafts & Live Sends, HubSpot CRM Sync, X & LinkedIn Live Publishing, Inbox Hot-Reply Scanner
 *
 * Grounding rule: Never fabricate leads, emails, or delivery receipts. Every email/domain comes from live crawl or user input.
 */
import dns from "dns/promises";
import { createCipheriv, randomBytes } from "crypto";
import { prisma } from "@clone/database";
import { callLLM } from "@clone/ai-runtime";
import { IntegrationRegistry, normalizeProviderId } from "@clone/integration-framework";
import { decryptToken } from "../discovery/discovery.service";

const FETCH_TIMEOUT_MS = 7500;
const USER_AGENT =
  "Mozilla/5.0 (compatible; LlouraCMOBot/1.0; +https://getclone.vercel.app)";

const BLOCKED_PROSPECT_DOMAINS = new Set([
  "google.com",
  "duckduckgo.com",
  "bing.com",
  "yahoo.com",
  "wikipedia.org",
  "wikimedia.org",
  "youtube.com",
  "youtu.be",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "tiktok.com",
  "reddit.com",
  "quora.com",
  "medium.com",
  "substack.com",
  "github.com",
  "gitlab.com",
  "npmjs.com",
  "pypi.org",
  "producthunt.com",
  "crunchbase.com",
  "g2.com",
  "capterra.com",
  "trustpilot.com",
  "glassdoor.com",
  "indeed.com",
  "yelp.com",
  "amazon.com",
  "apple.com",
  "microsoft.com",
  "forbes.com",
  "techcrunch.com",
  "bloomberg.com",
  "reuters.com",
  "ycombinator.com",
  "news.ycombinator.com",
  "wellfound.com",
  "angel.co",
  "clutch.co",
  "sortlist.com",
  "zoominfo.com",
  "apollo.io",
]);

const JUNK_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "domain.com",
  "email.com",
  "sentry.io",
  "sentry-next.wixpress.com",
  "wixpress.com",
  "w3.org",
  "schema.org",
  "googleapis.com",
  "cloudflare.com",
  "jsdelivr.net",
  "unpkg.com",
  "gravatar.com",
  "wordpress.org",
  "wp.com",
]);

function getEncryptionKey(): Buffer {
  const raw = (process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64)).trim();
  const hex = /^[0-9a-fA-F]{64}$/.test(raw) ? raw : "0".repeat(64);
  return Buffer.from(hex, "hex");
}

function encryptToken(token: string): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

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

function normalizeUrl(raw?: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return `https://${s}`;
  return "";
}

function extractRootDomain(urlStr: string): string {
  try {
    const u = new URL(normalizeUrl(urlStr));
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function isBlockedDomain(domain: string): boolean {
  const d = domain.toLowerCase().replace(/^www\./, "");
  if (!d || !d.includes(".")) return true;
  if (BLOCKED_PROSPECT_DOMAINS.has(d)) return true;
  for (const blocked of BLOCKED_PROSPECT_DOMAINS) {
    if (d.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

async function safeFetchText(url: string, timeoutMs = FETCH_TIMEOUT_MS, maxBytes = 160_000): Promise<{ ok: boolean; status: number; text: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
    const text = (await res.text()).slice(0, maxBytes);
    return { ok: res.ok, status: res.status, text, finalUrl: res.url || url };
  } catch {
    return { ok: false, status: 0, text: "", finalUrl: url };
  } finally {
    clearTimeout(timer);
  }
}

function stripHtmlToText(html: string): {
  title: string;
  metaDescription: string;
  headings: string[];
  bodyText: string;
  emails: string[];
  linkedinUrl: string;
  xHandle: string;
  techSignals: string[];
  contactLinks: string[];
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] || "").replace(/\s+/g, " ").trim().slice(0, 160);

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const metaDescription = (metaDescMatch?.[1] || "").replace(/\s+/g, " ").trim().slice(0, 400);

  const headings: string[] = [];
  for (const m of html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
    const clean = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (clean.length >= 3 && clean.length <= 140) headings.push(clean);
    if (headings.length >= 12) break;
  }

  // Extract emails from mailto: links first, then visible HTML
  const emailSet = new Set<string>();
  for (const m of html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
    const e = m[1].toLowerCase().trim();
    const dom = e.split("@")[1] || "";
    if (!JUNK_EMAIL_DOMAINS.has(dom) && !/\.(png|jpg|jpeg|svg|webp|gif|css|js)$/i.test(e)) {
      emailSet.add(e);
    }
  }
  const cleanForEmailScan = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  for (const m of cleanForEmailScan.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})\b/g)) {
    const e = m[1].toLowerCase().trim();
    const dom = e.split("@")[1] || "";
    if (
      !JUNK_EMAIL_DOMAINS.has(dom) &&
      !e.startsWith("noreply") &&
      !e.startsWith("no-reply") &&
      !/\.(png|jpg|jpeg|svg|webp|gif|css|js|woff|ttf)$/i.test(e) &&
      e.length <= 70
    ) {
      emailSet.add(e);
    }
  }

  // Social links
  const linkedinMatch = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/i);
  const linkedinUrl = linkedinMatch?.[0] || "";

  const xMatch = html.match(/https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{2,20})(?:[/"'?\s]|$)/i);
  const rawX = xMatch?.[1] || "";
  const xHandle =
    rawX && !["intent", "share", "home", "search", "i", "hashtag"].includes(rawX.toLowerCase()) ? `@${rawX}` : "";

  // Tech signals
  const techSignals: string[] = [];
  if (/__NEXT_DATA__|\/_next\/static/i.test(html)) techSignals.push("Next.js");
  if (/cdn\.shopify\.com|Shopify\.theme/i.test(html)) techSignals.push("Shopify");
  if (/wp-content|wp-includes/i.test(html)) techSignals.push("WordPress");
  if (/js\.stripe\.com/i.test(html)) techSignals.push("Stripe");
  if (/js\.hs-scripts\.com|hubspot/i.test(html)) techSignals.push("HubSpot");
  if (/widget\.intercom\.io|intercomSettings/i.test(html)) techSignals.push("Intercom");
  if (/webflow\.com|w-webflow/i.test(html)) techSignals.push("Webflow");
  if (/framerusercontent\.com|framer/i.test(html)) techSignals.push("Framer");
  if (/posthog|segment\.com|gtag\(/i.test(html)) techSignals.push("Analytics");

  // Discover potential contact/about links
  const contactLinks: string[] = [];
  for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) {
    const href = m[1].trim();
    if (/\/(contact|about|team|company|reach|hello)\b/i.test(href) && !href.startsWith("mailto:") && !href.startsWith("javascript:")) {
      contactLinks.push(href);
      if (contactLinks.length >= 4) break;
    }
  }

  const bodyText = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);

  return {
    title,
    metaDescription,
    headings,
    bodyText,
    emails: [...emailSet].slice(0, 5),
    linkedinUrl,
    xHandle,
    techSignals: [...new Set(techSignals)],
    contactLinks,
  };
}

async function verifyDomainMx(domain: string): Promise<{ hasMx: boolean; mxProvider: string }> {
  if (!domain) return { hasMx: false, mxProvider: "" };
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("MX timeout")), 3500)),
    ]);
    if (!Array.isArray(records) || records.length === 0) return { hasMx: false, mxProvider: "" };
    const ex = records.map((r) => String(r.exchange || "").toLowerCase()).join(" ");
    let provider = "Custom Mail";
    if (ex.includes("google.com") || ex.includes("googlemail.com")) provider = "Google Workspace";
    else if (ex.includes("outlook.com") || ex.includes("protection.outlook")) provider = "Microsoft 365";
    else if (ex.includes("zoho")) provider = "Zoho Mail";
    else if (ex.includes("protonmail") || ex.includes("proton.ch")) provider = "Proton Mail";
    else if (ex.includes("fastmail")) provider = "Fastmail";
    else if (ex.includes("migadu") || ex.includes("improvmx") || ex.includes("cloudflare")) provider = "Cloud Mail";
    return { hasMx: true, mxProvider: provider };
  } catch {
    return { hasMx: false, mxProvider: "" };
  }
}

async function crawlAndEnrichSite(websiteUrl: string, companyDomainToSkip = ""): Promise<{
  companyName: string;
  domain: string;
  websiteUrl: string;
  description: string;
  email: string;
  emailStatus: "VERIFIED_MX" | "FOUND_ON_SITE" | "UNVERIFIED" | "NONE";
  mxProvider: string;
  linkedinUrl: string;
  xHandle: string;
  techSignals: string[];
}> {
  const normUrl = normalizeUrl(websiteUrl);
  const domain = extractRootDomain(normUrl);
  if (!domain || (companyDomainToSkip && domain === companyDomainToSkip)) {
    throw new Error("Invalid or self domain");
  }

  const [homeRes, mx] = await Promise.all([safeFetchText(normUrl, 6500), verifyDomainMx(domain)]);
  const parsed = homeRes.ok && homeRes.text ? stripHtmlToText(homeRes.text) : null;

  let emails = parsed?.emails || [];
  let linkedinUrl = parsed?.linkedinUrl || "";
  let xHandle = parsed?.xHandle || "";
  const techSignals = parsed?.techSignals || [];

  // If no email on homepage, check /contact or discovered contact link
  if (emails.length === 0 && parsed) {
    const contactTargets: string[] = [];
    for (const rel of parsed.contactLinks.slice(0, 2)) {
      try {
        const abs = new URL(rel, normUrl).toString();
        if (extractRootDomain(abs) === domain) contactTargets.push(abs);
      } catch {}
    }
    if (contactTargets.length === 0) {
      contactTargets.push(`https://${domain}/contact`, `https://${domain}/about`);
    }
    for (const cUrl of contactTargets.slice(0, 2)) {
      const cRes = await safeFetchText(cUrl, 4500, 90_000);
      if (cRes.ok && cRes.text) {
        const cp = stripHtmlToText(cRes.text);
        if (cp.emails.length > 0) emails = cp.emails;
        if (!linkedinUrl && cp.linkedinUrl) linkedinUrl = cp.linkedinUrl;
        if (!xHandle && cp.xHandle) xHandle = cp.xHandle;
        if (emails.length > 0) break;
      }
    }
  }

  // Prefer same-domain email over generic third-party email
  const preferredEmail =
    emails.find((e) => e.endsWith(`@${domain}`)) ||
    emails.find((e) => /^(hello|founders|founder|contact|sales|team|growth|hi|info)@/i.test(e)) ||
    emails[0] ||
    "";

  const emailStatus: "VERIFIED_MX" | "FOUND_ON_SITE" | "UNVERIFIED" | "NONE" = preferredEmail
    ? mx.hasMx
      ? "VERIFIED_MX"
      : "FOUND_ON_SITE"
    : "NONE";

  const rawTitle = parsed?.title || domain;
  const cleanCompanyName = rawTitle
    .split(/\s[|\-–—:]\s/)[0]
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || domain;

  const description =
    parsed?.metaDescription ||
    parsed?.headings.slice(0, 3).join(" · ") ||
    parsed?.bodyText.slice(0, 280) ||
    `Website at ${domain}`;

  return {
    companyName: cleanCompanyName,
    domain,
    websiteUrl: homeRes.finalUrl || normUrl,
    description: description.slice(0, 500),
    email: preferredEmail,
    emailStatus,
    mxProvider: mx.mxProvider,
    linkedinUrl,
    xHandle,
    techSignals,
  };
}

// ─── Multi-Source Live Web Prospect Search (Zero-Key + Optional Premium Keys) ─

type WebCandidate = { title: string; url: string; snippet: string; source: string };

async function searchDuckDuckGoHtml(query: string): Promise<WebCandidate[]> {
  const res = await safeFetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, 7000, 180_000);
  if (!res.ok || !res.text) return [];
  const results: WebCandidate[] = [];
  for (const m of res.text.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    let href = m[1];
    const uddg = href.match(/uddg=([^&]+)/);
    if (uddg) {
      try {
        href = decodeURIComponent(uddg[1]);
      } catch {}
    }
    const title = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (/^https?:\/\//i.test(href)) {
      results.push({ title, url: href, snippet: "", source: "duckduckgo" });
    }
    if (results.length >= 12) break;
  }
  return results;
}

async function searchHackerNewsCompanies(query: string): Promise<WebCandidate[]> {
  const res = await safeFetchText(
    `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=15`,
    6000,
    120_000
  );
  if (!res.ok || !res.text) return [];
  try {
    const data = JSON.parse(res.text);
    const hits: any[] = Array.isArray(data?.hits) ? data.hits : [];
    return hits
      .filter((h) => h?.url && /^https?:\/\//i.test(h.url))
      .map((h) => ({
        title: String(h.title || "").replace(/^Show HN:\s*/i, "").trim(),
        url: String(h.url),
        snippet: String(h.story_text || h.title || "").slice(0, 240),
        source: "hackernews",
      }));
  } catch {
    return [];
  }
}

async function searchGithubCompanies(query: string): Promise<WebCandidate[]> {
  const res = await safeFetchText(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&per_page=12`,
    6000,
    120_000
  );
  if (!res.ok || !res.text) return [];
  try {
    const data = JSON.parse(res.text);
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    return items
      .filter((r) => r?.homepage && /^https?:\/\//i.test(String(r.homepage)))
      .map((r) => ({
        title: String(r.owner?.login || r.name || ""),
        url: String(r.homepage),
        snippet: String(r.description || "").slice(0, 240),
        source: "github_search",
      }));
  } catch {
    return [];
  }
}

async function searchPremiumIfConfigured(query: string): Promise<WebCandidate[]> {
  // Optional Tavily / Serper / Brave support if env keys are added
  const tavilyKey = (process.env.TAVILY_API_KEY || "").trim();
  if (tavilyKey) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: tavilyKey, query, max_results: 10 }),
      });
      if (res.ok) {
        const data: any = await res.json();
        return (data.results || []).map((r: any) => ({
          title: String(r.title || ""),
          url: String(r.url || ""),
          snippet: String(r.content || "").slice(0, 240),
          source: "tavily",
        }));
      }
    } catch {}
  }

  const serperKey = (process.env.SERPER_API_KEY || "").trim();
  if (serperKey) {
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": serperKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q: query, num: 10 }),
      });
      if (res.ok) {
        const data: any = await res.json();
        return (data.organic || []).map((r: any) => ({
          title: String(r.title || ""),
          url: String(r.link || ""),
          snippet: String(r.snippet || "").slice(0, 240),
          source: "serper",
        }));
      }
    } catch {}
  }

  return [];
}

async function findCmoEmployee(companyId: string) {
  const employees = await prisma.aIEmployee.findMany({ where: { companyId } });
  return (
    (employees || []).find((e: any) => /cmo|marketing|growth/i.test(`${e.role || ""} ${e.department || ""}`)) ||
    (employees || [])[0] ||
    null
  );
}

async function getConnectedProviderToken(companyId: string, providerId: string) {
  const norm = normalizeProviderId(providerId);
  const accounts = await prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } });
  const acc = (accounts || []).find((a: any) => normalizeProviderId(String(a.provider || "")) === norm);
  if (!acc) return null;
  const accessToken = decryptToken(acc.encryptedToken || "");
  const refreshToken = acc.refreshToken ? decryptToken(acc.refreshToken) : "";
  if (!accessToken) return null;
  return { acc, accessToken, refreshToken };
}

async function appendCampaignLog(campaignId: string, step: string, status: "OK" | "WARN" | "ERROR", detail: string) {
  const camp = await prisma.marketingCampaign.findUnique({ where: { id: campaignId } });
  if (!camp) return;
  const existingLog = Array.isArray(camp.executionLog) ? camp.executionLog : [];
  const nextLog = [
    ...existingLog.slice(-49),
    { timestamp: new Date().toISOString(), step, status, detail },
  ];
  await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: { executionLog: nextLog, lastExecutedAt: new Date() },
  });
}

async function refreshCampaignStats(companyId: string, campaignId: string) {
  const prospects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId }, take: 200 });
  const stats = {
    prospectsFound: prospects.length,
    emailsVerified: prospects.filter((p: any) => p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE").length,
    sequencesReady: prospects.filter((p: any) => Array.isArray(p.emailSequence) && p.emailSequence.length > 0).length,
    draftsCreated: prospects.filter((p: any) => ["DRAFTED", "SENT", "REPLIED", "REPLIED_HOT", "BOOKED"].includes(p.outreachStatus)).length,
    emailsSent: prospects.filter((p: any) => ["SENT", "REPLIED", "REPLIED_HOT", "BOOKED"].includes(p.outreachStatus)).length,
    crmSynced: prospects.filter((p: any) => Boolean(p.hubspotContactId)).length,
    hotReplies: prospects.filter((p: any) => p.outreachStatus === "REPLIED_HOT" || p.outreachStatus === "BOOKED").length,
  };
  await prisma.marketingCampaign.update({ where: { id: campaignId }, data: { stats } });
  return stats;
}

// ─── STEP 1: Live Website & ICP Analyzer (Explee Domain Analysis) ────────────

export async function analyzeWebsiteAndICP(
  companyId: string,
  input: { websiteUrl?: string; extraContext?: string; campaignId?: string; campaignName?: string; bookingUrl?: string }
) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new Error("Company not found");

  const cmo = await findCmoEmployee(companyId);
  const targetUrl = normalizeUrl(input.websiteUrl || company.websiteUrl || "");

  let scrapedSummary = "";
  let scrapedTitle = company.name || "Company";
  if (targetUrl) {
    const res = await safeFetchText(targetUrl, 7500);
    if (res.ok && res.text) {
      const parsed = stripHtmlToText(res.text);
      scrapedTitle = parsed.title || scrapedTitle;
      scrapedSummary = [
        `URL: ${res.finalUrl}`,
        `Title: ${parsed.title}`,
        `Meta Description: ${parsed.metaDescription}`,
        parsed.headings.length ? `Headings: ${parsed.headings.join(" | ")}` : "",
        `Page Copy: ${parsed.bodyText.slice(0, 3000)}`,
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  const [report, facts] = await Promise.all([
    prisma.intelligenceReport.findFirst({ where: { companyId }, orderBy: { createdAt: "desc" } }),
    prisma.companyFact.findMany({ where: { companyId }, take: 15 }),
  ]);

  const prompt = `You are Maya, an elite Autonomous CMO and Go-To-Market Engineer (operating like Explee.com).
Analyze the company and live website below to construct an immediately executable B2B outbound & social GTM strategy.

COMPANY WORKSPACE:
- Name: ${company.name}
- Website: ${targetUrl || "Not provided"}
- Product Description: ${company.productDescription || "Not provided"}
- Stage: ${company.businessStage || "early"}
- Goals: ${(company.goals || []).join("; ") || "Not provided"}
- Challenges: ${(company.challenges || []).join("; ") || "Not provided"}
- Extra Founder Direction: ${input.extraContext || "None"}
${report?.productSummary ? `- Discovery Product Summary: ${report.productSummary}` : ""}
${facts?.length ? `- Verified Facts: ${facts.slice(0, 8).map((f: any) => `${f.key}: ${f.content}`).join(" | ")}` : ""}

LIVE SCRAPED WEBSITE CONTENT:
${scrapedSummary || "(Website could not be fetched or not provided — rely strictly on workspace context)"}

Return STRICT JSON matching this exact shape:
{
  "companySummary": "2 crisp sentences describing the exact product and category",
  "valueProposition": "Sharp 1-sentence core value prop that differentiates this product",
  "targetAudience": "Specific description of the ideal customer segment (company size, industry, stage, geography)",
  "buyerPersonas": [
    { "title": "e.g. Solo SaaS Founder / CTO", "pain": "Specific acute pain", "hook": "1-sentence cold outreach hook" }
  ],
  "painPoints": ["Concrete customer pain point 1", "Pain point 2", "Pain point 3"],
  "positioningAngles": ["Sharp outbound angle 1", "Angle 2", "Angle 3"],
  "suggestedIcpQueries": [
    "Plain-English prospect search query 1 (e.g. 'B2B AI SaaS startups in Europe')",
    "Plain-English prospect search query 2",
    "Plain-English prospect search query 3"
  ],
  "socialDrafts": [
    { "platform": "x", "content": "Punchy, non-cringe X launch/value post under 260 chars with zero hashtags spam" },
    { "platform": "linkedin", "content": "Crisp, founder-grade LinkedIn post (4-6 short lines) highlighting the real problem solved and CTA" }
  ]
}`;

  const llm = await callLLM({
    preferredModel: "mistral-large-latest",
    messages: [
      {
        role: "system",
        content: "You are an elite Autonomous CMO & GTM engineer. Output strictly valid JSON. Crisp, direct, zero buzzwords.",
      },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    maxTokens: 2000,
    jsonMode: true,
    timeoutMs: 28000,
  });

  const parsed = llm.success ? extractJsonObject(llm.content) : null;
  const analysis = {
    companySummary:
      parsed?.companySummary ||
      company.productDescription ||
      `${company.name} — analyzed from ${targetUrl || "workspace profile"}.`,
    valueProposition:
      parsed?.valueProposition ||
      `Helps target teams solve ${(company.challenges || [])[0] || "core operational bottlenecks"} faster with ${company.name}.`,
    targetAudience:
      parsed?.targetAudience || "Seed to Series A B2B SaaS founders, product leaders, and tech-enabled agencies.",
    buyerPersonas:
      Array.isArray(parsed?.buyerPersonas) && parsed.buyerPersonas.length > 0
        ? parsed.buyerPersonas.slice(0, 4)
        : [
            {
              title: "Founder / CEO",
              pain: "Scaling output without expanding headcount",
              hook: `Saw what you're building — ${company.name} automates this workflow out of the box.`,
            },
          ],
    painPoints: Array.isArray(parsed?.painPoints) ? parsed.painPoints.slice(0, 5) : [],
    positioningAngles: Array.isArray(parsed?.positioningAngles) ? parsed.positioningAngles.slice(0, 4) : [],
    suggestedIcpQueries:
      Array.isArray(parsed?.suggestedIcpQueries) && parsed.suggestedIcpQueries.length > 0
        ? parsed.suggestedIcpQueries.slice(0, 4)
        : [
            `B2B SaaS startups needing ${company.name}`,
            "AI developer tool founders in US and Europe",
            "Tech-enabled digital agencies scaling operations",
          ],
    scrapedWebsite: Boolean(scrapedSummary),
    scrapedTitle,
    analyzedAt: new Date().toISOString(),
  };

  const socialDrafts = (Array.isArray(parsed?.socialDrafts) ? parsed.socialDrafts : []).map((d: any) => ({
    platform: d.platform === "linkedin" ? "linkedin" : "x",
    content: String(d.content || "").trim(),
    status: "DRAFT",
  }));

  const defaultIcpQuery = analysis.suggestedIcpQueries[0] || "";
  let campaign: any;
  if (input.campaignId) {
    campaign = await prisma.marketingCampaign.update({
      where: { id: input.campaignId },
      data: {
        websiteUrl: targetUrl,
        bookingUrl: input.bookingUrl ?? undefined,
        analysis,
        socialDrafts: socialDrafts.length > 0 ? socialDrafts : undefined,
        status: "READY",
      },
    });
  } else {
    campaign = await prisma.marketingCampaign.create({
      data: {
        companyId,
        employeeId: cmo?.id || undefined,
        name: input.campaignName || `${company.name} GTM Campaign — ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
        status: "READY",
        websiteUrl: targetUrl,
        icpQuery: defaultIcpQuery,
        bookingUrl: input.bookingUrl || "",
        analysis,
        socialDrafts,
        executionLog: [
          {
            timestamp: new Date().toISOString(),
            step: "ANALYZE_ICP",
            status: "OK",
            detail: scrapedSummary
              ? `Scraped live website ${targetUrl} and extracted ICP, ${analysis.buyerPersonas.length} buyer personas, and ${socialDrafts.length} social drafts.`
              : `Extracted ICP and GTM positioning from workspace context (${analysis.buyerPersonas.length} buyer personas).`,
          },
        ],
        lastExecutedAt: new Date(),
      },
    });
  }

  // Persist verified ICP fact to company knowledge base
  await prisma.companyFact
    .upsert({
      where: { companyId_key: { companyId, key: "cmo_icp_profile" } },
      create: {
        companyId,
        key: "cmo_icp_profile",
        content: `ICP: ${analysis.targetAudience} | Value Prop: ${analysis.valueProposition}`,
        kind: "VERIFIED",
        confidence: 0.9,
        knowledgeDomain: "growth",
        sourceVersion: `campaign:${campaign.id}`,
        lastVerifiedAt: new Date(),
      },
      update: {
        content: `ICP: ${analysis.targetAudience} | Value Prop: ${analysis.valueProposition}`,
        lastVerifiedAt: new Date(),
      },
    })
    .catch(() => null);

  await prisma.activityLog
    .create({
      data: {
        companyId,
        employeeId: cmo?.id || undefined,
        actorName: cmo?.name || "CMO",
        action: "CMO_ICP_ANALYZED",
        resource: campaign.name,
        status: "COMPLETED",
        details: `Analyzed ${targetUrl || company.name} and generated ICP + ${socialDrafts.length} social launch drafts.`,
      },
    })
    .catch(() => null);

  return { campaign, analysis, socialDrafts };
}

// ─── STEP 2: Plain-English Prospect Discovery, Crawling & MX Verification ────

export async function discoverAndEnrichProspects(
  companyId: string,
  input: { campaignId: string; icpQuery: string; maxLeads?: number; seedUrls?: string[] }
) {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign || String(campaign.companyId) !== String(companyId)) {
    throw new Error("Campaign not found");
  }
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  const cmo = await findCmoEmployee(companyId);
  const selfDomain = extractRootDomain(campaign.websiteUrl || company?.websiteUrl || "");
  const maxLeads = Math.max(3, Math.min(20, Number(input.maxLeads) || 8));

  await prisma.marketingCampaign.update({
    where: { id: campaign.id },
    data: { icpQuery: input.icpQuery, status: "PROSPECTING" },
  });

  // Translate plain-English ICP into 3 crisp web search queries
  let searchQueries: string[] = [input.icpQuery];
  const qLlm = await callLLM({
    preferredModel: "mistral-small-latest",
    messages: [
      {
        role: "system",
        content: "Convert a plain-English B2B prospect search into 3 concise web search queries that return real company homepages (not listicles). Return STRICT JSON: {\"queries\":[\"q1\",\"q2\",\"q3\"]}.",
      },
      { role: "user", content: `Plain-English ICP request: "${input.icpQuery}"` },
    ],
    temperature: 0.2,
    maxTokens: 250,
    jsonMode: true,
    timeoutMs: 12000,
  });
  const qParsed = qLlm.success ? extractJsonObject(qLlm.content) : null;
  if (Array.isArray(qParsed?.queries) && qParsed.queries.length > 0) {
    searchQueries = qParsed.queries.map((q: any) => String(q).trim()).filter(Boolean).slice(0, 3);
  }

  // Gather live web candidates across multiple free + optional premium sources
  const rawCandidates: WebCandidate[] = [];
  for (const seed of input.seedUrls || []) {
    const u = normalizeUrl(seed);
    if (u) rawCandidates.push({ title: extractRootDomain(u), url: u, snippet: "Founder seed target", source: "seed" });
  }

  await Promise.all(
    searchQueries.map(async (q) => {
      const [prem, ddg, hn, gh] = await Promise.all([
        searchPremiumIfConfigured(q).catch(() => []),
        searchDuckDuckGoHtml(q).catch(() => []),
        searchHackerNewsCompanies(q).catch(() => []),
        searchGithubCompanies(q).catch(() => []),
      ]);
      rawCandidates.push(...prem, ...ddg, ...hn, ...gh);
    })
  );

  // Deduplicate by root domain & filter out aggregators/social/self
  const byDomain = new Map<string, WebCandidate>();
  for (const cand of rawCandidates) {
    const dom = extractRootDomain(cand.url);
    if (!dom || dom === selfDomain || isBlockedDomain(dom)) continue;
    if (!byDomain.has(dom)) {
      byDomain.set(dom, { ...cand, url: `https://${dom}` });
    }
  }

  const candidateList = [...byDomain.values()].slice(0, Math.min(maxLeads + 6, 18));

  // Live-crawl homepages + /contact + DNS MX verification with bounded concurrency
  const enriched: Array<{
    companyName: string;
    domain: string;
    websiteUrl: string;
    description: string;
    email: string;
    emailStatus: "VERIFIED_MX" | "FOUND_ON_SITE" | "UNVERIFIED" | "NONE";
    mxProvider: string;
    linkedinUrl: string;
    xHandle: string;
    techSignals: string[];
    sourceUrl: string;
  }> = [];

  const concurrency = 4;
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, candidateList.length) }, async () => {
      while (cursor < candidateList.length && enriched.length < maxLeads) {
        const cand = candidateList[cursor++];
        try {
          const site = await crawlAndEnrichSite(cand.url, selfDomain);
          enriched.push({ ...site, sourceUrl: cand.url });
        } catch {}
      }
    })
  );

  // Score ICP fit for every enriched prospect using LLM (single batched JSON call)
  let fitMap: Record<string, { score: number; reason: string; industry?: string; contactRole?: string }> = {};
  if (enriched.length > 0) {
    const scorePrompt = `Rate each real company below (0-100) for fit against this ICP search:
ICP Query: "${input.icpQuery}"
Seller Product: ${campaign.analysis?.companySummary || company?.productDescription || company?.name}
Seller Value Prop: ${campaign.analysis?.valueProposition || ""}

COMPANIES:
${enriched.map((e, i) => `${i + 1}. domain=${e.domain} name="${e.companyName}" desc="${e.description.slice(0, 220)}" tech=[${e.techSignals.join(",")}] email=${e.email || "none"}`).join("\n")}

Return STRICT JSON:
{"scores":[{"domain":"example.com","score":85,"industry":"B2B SaaS","contactRole":"Founder / Head of Growth","reason":"1 crisp sentence why they match"}]}`;

    const scoreLlm = await callLLM({
      preferredModel: "mistral-small-latest",
      messages: [
        { role: "system", content: "You score B2B lead fit accurately based strictly on scraped descriptions. Output JSON only." },
        { role: "user", content: scorePrompt },
      ],
      temperature: 0.2,
      maxTokens: 1200,
      jsonMode: true,
      timeoutMs: 20000,
    });
    const parsedScores = scoreLlm.success ? extractJsonObject(scoreLlm.content) : null;
    if (Array.isArray(parsedScores?.scores)) {
      for (const s of parsedScores.scores) {
        if (s?.domain) {
          fitMap[String(s.domain).toLowerCase()] = {
            score: Math.max(10, Math.min(99, Number(s.score) || 65)),
            reason: String(s.reason || "").slice(0, 240),
            industry: String(s.industry || "").slice(0, 80),
            contactRole: String(s.contactRole || "Founder / Decision Maker").slice(0, 80),
          };
        }
      }
    }
  }

  // Persist deduplicated real prospects
  const savedProspects: any[] = [];
  for (const item of enriched) {
    const existing = await prisma.marketingProspect.findFirst({
      where: { companyId, campaignId: campaign.id, domain: item.domain },
    });
    const fit = fitMap[item.domain.toLowerCase()] || {
      score: item.email ? 78 : 62,
      reason: `Matched live ICP query "${input.icpQuery}" via ${item.domain}.`,
      industry: "",
      contactRole: "Founder / Decision Maker",
    };

    if (existing) {
      const updated = await prisma.marketingProspect.update({
        where: { id: existing.id },
        data: {
          companyName: item.companyName,
          description: item.description,
          email: existing.email || item.email,
          emailStatus: existing.email ? existing.emailStatus : item.emailStatus,
          mxProvider: item.mxProvider || existing.mxProvider,
          linkedinUrl: item.linkedinUrl || existing.linkedinUrl,
          xHandle: item.xHandle || existing.xHandle,
          techSignals: item.techSignals.length ? item.techSignals : existing.techSignals,
          fitScore: fit.score,
          fitReason: fit.reason,
          industry: fit.industry || existing.industry,
        },
      });
      savedProspects.push(updated);
    } else {
      const created = await prisma.marketingProspect.create({
        data: {
          companyId,
          campaignId: campaign.id,
          companyName: item.companyName,
          domain: item.domain,
          websiteUrl: item.websiteUrl,
          description: item.description,
          industry: fit.industry || "",
          contactRole: fit.contactRole || "Founder / Decision Maker",
          email: item.email,
          emailStatus: item.emailStatus,
          mxProvider: item.mxProvider,
          linkedinUrl: item.linkedinUrl,
          xHandle: item.xHandle,
          techSignals: item.techSignals,
          fitScore: fit.score,
          fitReason: fit.reason,
          outreachStatus: "ENRICHED",
          sourceUrl: item.sourceUrl,
        },
      });
      savedProspects.push(created);
    }
  }

  const verifiedCount = savedProspects.filter((p) => p.emailStatus === "VERIFIED_MX" || p.emailStatus === "FOUND_ON_SITE").length;
  await prisma.marketingCampaign.update({ where: { id: campaign.id }, data: { status: "READY" } });
  const stats = await refreshCampaignStats(companyId, campaign.id);
  await appendCampaignLog(
    campaign.id,
    "PROSPECT_DISCOVERY",
    savedProspects.length > 0 ? "OK" : "WARN",
    `Discovered & live-crawled ${savedProspects.length} companies for "${input.icpQuery}" (${verifiedCount} with verified public email + MX check).`
  );

  await prisma.activityLog
    .create({
      data: {
        companyId,
        employeeId: cmo?.id || undefined,
        actorName: cmo?.name || "CMO",
        action: "CMO_PROSPECTS_DISCOVERED",
        resource: campaign.name,
        status: "COMPLETED",
        details: `Found ${savedProspects.length} real prospects (${verifiedCount} verified emails) for ICP "${input.icpQuery}".`,
      },
    })
    .catch(() => null);

  return { prospects: savedProspects, searchQueries, stats };
}

// ─── Add & Enrich a Manual Prospect (URL or Email) ───────────────────────────

export async function addAndEnrichProspect(
  companyId: string,
  campaignId: string,
  input: { websiteUrl?: string; email?: string; companyName?: string; contactName?: string; contactRole?: string }
) {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign || String(campaign.companyId) !== String(companyId)) throw new Error("Campaign not found");

  const email = String(input.email || "").trim().toLowerCase();
  const inferredUrl =
    normalizeUrl(input.websiteUrl) || (email.includes("@") ? `https://${email.split("@")[1]}` : "");
  const domain = extractRootDomain(inferredUrl) || (email.includes("@") ? email.split("@")[1] : "");
  if (!domain) throw new Error("Provide a valid website URL or contact email");

  let crawled: any = null;
  try {
    crawled = await crawlAndEnrichSite(`https://${domain}`);
  } catch {}
  const mx = crawled ? { hasMx: Boolean(crawled.mxProvider), mxProvider: crawled.mxProvider } : await verifyDomainMx(domain);
  const finalEmail = email || crawled?.email || "";
  const emailStatus = finalEmail ? (mx.hasMx ? "VERIFIED_MX" : "FOUND_ON_SITE") : "NONE";

  const prospect = await prisma.marketingProspect.create({
    data: {
      companyId,
      campaignId,
      companyName: input.companyName || crawled?.companyName || domain,
      domain,
      websiteUrl: crawled?.websiteUrl || `https://${domain}`,
      description: crawled?.description || `Added manually (${domain})`,
      contactName: input.contactName || "",
      contactRole: input.contactRole || "Decision Maker",
      email: finalEmail,
      emailStatus,
      mxProvider: mx.mxProvider || "",
      linkedinUrl: crawled?.linkedinUrl || "",
      xHandle: crawled?.xHandle || "",
      techSignals: crawled?.techSignals || [],
      fitScore: 85,
      fitReason: "Founder-targeted account enriched live from domain.",
      outreachStatus: "ENRICHED",
      sourceUrl: `https://${domain}`,
    },
  });

  await refreshCampaignStats(companyId, campaignId);
  await appendCampaignLog(campaignId, "ADD_PROSPECT", "OK", `Added and enriched ${prospect.companyName} (${prospect.email || prospect.domain}).`);
  return prospect;
}

// ─── STEP 3: Hyper-Personalized 3-Step Cold Email Sequence Generator ─────────

export async function generatePersonalizedOutreach(
  companyId: string,
  input: { campaignId: string; prospectIds?: string[]; bookingUrl?: string; senderName?: string }
) {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign || String(campaign.companyId) !== String(companyId)) throw new Error("Campaign not found");
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  const cmo = await findCmoEmployee(companyId);

  const where: any = { companyId, campaignId: campaign.id };
  if (input.prospectIds?.length) where.id = { in: input.prospectIds };
  const prospects = await prisma.marketingProspect.findMany({ where, take: 25 });
  if (prospects.length === 0) throw new Error("No prospects in campaign yet. Run prospect discovery or add a lead first.");

  const senderName = input.senderName || cmo?.name || company?.name || "Team";
  const bookingUrl = input.bookingUrl || campaign.bookingUrl || company?.websiteUrl || "";
  const updated: any[] = [];

  for (const p of prospects.slice(0, 12)) {
    const prompt = `Write a hyper-personalized 3-step B2B cold email sequence (Explee-style: concise, human, zero spam, high reply rate).

SENDER:
- Company: ${company?.name} (${campaign.websiteUrl || company?.websiteUrl || ""})
- Sender Signature: ${senderName}
- Value Proposition: ${campaign.analysis?.valueProposition || company?.productDescription || ""}
- Booking/CTA Link: ${bookingUrl || "(ask for a quick 10-min reply)"}

PROSPECT (real live-scraped account):
- Company: ${p.companyName} (${p.domain})
- Contact: ${p.contactName || p.contactRole || "Team"}
- What they do: ${p.description}
- Tech Signals: ${(p.techSignals || []).join(", ") || "N/A"}
- Fit Reason: ${p.fitReason || ""}

Return STRICT JSON:
{
  "steps": [
    { "stepNumber": 1, "delayDays": 0, "subject": "short lowercase subject (<50 chars)", "body": "3-4 crisp sentences referencing something specific from their site, clear value, low-friction CTA" },
    { "stepNumber": 2, "delayDays": 3, "subject": "Re: same subject", "body": "2-3 sentence bump adding one concrete angle or case insight" },
    { "stepNumber": 3, "delayDays": 7, "subject": "closing the loop", "body": "2-sentence polite breakup leaving door open" }
  ]
}`;

    const llm = await callLLM({
      preferredModel: "mistral-large-latest",
      messages: [
        { role: "system", content: "You write elite B2B outbound sequences that sound like a real founder, never spam. Output strict JSON." },
        { role: "user", content: prompt },
      ],
      temperature: 0.35,
      maxTokens: 1100,
      jsonMode: true,
      timeoutMs: 22000,
    });

    const parsed = llm.success ? extractJsonObject(llm.content) : null;
    const steps =
      Array.isArray(parsed?.steps) && parsed.steps.length > 0
        ? parsed.steps.slice(0, 3).map((s: any, idx: number) => ({
            stepNumber: Number(s.stepNumber) || idx + 1,
            delayDays: Number(s.delayDays ?? idx * 3),
            subject: String(s.subject || `Quick question for ${p.companyName}`).slice(0, 140),
            body: String(s.body || "").trim(),
            status: "READY",
          }))
        : [
            {
              stepNumber: 1,
              delayDays: 0,
              subject: `quick idea for ${p.companyName}`,
              body: `Hi ${p.contactName || `${p.companyName} team`},\n\nNoticed what you're building at ${p.domain}. ${campaign.analysis?.valueProposition || company?.productDescription || ""}\n\nOpen to a quick 10-minute chat this week?${bookingUrl ? ` (${bookingUrl})` : ""}\n\nBest,\n${senderName}`,
              status: "READY",
            },
            {
              stepNumber: 2,
              delayDays: 3,
              subject: `Re: quick idea for ${p.companyName}`,
              body: `Hi ${p.contactName || "there"},\n\nFloating this back up in case it got buried. Happy to send a 2-minute walkthrough tailored to ${p.companyName}.\n\nBest,\n${senderName}`,
              status: "READY",
            },
          ];

    const saved = await prisma.marketingProspect.update({
      where: { id: p.id },
      data: {
        emailSequence: steps,
        outreachStatus: p.outreachStatus === "NEW" || p.outreachStatus === "ENRICHED" ? "SEQUENCED" : p.outreachStatus,
      },
    });
    updated.push(saved);
  }

  const stats = await refreshCampaignStats(companyId, campaign.id);
  await appendCampaignLog(
    campaign.id,
    "GENERATE_SEQUENCES",
    "OK",
    `Generated personalized 3-step cold email sequences for ${updated.length} prospect(s).`
  );
  return { prospects: updated, stats };
}

// ─── STEP 4: REAL Action Execution (Gmail, HubSpot, X, LinkedIn, Reply Scanner)

export async function executeCampaignAction(
  companyId: string,
  input: {
    campaignId: string;
    action: "draft_gmail" | "send_gmail" | "sync_hubspot" | "publish_social" | "scan_replies";
    prospectIds?: string[];
    stepNumber?: number;
    platform?: "x" | "linkedin";
    content?: string;
    bookingUrl?: string;
  }
) {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign || String(campaign.companyId) !== String(companyId)) throw new Error("Campaign not found");
  const cmo = await findCmoEmployee(companyId);
  const registry = IntegrationRegistry.getInstance();

  // ── A. LIVE SOCIAL PUBLISHING (X or LinkedIn) ──────────────────────────────
  if (input.action === "publish_social") {
    const platform = input.platform || "x";
    const conn = await getConnectedProviderToken(companyId, platform);
    if (!conn) {
      throw new Error(`${platform.toUpperCase()} is not connected. Connect ${platform.toUpperCase()} in Integrations first.`);
    }
    const provider = registry.getProvider(platform);
    if (!provider) throw new Error(`Integration provider "${platform}" not available.`);

    const existingDrafts: any[] = Array.isArray(campaign.socialDrafts) ? [...campaign.socialDrafts] : [];
    const targetDraft = existingDrafts.find((d) => d.platform === platform);
    const postText = (input.content || targetDraft?.content || "").trim();
    if (!postText) throw new Error(`No ${platform.toUpperCase()} post content provided.`);

    const toolName = platform === "x" ? "x.post_tweet" : "linkedin.publish_post";
    const toolArgs =
      platform === "x"
        ? { accessToken: conn.accessToken, text: postText }
        : { accessToken: conn.accessToken, commentary: postText };

    const res = await provider.executeTool({
      connectionId: conn.acc.id,
      toolName,
      arguments: toolArgs,
      employeeId: cmo?.id || "cmo",
      companyId,
    });

    if (!res?.success) {
      await appendCampaignLog(campaign.id, `PUBLISH_${platform.toUpperCase()}`, "ERROR", res?.error || "Publish failed");
      throw new Error(res?.error || `Failed to publish to ${platform.toUpperCase()}`);
    }

    const publishedUrl = (res.data as any)?.url || "";
    const nowIso = new Date().toISOString();
    const updatedDrafts = existingDrafts.some((d) => d.platform === platform)
      ? existingDrafts.map((d) =>
          d.platform === platform ? { ...d, content: postText, status: "PUBLISHED", publishedUrl, publishedAt: nowIso } : d
        )
      : [...existingDrafts, { platform, content: postText, status: "PUBLISHED", publishedUrl, publishedAt: nowIso }];

    await prisma.marketingCampaign.update({ where: { id: campaign.id }, data: { socialDrafts: updatedDrafts, status: "ACTIVE" } });
    await appendCampaignLog(campaign.id, `PUBLISH_${platform.toUpperCase()}`, "OK", `Published live to ${platform.toUpperCase()}${publishedUrl ? `: ${publishedUrl}` : ""}`);
    await prisma.activityLog
      .create({
        data: {
          companyId,
          employeeId: cmo?.id || undefined,
          actorName: cmo?.name || "CMO",
          action: `CMO_PUBLISHED_${platform.toUpperCase()}`,
          resource: campaign.name,
          status: "COMPLETED",
          details: `Published live post to ${platform.toUpperCase()}: "${postText.slice(0, 120)}" ${publishedUrl}`,
        },
      })
      .catch(() => null);

    return { action: input.action, platform, publishedUrl, result: res.data, socialDrafts: updatedDrafts };
  }

  // ── B. REAL GMAIL DRAFT OR LIVE SEND ───────────────────────────────────────
  if (input.action === "draft_gmail" || input.action === "send_gmail") {
    const gmailConn = await getConnectedProviderToken(companyId, "gmail");
    if (!gmailConn) {
      throw new Error("Gmail is not connected. Connect Gmail in Integrations so your CMO can create drafts and send outreach emails.");
    }
    const provider = registry.getProvider("gmail")!;
    const where: any = { companyId, campaignId: campaign.id };
    if (input.prospectIds?.length) where.id = { in: input.prospectIds };
    const prospects = await prisma.marketingProspect.findMany({ where, take: 25 });
    const eligible = prospects.filter((p: any) => p.email && Array.isArray(p.emailSequence) && p.emailSequence.length > 0);
    if (eligible.length === 0) {
      throw new Error("No selected prospects have both a verified email address and a generated email sequence.");
    }

    const stepNum = Number(input.stepNumber) || 1;
    const toolName = input.action === "send_gmail" ? "gmail.send_message" : "gmail.draft_message";
    const results: Array<{ prospectId: string; companyName: string; email: string; ok: boolean; id?: string; error?: string }> = [];
    let liveToken = gmailConn.accessToken;

    // Safety cap per batch to prevent accidental mass-blasting
    for (const p of eligible.slice(0, 10)) {
      const seq: any[] = Array.isArray(p.emailSequence) ? [...p.emailSequence] : [];
      const stepIdx = Math.max(0, seq.findIndex((s) => Number(s.stepNumber) === stepNum));
      const step = seq[stepIdx] || seq[0];
      if (!step) continue;

      const execRes = await provider.executeTool({
        connectionId: gmailConn.acc.id,
        toolName,
        arguments: {
          accessToken: liveToken,
          refreshToken: gmailConn.refreshToken,
          to: p.email,
          subject: step.subject,
          body: step.body,
        },
        employeeId: cmo?.id || "cmo",
        companyId,
      });

      if ((execRes?.data as any)?.freshToken) {
        liveToken = String((execRes.data as any).freshToken);
        await prisma.connectedAccount
          .update({ where: { id: gmailConn.acc.id }, data: { encryptedToken: encryptToken(liveToken) } })
          .catch(() => null);
      }

      if (execRes?.success) {
        const refId = (execRes.data as any)?.messageId || (execRes.data as any)?.draftId || "";
        seq[stepIdx] = {
          ...step,
          status: input.action === "send_gmail" ? "SENT" : "DRAFTED",
          ...(input.action === "send_gmail" ? { gmailMessageId: refId, sentAt: new Date().toISOString() } : { gmailDraftId: refId }),
        };
        await prisma.marketingProspect.update({
          where: { id: p.id },
          data: {
            emailSequence: seq,
            outreachStatus: input.action === "send_gmail" ? "SENT" : "DRAFTED",
          },
        });
        results.push({ prospectId: p.id, companyName: p.companyName, email: p.email, ok: true, id: refId });
      } else {
        results.push({ prospectId: p.id, companyName: p.companyName, email: p.email, ok: false, error: execRes?.error || "Gmail failed" });
      }
    }

    const succeeded = results.filter((r) => r.ok).length;
    await prisma.marketingCampaign.update({ where: { id: campaign.id }, data: { status: "ACTIVE" } });
    const stats = await refreshCampaignStats(companyId, campaign.id);
    await appendCampaignLog(
      campaign.id,
      input.action === "send_gmail" ? "GMAIL_SEND" : "GMAIL_DRAFT",
      succeeded > 0 ? "OK" : "ERROR",
      `${input.action === "send_gmail" ? "Sent" : "Drafted"} ${succeeded}/${results.length} personalized email(s) via Gmail.`
    );
    await prisma.activityLog
      .create({
        data: {
          companyId,
          employeeId: cmo?.id || undefined,
          actorName: cmo?.name || "CMO",
          action: input.action === "send_gmail" ? "CMO_OUTREACH_SENT" : "CMO_OUTREACH_DRAFTED",
          resource: campaign.name,
          status: succeeded > 0 ? "COMPLETED" : "FAILED",
          details: `${input.action === "send_gmail" ? "Sent" : "Created Gmail drafts for"} ${succeeded}/${results.length} prospect(s).`,
        },
      })
      .catch(() => null);

    return { action: input.action, succeeded, total: results.length, results, stats };
  }

  // ── C. REAL HUBSPOT CRM SYNC ───────────────────────────────────────────────
  if (input.action === "sync_hubspot") {
    const hsConn = await getConnectedProviderToken(companyId, "hubspot");
    const envFallbackToken = (process.env.HUBSPOT_PRIVATE_APP_TOKEN || process.env.HUBSPOT_ACCESS_TOKEN || "").trim();
    const token = hsConn?.accessToken || envFallbackToken;
    if (!token) {
      throw new Error("HubSpot is not connected. Connect HubSpot in Integrations to sync prospects into your CRM.");
    }
    const provider = registry.getProvider("hubspot")!;
    const where: any = { companyId, campaignId: campaign.id };
    if (input.prospectIds?.length) where.id = { in: input.prospectIds };
    const prospects = await prisma.marketingProspect.findMany({ where, take: 25 });
    const eligible = prospects.filter((p: any) => p.email && !p.hubspotContactId);
    if (eligible.length === 0) {
      return { action: input.action, succeeded: 0, total: 0, results: [], stats: await refreshCampaignStats(companyId, campaign.id) };
    }

    const results: Array<{ prospectId: string; email: string; ok: boolean; contactId?: string; error?: string }> = [];
    for (const p of eligible.slice(0, 15)) {
      const nameParts = String(p.contactName || "").trim().split(/\s+/);
      const execRes = await provider.executeTool({
        connectionId: hsConn?.acc.id || "hubspot_env",
        toolName: "hubspot.create_contact",
        arguments: {
          accessToken: token,
          email: p.email,
          firstname: nameParts[0] || p.companyName,
          lastname: nameParts.slice(1).join(" ") || "Lead",
          company: p.companyName,
        },
        employeeId: cmo?.id || "cmo",
        companyId,
      });
      if (execRes?.success) {
        const contactId = String((execRes.data as any)?.contactId || "synced");
        await prisma.marketingProspect.update({ where: { id: p.id }, data: { hubspotContactId: contactId } });
        results.push({ prospectId: p.id, email: p.email, ok: true, contactId });
      } else {
        results.push({ prospectId: p.id, email: p.email, ok: false, error: execRes?.error || "HubSpot sync failed" });
      }
    }

    const succeeded = results.filter((r) => r.ok).length;
    const stats = await refreshCampaignStats(companyId, campaign.id);
    await appendCampaignLog(campaign.id, "HUBSPOT_SYNC", succeeded > 0 ? "OK" : "WARN", `Synced ${succeeded}/${results.length} prospect(s) to HubSpot CRM.`);
    return { action: input.action, succeeded, total: results.length, results, stats };
  }

  // ── D. REAL GMAIL REPLY SCANNER + HOT LEAD BOOKING DRAFT ───────────────────
  if (input.action === "scan_replies") {
    const gmailConn = await getConnectedProviderToken(companyId, "gmail");
    if (!gmailConn) {
      throw new Error("Gmail is not connected. Connect Gmail to scan for prospect replies and book meetings.");
    }
    const provider = registry.getProvider("gmail")!;
    const prospects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId: campaign.id }, take: 50 });
    const inboxRes = await provider.executeTool({
      connectionId: gmailConn.acc.id,
      toolName: "gmail.read_message",
      arguments: { accessToken: gmailConn.accessToken, refreshToken: gmailConn.refreshToken, query: "in:inbox", maxResults: 15 },
      employeeId: cmo?.id || "cmo",
      companyId,
    });
    if (!inboxRes?.success) throw new Error(inboxRes?.error || "Could not read Gmail inbox");

    const messages: Array<{ id: string; from: string; subject: string; snippet: string; date: string }> =
      (inboxRes.data as any)?.messages || [];
    const matchedReplies: Array<{ prospectId: string; companyName: string; email: string; intent: string; snippet: string; bookingDraftId?: string }> = [];
    const bookingUrl = input.bookingUrl || campaign.bookingUrl || "";

    for (const p of prospects) {
      const hit = messages.find((m) => {
        const fromLower = String(m.from || "").toLowerCase();
        return (p.email && fromLower.includes(p.email.toLowerCase())) || (p.domain && fromLower.includes(`@${p.domain.toLowerCase()}`));
      });
      if (!hit) continue;

      const isHot = /\b(interested|call|chat|demo|meet|calendar|time|book|love to|sounds good|let's talk|sure|yes)\b/i.test(
        `${hit.subject} ${hit.snippet}`
      );
      let bookingDraftId = "";
      if (isHot && p.email) {
        const replyBody = `Hi ${p.contactName || "there"},\n\nAwesome — excited to connect!${
          bookingUrl
            ? ` You can grab any slot that works best for you here: ${bookingUrl}`
            : " What 2 times work best for you this week?"
        }\n\nBest,\n${cmo?.name || "Team"}`;
        const draftRes = await provider.executeTool({
          connectionId: gmailConn.acc.id,
          toolName: "gmail.draft_message",
          arguments: {
            accessToken: gmailConn.accessToken,
            refreshToken: gmailConn.refreshToken,
            to: p.email,
            subject: hit.subject.startsWith("Re:") ? hit.subject : `Re: ${hit.subject}`,
            body: replyBody,
          },
          employeeId: cmo?.id || "cmo",
          companyId,
        });
        if (draftRes?.success) bookingDraftId = String((draftRes.data as any)?.draftId || "");
      }

      await prisma.marketingProspect.update({
        where: { id: p.id },
        data: {
          outreachStatus: isHot ? "REPLIED_HOT" : "REPLIED",
          lastReplySnippet: hit.snippet.slice(0, 300),
          lastReplyAt: new Date(),
        },
      });
      matchedReplies.push({
        prospectId: p.id,
        companyName: p.companyName,
        email: p.email,
        intent: isHot ? "HOT_LEAD" : "REPLIED",
        snippet: hit.snippet,
        bookingDraftId: bookingDraftId || undefined,
      });
    }

    const stats = await refreshCampaignStats(companyId, campaign.id);
    await appendCampaignLog(
      campaign.id,
      "SCAN_REPLIES",
      "OK",
      `Scanned ${messages.length} inbox messages; matched ${matchedReplies.length} prospect replies (${matchedReplies.filter((r) => r.intent === "HOT_LEAD").length} hot leads).`
    );
    return { action: input.action, scannedMessages: messages.length, matchedReplies, stats };
  }

  throw new Error(`Unsupported campaign action: ${input.action}`);
}

// ─── FULL EXPLEE-STYLE AUTOPILOT RUNNER ──────────────────────────────────────

export async function runCmoAutopilot(
  companyId: string,
  input: {
    websiteUrl?: string;
    icpQuery?: string;
    bookingUrl?: string;
    maxLeads?: number;
    autoDraftGmail?: boolean;
    autoSyncHubspot?: boolean;
    seedUrls?: string[];
  }
) {
  // 1. Analyze domain & ICP
  const { campaign, analysis, socialDrafts } = await analyzeWebsiteAndICP(companyId, {
    websiteUrl: input.websiteUrl,
    bookingUrl: input.bookingUrl,
  });

  // 2. Discover & verify real prospects
  const query = (input.icpQuery || analysis.suggestedIcpQueries?.[0] || "B2B SaaS startups").trim();
  const discovery = await discoverAndEnrichProspects(companyId, {
    campaignId: campaign.id,
    icpQuery: query,
    maxLeads: input.maxLeads || 8,
    seedUrls: input.seedUrls,
  });

  // 3. Generate hyper-personalized 3-step sequences
  let sequences: any = { prospects: [] };
  if (discovery.prospects.length > 0) {
    sequences = await generatePersonalizedOutreach(companyId, {
      campaignId: campaign.id,
      bookingUrl: input.bookingUrl,
    });
  }

  // 4. Optional live Gmail drafts & HubSpot sync when connected
  let gmailSummary: any = null;
  let hubspotSummary: any = null;
  if (input.autoDraftGmail !== false && discovery.prospects.some((p: any) => p.email)) {
    try {
      gmailSummary = await executeCampaignAction(companyId, { campaignId: campaign.id, action: "draft_gmail" });
    } catch (err: any) {
      await appendCampaignLog(campaign.id, "GMAIL_DRAFT", "WARN", err?.message || "Gmail not connected — skipped auto-drafting.");
    }
  }
  if (input.autoSyncHubspot !== false && discovery.prospects.some((p: any) => p.email)) {
    try {
      hubspotSummary = await executeCampaignAction(companyId, { campaignId: campaign.id, action: "sync_hubspot" });
    } catch (err: any) {
      await appendCampaignLog(campaign.id, "HUBSPOT_SYNC", "WARN", err?.message || "HubSpot not connected — skipped CRM sync.");
    }
  }

  const freshCampaign = await prisma.marketingCampaign.findUnique({ where: { id: campaign.id } });
  const freshProspects = await prisma.marketingProspect.findMany({ where: { companyId, campaignId: campaign.id }, take: 50 });

  return {
    campaign: freshCampaign || campaign,
    prospects: freshProspects,
    socialDrafts,
    gmailSummary,
    hubspotSummary,
  };
}

export async function getMarketingWorkspaceOverview(companyId: string) {
  const [company, campaigns, connected, cmo] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.marketingCampaign.findMany({ where: { companyId }, take: 20, orderBy: { updatedAt: "desc" } }),
    prisma.connectedAccount.findMany({ where: { companyId, status: "CONNECTED" } }),
    findCmoEmployee(companyId),
  ]);

  const activeCampaign = campaigns[0] || null;
  const prospects = activeCampaign
    ? await prisma.marketingProspect.findMany({ where: { companyId, campaignId: activeCampaign.id }, take: 100 })
    : [];

  const connectedProviders = [...new Set((connected || []).map((c: any) => normalizeProviderId(String(c.provider || ""))))];

  return {
    company: company
      ? { id: company.id, name: company.name, websiteUrl: company.websiteUrl || "", productDescription: company.productDescription || "" }
      : null,
    cmo: cmo ? { id: cmo.id, name: cmo.name, role: cmo.role, status: cmo.status } : null,
    connectedChannels: {
      gmail: connectedProviders.includes("gmail"),
      hubspot: connectedProviders.includes("hubspot") || Boolean(process.env.HUBSPOT_PRIVATE_APP_TOKEN),
      x: connectedProviders.includes("x"),
      linkedin: connectedProviders.includes("linkedin"),
      calendar: connectedProviders.includes("calendar") || connectedProviders.includes("google_calendar"),
      slack: connectedProviders.includes("slack"),
    },
    campaigns,
    activeCampaign,
    prospects,
  };
}
