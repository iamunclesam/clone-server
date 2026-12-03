/**
 * Lloura Pluggable Discovery & Enrichment Provider Adapters + Caching + Usage Ledger
 *
 * Baseline free/open providers:
 *   - OpenStreetMap Overpass API + Nominatim (structured local business discovery at scale — e.g. 50-100 restaurants in Lagos!)
 *   - Built-in Crawlee-style multi-page website crawler & real website problem auditor
 *   - Hacker News Algolia + GitHub public search APIs
 *
 * Optional paid/self-hosted adapters (automatically activated when env vars are set):
 *   - Tavily (`TAVILY_API_KEY`)
 *   - Serper Google (`SERPER_API_KEY`) / Brave (`BRAVE_SEARCH_API_KEY`)
 *   - Crawl4AI (`CRAWL4AI_URL` + optional `CRAWL4AI_API_TOKEN`)
 *   - Apify (`APIFY_API_TOKEN` + optional `APIFY_SOCIAL_ACTOR_ID`)
 *   - Explee API (`EXPLEE_API_KEY`)
 */

import crypto from "crypto";
import { prisma } from "@clone/database";
import { normalizeWebsiteUrl, RealLocalBusinessHit } from "./web-intel.service";

const USER_AGENT = "LlouraDiscoveryEngine/1.0 (+https://getclone.vercel.app)";

// ─── Caching & Usage Ledger (Essential Engineering Safeguards) ───────────────

export function makeCacheKey(provider: string, rawKey: string): string {
  return `${provider}:${crypto.createHash("sha256").update(rawKey.toLowerCase().trim()).digest("hex").slice(0, 32)}`;
}

export async function getCachedProviderResult<T>(provider: string, rawKey: string): Promise<T | null> {
  try {
    const entry = await prisma.searchCache.findUnique({ where: { cacheKey: makeCacheKey(provider, rawKey) } });
    return entry?.payload ?? null;
  } catch {
    return null;
  }
}

export async function setCachedProviderResult(provider: string, rawKey: string, payload: any, ttlMinutes = 360) {
  try {
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
    await prisma.searchCache.upsert({
      where: { cacheKey: makeCacheKey(provider, rawKey) },
      create: { cacheKey: makeCacheKey(provider, rawKey), provider, payload, expiresAt },
      update: { payload, expiresAt },
    });
  } catch {
    // Cache write failure is non-fatal
  }
}

export async function recordProviderUsage(
  companyId: string,
  input: {
    provider: string;
    operation: string;
    units?: number;
    estimatedCostUsd?: number;
    cached?: boolean;
    durationMs?: number;
    metadata?: Record<string, any>;
  }
) {
  try {
    await prisma.usageLedger.create({
      data: {
        companyId,
        provider: input.provider,
        operation: input.operation,
        units: input.units ?? 1,
        estimatedCostUsd: input.estimatedCostUsd ?? 0,
        cached: Boolean(input.cached),
        durationMs: input.durationMs ?? 0,
        metadata: input.metadata || {},
      },
    });
  } catch {
    // Non-fatal logging
  }
}

export async function getCompanyUsageSummary(companyId: string) {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const logs = (await prisma.usageLedger.findMany({
    where: { companyId, createdAt: { gte: startOfMonth } },
    take: 500,
  })) || [];

  const byProvider: Record<string, { calls: number; cachedHits: number; estimatedCostUsd: number }> = {};
  let totalCalls = 0;
  let totalCached = 0;
  let totalCostUsd = 0;

  for (const row of logs) {
    const p = String(row.provider || "unknown");
    if (!byProvider[p]) byProvider[p] = { calls: 0, cachedHits: 0, estimatedCostUsd: 0 };
    byProvider[p].calls += Number(row.units || 1);
    if (row.cached) {
      byProvider[p].cachedHits += 1;
      totalCached += 1;
    }
    byProvider[p].estimatedCostUsd += Number(row.estimatedCostUsd || 0);
    totalCalls += Number(row.units || 1);
    totalCostUsd += Number(row.estimatedCostUsd || 0);
  }

  return {
    month: startOfMonth.toISOString().slice(0, 7),
    totalCalls,
    totalCached,
    estimatedCostUsd: Math.round(totalCostUsd * 10000) / 10000,
    configuredProviders: {
      overpass: true,
      openstreetmap: true,
      tavily: Boolean(process.env.TAVILY_API_KEY?.trim()),
      serper: Boolean(process.env.SERPER_API_KEY?.trim()),
      brave: Boolean(process.env.BRAVE_SEARCH_API_KEY?.trim()),
      crawl4ai: Boolean(process.env.CRAWL4AI_URL?.trim()),
      apify: Boolean(process.env.APIFY_API_TOKEN?.trim()),
      explee: Boolean(process.env.EXPLEE_API_KEY?.trim()),
      youtube: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
    },
    byProvider,
  };
}

// ─── 1. OpenStreetMap Overpass API Adapter (High-Volume Local Business Discovery)

const OSM_CATEGORY_MAP: Array<{ pattern: RegExp; osmFilter: string; label: string }> = [
  { pattern: /restaurant|dining|eatery|bistro|food|kitchen/i, osmFilter: '["amenity"="restaurant"]', label: "restaurant" },
  { pattern: /cafe|coffee|roast|bakery|tea/i, osmFilter: '["amenity"~"cafe|bakery"]', label: "cafe" },
  { pattern: /dentist|dental|orthodont/i, osmFilter: '["amenity"="dentist"]', label: "dental clinic" },
  { pattern: /clinic|doctor|medical|hospital|health|physio|chiro/i, osmFilter: '["amenity"~"clinic|doctors|hospital"]', label: "clinic" },
  { pattern: /salon|barber|spa|beauty|hair|nail/i, osmFilter: '["shop"~"hairdresser|beauty|massage"]', label: "salon / spa" },
  { pattern: /gym|fitness|yoga|pilates|crossfit/i, osmFilter: '["leisure"~"fitness_centre|sports_centre"]', label: "fitness centre" },
  { pattern: /hotel|lodge|resort|hostel|inn/i, osmFilter: '["tourism"~"hotel|guest_house|motel"]', label: "hotel" },
  { pattern: /lawyer|legal|attorney|law firm/i, osmFilter: '["office"="lawyer"]', label: "law firm" },
  { pattern: /accountant|accounting|tax|audit|finance/i, osmFilter: '["office"~"accountant|financial|tax_advisor"]', label: "accounting firm" },
  { pattern: /real estate|realtor|property|estate agent/i, osmFilter: '["office"="estate_agent"]', label: "real estate agency" },
  { pattern: /agency|marketing|software|tech|consulting|company/i, osmFilter: '["office"~"company|it|advertising_agency|consulting"]', label: "business office" },
  { pattern: /shop|store|boutique|retail|fashion|clothing/i, osmFilter: '["shop"]', label: "retail shop" },
  { pattern: /auto|mechanic|car repair|garage/i, osmFilter: '["shop"~"car_repair|car"]', label: "auto service" },
  { pattern: /pharmacy|chemist/i, osmFilter: '["amenity"="pharmacy"]', label: "pharmacy" },
  { pattern: /bar|pub|club|lounge/i, osmFilter: '["amenity"~"bar|pub|nightclub"]', label: "bar / lounge" },
];

export async function searchOverpassLocalBusinesses(
  companyId: string,
  businessType: string,
  location: string,
  limit = 40
): Promise<RealLocalBusinessHit[]> {
  if (!location.trim()) return [];

  const cacheKey = `${businessType}|${location}|${limit}`;
  const cached = await getCachedProviderResult<RealLocalBusinessHit[]>("overpass", cacheKey);
  if (cached) {
    await recordProviderUsage(companyId, { provider: "overpass", operation: "local_search", cached: true, estimatedCostUsd: 0 });
    return cached;
  }

  const started = Date.now();
  try {
    // 1. Geocode the target city/region bounding box via Nominatim
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(location)}`,
      { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(6500) }
    );
    if (!geoRes.ok) return [];
    const geoJson: any[] = await geoRes.json();
    const bbox = geoJson?.[0]?.boundingbox;
    if (!Array.isArray(bbox) || bbox.length !== 4) return [];

    // Clamp overly large bounding boxes (max ~0.6 deg span around city center) so Overpass responds fast
    let [south, north, west, east] = bbox.map(Number);
    const centerLat = (south + north) / 2;
    const centerLon = (west + east) / 2;
    if (north - south > 0.6) {
      south = centerLat - 0.28;
      north = centerLat + 0.28;
    }
    if (east - west > 0.6) {
      west = centerLon - 0.28;
      east = centerLon + 0.28;
    }

    const matched = OSM_CATEGORY_MAP.find((c) => c.pattern.test(businessType)) || {
      osmFilter: '["name"]["website"]',
      label: businessType || "business",
    };

    const maxNodes = Math.min(100, Math.max(15, limit));
    const overpassQuery = `[out:json][timeout:12];(node${matched.osmFilter}["name"](${south},${west},${north},${east});way${matched.osmFilter}["name"](${south},${west},${north},${east}););out center tags ${maxNodes};`;

    const overRes = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: AbortSignal.timeout(13000),
    });
    if (!overRes.ok) return [];

    const data: any = await overRes.json();
    const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];

    const out: RealLocalBusinessHit[] = [];
    const seen = new Set<string>();
    for (const el of elements) {
      const tags = el.tags || {};
      const name = String(tags.name || "").trim();
      if (!name || name.length < 2) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const rawWeb = tags.website || tags["contact:website"] || tags.url || "";
      const websiteUrl = rawWeb ? normalizeWebsiteUrl(rawWeb) : "";
      const phone = String(tags.phone || tags["contact:phone"] || "").trim();
      const email = String(tags.email || tags["contact:email"] || "").trim().toLowerCase();

      const addrParts = [tags["addr:street"], tags["addr:suburb"], tags["addr:city"] || location].filter(Boolean);
      const locStr = addrParts.join(", ") || location;

      const socialProfiles: RealLocalBusinessHit["socialProfiles"] = {};
      const ig = tags["contact:instagram"] || tags.instagram;
      if (ig) socialProfiles.instagram = /^https?:\/\//i.test(ig) ? ig : `https://instagram.com/${String(ig).replace(/^@/, "")}`;
      const fb = tags["contact:facebook"] || tags.facebook;
      if (fb) socialProfiles.facebook = /^https?:\/\//i.test(fb) ? fb : `https://facebook.com/${String(fb).replace(/^@/, "")}`;
      const tw = tags["contact:twitter"] || tags.twitter;
      if (tw) socialProfiles.x = /^https?:\/\//i.test(tw) ? tw : `https://x.com/${String(tw).replace(/^@/, "")}`;
      if (tags["contact:linkedin"]) socialProfiles.linkedin = String(tags["contact:linkedin"]);
      if (tags["contact:youtube"]) socialProfiles.youtube = String(tags["contact:youtube"]);

      out.push({
        name,
        location: locStr,
        websiteUrl,
        phone,
        email,
        socialProfiles,
        sourceUrl: `https://www.openstreetmap.org/${el.type || "node"}/${el.id}`,
        category: matched.label,
      });
    }

    // Prioritize real businesses that have website, phone, email, or social links first
    out.sort((a, b) => {
      const scoreA = (a.websiteUrl ? 3 : 0) + (a.email ? 3 : 0) + (a.phone ? 2 : 0) + Object.keys(a.socialProfiles).length * 2;
      const scoreB = (b.websiteUrl ? 3 : 0) + (b.email ? 3 : 0) + (b.phone ? 2 : 0) + Object.keys(b.socialProfiles).length * 2;
      return scoreB - scoreA;
    });

    await setCachedProviderResult("overpass", cacheKey, out, 360);
    await recordProviderUsage(companyId, {
      provider: "overpass",
      operation: "local_search",
      units: 1,
      estimatedCostUsd: 0,
      durationMs: Date.now() - started,
      metadata: { location, count: out.length },
    });
    return out;
  } catch {
    return [];
  }
}

// ─── 2. Real Website Audit & Business Problem Detection (+ Optional Crawl4AI) ─

export interface WebsiteAuditResult {
  reachable: boolean;
  html: string;
  markdown: string;
  problems: string[];
  auditSummary: string;
  hasOnlineOrderingOrBooking: boolean;
}

export async function crawlAndAuditWebsite(
  companyId: string,
  websiteUrl: string,
  queryContext = ""
): Promise<WebsiteAuditResult> {
  const normalized = normalizeWebsiteUrl(websiteUrl);
  if (!normalized) {
    return {
      reachable: false,
      html: "",
      markdown: "",
      problems: ["No official website listed"],
      auditSummary: "No public website detected.",
      hasOnlineOrderingOrBooking: false,
    };
  }

  // Optional Crawl4AI structured extractor if configured
  const crawl4aiUrl = (process.env.CRAWL4AI_URL || "").trim().replace(/\/+$/, "");
  let html = "";
  let markdown = "";
  let reachable = false;
  let finalUrl = normalized;

  if (crawl4aiUrl) {
    const started = Date.now();
    try {
      const token = (process.env.CRAWL4AI_API_TOKEN || "").trim();
      const res = await fetch(`${crawl4aiUrl}/crawl`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ urls: [normalized] }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data: any = await res.json();
        const first = Array.isArray(data?.results) ? data.results[0] : data;
        html = String(first?.html || first?.cleaned_html || "").slice(0, 150_000);
        markdown = String(first?.markdown || "").slice(0, 12_000);
        reachable = Boolean(html || markdown);
        await recordProviderUsage(companyId, {
          provider: "crawl4ai",
          operation: "crawl_site",
          durationMs: Date.now() - started,
        });
      }
    } catch {
      // Fall back cleanly to built-in crawler
    }
  }

  if (!reachable) {
    try {
      const res = await fetch(normalized, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
        signal: AbortSignal.timeout(5500),
      });
      if (res.ok) {
        html = (await res.text()).slice(0, 150_000);
        finalUrl = res.url || normalized;
        reachable = Boolean(html);
      }
    } catch {
      reachable = false;
    }
  }

  if (!reachable) {
    return {
      reachable: false,
      html: "",
      markdown: "",
      problems: ["Website unreachable or timed out during audit"],
      auditSummary: "Website could not be reached — possible downtime or misconfigured hosting.",
      hasOnlineOrderingOrBooking: false,
    };
  }

  const problems: string[] = [];
  const lowerHtml = html.toLowerCase();

  // 1. SSL / HTTPS check
  if (finalUrl.startsWith("http://")) {
    problems.push("Not using HTTPS / SSL security");
  }

  // 2. Mobile responsiveness check
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
    problems.push("Missing mobile viewport tag (likely poor mobile experience)");
  }

  // 3. SEO meta description check
  if (!/<meta[^>]+name=["']description["']/i.test(html)) {
    problems.push("Missing SEO meta description");
  }

  // 4. Outdated copyright year detection (e.g. © 2017–2023)
  const copyMatch = html.match(/(?:©|&copy;|copyright)\s*(20\d{2})/i);
  if (copyMatch) {
    const year = Number(copyMatch[1]);
    if (year >= 2010 && year <= 2023) {
      problems.push(`Outdated website footer copyright (${year})`);
    }
  }

  // 5. Online ordering / booking / checkout detection
  const hasOrderOrBooking =
    /order online|online order|add to cart|checkout|book now|book online|schedule|calendly|toasttab|squareup|ubereats|doordash|deliveroo|chowdeck|glovo|opentable|shopify|woocommerce|stripe/i.test(
      lowerHtml
    );
  const queryWantsOrdering = /order|booking|appointment|restaurant|food|clinic|dentist|salon|shop|ecommerce/i.test(queryContext);
  if (!hasOrderOrBooking && queryWantsOrdering) {
    problems.push("No online ordering or booking flow detected on homepage");
  }

  // 6. Lead capture form check
  if (!/<form\b/i.test(html) && !/mailto:/i.test(lowerHtml)) {
    problems.push("No visible lead capture form or direct email link on homepage");
  }

  const auditSummary =
    problems.length > 0
      ? `Detected ${problems.length} improvement opportunity(s): ${problems.slice(0, 3).join("; ")}.`
      : "Modern, reachable website with HTTPS and mobile viewport configured.";

  return {
    reachable: true,
    html,
    markdown,
    problems,
    auditSummary,
    hasOnlineOrderingOrBooking: hasOrderOrBooking,
  };
}

// ─── 3. Optional Apify Public Social Adapter & Explee B2B Enrichment Adapter ─

export async function runApifySocialSearch(
  companyId: string,
  query: string,
  location: string
): Promise<Array<{ name: string; url: string; platform: "instagram" | "linkedin" | "tiktok"; snippet: string }>> {
  const token = (process.env.APIFY_API_TOKEN || "").trim();
  const actorId = (process.env.APIFY_SOCIAL_ACTOR_ID || "").trim();
  if (!token || !actorId) return [];

  const started = Date.now();
  try {
    const res = await fetch(
      `https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&limit=10`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ search: `${query} ${location}`.trim(), resultsLimit: 10 }),
        signal: AbortSignal.timeout(15000),
      }
    );
    if (!res.ok) return [];
    const items: any[] = await res.json();
    await recordProviderUsage(companyId, {
      provider: "apify",
      operation: "social_actor",
      units: items.length || 1,
      estimatedCostUsd: 0.02,
      durationMs: Date.now() - started,
    });
    return (Array.isArray(items) ? items : [])
      .filter((it) => it?.url && (it?.name || it?.username || it?.title))
      .map((it) => ({
        name: String(it.fullName || it.name || it.title || it.username),
        url: String(it.url),
        platform: /linkedin/i.test(String(it.url)) ? "linkedin" : /tiktok/i.test(String(it.url)) ? "tiktok" : "instagram",
        snippet: String(it.biography || it.description || it.snippet || "").slice(0, 260),
      }));
  } catch {
    return [];
  }
}

export async function enrichWithExpleeApi(
  companyId: string,
  domain: string
): Promise<{ contactName?: string; contactRole?: string; email?: string; linkedinUrl?: string } | null> {
  const apiKey = (process.env.EXPLEE_API_KEY || "").trim();
  if (!apiKey || !domain) return null;
  const started = Date.now();
  try {
    const res = await fetch(`https://api.explee.com/v1/enrich?domain=${encodeURIComponent(domain)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    await recordProviderUsage(companyId, {
      provider: "explee",
      operation: "b2b_enrich",
      units: 1,
      estimatedCostUsd: 0.03,
      durationMs: Date.now() - started,
    });
    return {
      contactName: data?.contact?.name || data?.person?.name,
      contactRole: data?.contact?.title || data?.person?.title,
      email: data?.contact?.email || data?.email,
      linkedinUrl: data?.contact?.linkedinUrl || data?.company?.linkedinUrl,
    };
  } catch {
    return null;
  }
}
