/**
 * Lloura Live Internet Intelligence Scraper
 *
 * Performs genuine, multi-source public web research across:
 *   1. Multi-page company website crawling (homepage + /about, /pricing, /product, /contact)
 *   2. Public web search engines (Bing RSS + DuckDuckGo HTML snippets)
 *   3. Public LinkedIn company pages & decision-maker profiles (via indexed search)
 *   4. Public X / Twitter accounts, founder profiles, and announcements (via indexed search)
 *   5. Live competitor discovery across the open web
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
  source: "serper" | "brave" | "tavily" | "exa" | "bing" | "yahoo" | "duckduckgo" | "osm" | "github" | "reddit" | "hackernews";
}

export interface RealLocalBusinessHit {
  name: string;
  location: string;
  websiteUrl: string;
  phone: string;
  email: string;
  socialProfiles: Partial<Record<"linkedin" | "instagram" | "facebook" | "x" | "tiktok" | "youtube", string>>;
  sourceUrl: string;
  category: string;
}

export interface DecisionMakerHit {
  name: string;
  role: string;
  linkedinUrl: string;
  snippet: string;
}

export interface DeepWebsiteIntel {
  normalizedUrl: string;
  domain: string;
  pagesCrawled: string[];
  title: string;
  description: string;
  headings: string[];
  combinedText: string;
  emails: string[];
  linkedinCompanyUrl: string;
  xHandle: string;
  xProfileUrl: string;
  ok: boolean;
}

export interface MultiSourceCompanyIntel {
  website: DeepWebsiteIntel;
  linkedin: {
    companyUrl: string;
    summary: string;
    people: DecisionMakerHit[];
    hits: WebSearchHit[];
  };
  twitter: {
    handle: string;
    profileUrl: string;
    summary: string;
    hits: WebSearchHit[];
  };
  webMentions: WebSearchHit[];
  sourcesScraped: string[];
}

export function normalizeWebsiteUrl(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function extractDomainName(url: string): string {
  try {
    return new URL(normalizeWebsiteUrl(url)).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return String(url || "")
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split("/")[0]
      .toLowerCase();
  }
}

function decodeHtmlEntities(s: string): string {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function safeFetch(url: string, timeoutMs = 7000, maxBytes = 160_000): Promise<{ ok: boolean; text: string; finalUrl: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, text: "", finalUrl: res.url || url };
    const text = (await res.text()).slice(0, maxBytes);
    return { ok: true, text, finalUrl: res.url || url };
  } catch {
    return { ok: false, text: "", finalUrl: url };
  } finally {
    clearTimeout(timer);
  }
}

// ─── 1. Live Multi-Provider Real Public Web Search ───────────────────────────

async function searchSerperGoogle(query: string, limit = 10): Promise<WebSearchHit[]> {
  const key = (process.env.SERPER_API_KEY || "").trim();
  if (!key) return [];
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({ q: query, num: limit }),
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) return [];
    const data: any = await res.json();
    const organic: any[] = Array.isArray(data?.organic) ? data.organic : [];
    return organic
      .filter((o) => o?.link && o?.title)
      .slice(0, limit)
      .map((o) => ({
        title: String(o.title),
        url: String(o.link),
        snippet: String(o.snippet || ""),
        source: "serper",
      }));
  } catch {
    return [];
  }
}

async function searchBraveApi(query: string, limit = 10): Promise<WebSearchHit[]> {
  const key = (process.env.BRAVE_SEARCH_API_KEY || "").trim();
  if (!key) return [];
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${limit}`, {
      headers: { "X-Subscription-Token": key, Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) return [];
    const data: any = await res.json();
    const results: any[] = Array.isArray(data?.web?.results) ? data.web.results : [];
    return results
      .filter((r) => r?.url && r?.title)
      .slice(0, limit)
      .map((r) => ({
        title: String(r.title),
        url: String(r.url),
        snippet: String(r.description || ""),
        source: "brave",
      }));
  } catch {
    return [];
  }
}

async function searchTavilyApi(query: string, limit = 10): Promise<WebSearchHit[]> {
  const key = (process.env.TAVILY_API_KEY || "").trim();
  if (!key) return [];
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7500);
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: key, query, max_results: limit, search_depth: "basic" }),
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) return [];
    const data: any = await res.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];
    return results
      .filter((r) => r?.url && r?.title)
      .slice(0, limit)
      .map((r) => ({
        title: String(r.title),
        url: String(r.url),
        snippet: String(r.content || "").slice(0, 320),
        source: "tavily",
      }));
  } catch {
    return [];
  }
}

async function searchBingRss(query: string, limit = 10): Promise<WebSearchHit[]> {
  const url = `https://www.bing.com/search?format=rss&q=${encodeURIComponent(query)}`;
  const res = await safeFetch(url, 6500, 140_000);
  if (!res.ok || !res.text) return [];

  // Enforce site: domain constraints if the query explicitly asked for specific platform domains
  const siteConstraints = [...query.matchAll(/site:([a-zA-Z0-9.-]+)/gi)].map((m) => m[1].toLowerCase().replace(/^www\./, ""));

  const hits: WebSearchHit[] = [];
  for (const m of res.text.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
    const descM = block.match(/<description>([\s\S]*?)<\/description>/i);
    const title = decodeHtmlEntities(titleM?.[1] || "");
    const link = decodeHtmlEntities(linkM?.[1] || "");
    const snippet = decodeHtmlEntities(descM?.[1] || "");
    if (!title || !/^https?:\/\//i.test(link)) continue;
    if (siteConstraints.length > 0) {
      const lowerLink = link.toLowerCase();
      if (!siteConstraints.some((dom) => lowerLink.includes(dom))) continue;
    }
    hits.push({ title, url: link, snippet, source: "bing" });
    if (hits.length >= limit) break;
  }
  return hits;
}

async function searchDuckDuckGoLite(query: string, limit = 10): Promise<WebSearchHit[]> {
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`;
  const res = await safeFetch(url, 6500, 160_000);
  if (!res.ok || !res.text) return [];
  const hits: WebSearchHit[] = [];
  for (const m of res.text.matchAll(/<a[^>]+class=['"]result-link['"][^>]+href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi)) {
    let href = m[1];
    const uddg = href.match(/uddg=([^&]+)/);
    if (uddg) {
      try {
        href = decodeURIComponent(uddg[1]);
      } catch {}
    }
    const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, " "));
    if (title && /^https?:\/\//i.test(href)) {
      hits.push({ title, url: href, snippet: "", source: "duckduckgo" });
    }
    if (hits.length >= limit) break;
  }
  return hits;
}

async function searchDuckDuckGo(query: string, limit = 10): Promise<WebSearchHit[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await safeFetch(url, 6500, 180_000);
  if (!res.ok || !res.text) return [];
  const hits: WebSearchHit[] = [];
  const blocks = res.text.split(/class="result\s+/i).slice(1);
  for (const block of blocks) {
    const linkM = block.match(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkM) continue;
    let href = linkM[1];
    const uddg = href.match(/uddg=([^&]+)/);
    if (uddg) {
      try {
        href = decodeURIComponent(uddg[1]);
      } catch {}
    }
    const title = decodeHtmlEntities(linkM[2].replace(/<[^>]+>/g, " "));
    const snipM = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/i);
    const snippet = decodeHtmlEntities((snipM?.[1] || "").replace(/<[^>]+>/g, " "));
    if (title && /^https?:\/\//i.test(href)) {
      hits.push({ title, url: href, snippet, source: "duckduckgo" });
    }
    if (hits.length >= limit) break;
  }
  return hits;
}

export async function searchLiveWeb(query: string, limit = 10): Promise<WebSearchHit[]> {
  // 1. Prefer legitimate search APIs first when configured (100% reliable on cloud servers)
  const [serper, brave, tavily] = await Promise.all([
    searchSerperGoogle(query, limit),
    searchBraveApi(query, limit),
    searchTavilyApi(query, limit),
  ]);
  const apiHits = [...serper, ...brave, ...tavily];

  // 2. Also query free public search feeds if API hits are fewer than requested
  let openHits: WebSearchHit[] = [];
  if (apiHits.length < Math.min(4, limit)) {
    const [bing, ddg, ddgLite] = await Promise.all([
      searchBingRss(query, limit),
      searchDuckDuckGo(query, limit),
      searchDuckDuckGoLite(query, limit),
    ]);
    openHits = [...bing, ...ddg, ...ddgLite];
  }

  const seen = new Set<string>();
  const merged: WebSearchHit[] = [];
  for (const h of [...apiHits, ...openHits]) {
    const key = h.url.replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(h);
    if (merged.length >= limit) break;
  }
  return merged;
}

/** 100% REAL, zero-key global local business directory via OpenStreetMap Nominatim (never blocks cloud servers) */
export async function searchRealLocalBusinessesOSM(query: string, location?: string, limit = 10): Promise<RealLocalBusinessHit[]> {
  const q = [query, location].filter(Boolean).join(" ").trim();
  if (!q) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&limit=${Math.min(15, limit)}&q=${encodeURIComponent(q)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, {
      headers: {
        "User-Agent": "LlouraLeadDiscovery/1.0 (https://getclone.vercel.app)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) return [];
    const items: any[] = await res.json();
    if (!Array.isArray(items)) return [];

    const out: RealLocalBusinessHit[] = [];
    for (const it of items) {
      const name = String(it.name || it.display_name?.split(",")[0] || "").trim();
      if (!name || name.length < 2) continue;
      // Skip pure administrative boundaries (cities/states/countries) — keep real POIs/businesses
      if (it.class === "boundary" || it.class === "place") continue;

      const tags = it.extratags || {};
      const addr = it.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || "";
      const state = addr.state || "";
      const country = addr.country || "";
      const locStr = [city, state, country].filter(Boolean).join(", ");

      const rawWeb = tags.website || tags["contact:website"] || tags.url || "";
      const websiteUrl = rawWeb ? normalizeWebsiteUrl(rawWeb) : "";
      const phone = String(tags.phone || tags["contact:phone"] || "").trim();
      const email = String(tags.email || tags["contact:email"] || "").trim().toLowerCase();

      const socialProfiles: RealLocalBusinessHit["socialProfiles"] = {};
      if (tags["contact:instagram"] || tags.instagram) {
        const ig = String(tags["contact:instagram"] || tags.instagram).trim();
        socialProfiles.instagram = /^https?:\/\//i.test(ig) ? ig : `https://instagram.com/${ig.replace(/^@/, "")}`;
      }
      if (tags["contact:facebook"] || tags.facebook) {
        const fb = String(tags["contact:facebook"] || tags.facebook).trim();
        socialProfiles.facebook = /^https?:\/\//i.test(fb) ? fb : `https://facebook.com/${fb.replace(/^@/, "")}`;
      }
      if (tags["contact:twitter"] || tags.twitter) {
        const tw = String(tags["contact:twitter"] || tags.twitter).trim();
        socialProfiles.x = /^https?:\/\//i.test(tw) ? tw : `https://x.com/${tw.replace(/^@/, "")}`;
      }
      if (tags["contact:linkedin"]) {
        socialProfiles.linkedin = String(tags["contact:linkedin"]).trim();
      }
      if (tags["contact:youtube"]) {
        socialProfiles.youtube = String(tags["contact:youtube"]).trim();
      }

      const osmType = it.osm_type === "way" ? "way" : it.osm_type === "relation" ? "relation" : "node";
      out.push({
        name,
        location: locStr,
        websiteUrl,
        phone,
        email,
        socialProfiles,
        sourceUrl: `https://www.openstreetmap.org/${osmType}/${it.osm_id}`,
        category: String(it.type || it.class || "business").replace(/_/g, " "),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** 100% REAL cloud-friendly startup & tech company search via Hacker News Algolia API */
export async function searchRealTechCompaniesHN(query: string, limit = 8): Promise<WebSearchHit[]> {
  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`;
    const res = await safeFetch(url, 6000, 120_000);
    if (!res.ok || !res.text) return [];
    const data = JSON.parse(res.text);
    const hits: any[] = Array.isArray(data?.hits) ? data.hits : [];
    return hits
      .filter((h) => h?.url && /^https?:\/\//i.test(h.url))
      .map((h) => ({
        title: String(h.title || "").replace(/^Show HN:\s*/i, "").trim(),
        url: String(h.url),
        snippet: String(h.title || "").slice(0, 240),
        source: "hackernews" as const,
      }));
  } catch {
    return [];
  }
}

/** 100% REAL software & B2B company discovery via GitHub public Search API */
export async function searchRealOrgsGitHub(query: string, limit = 6): Promise<WebSearchHit[]> {
  try {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&per_page=${limit}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      headers: { "User-Agent": "LlouraLeadDiscovery/1.0", Accept: "application/vnd.github+json" },
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) return [];
    const data: any = await res.json();
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    return items
      .filter((r) => r?.homepage && /^https?:\/\//i.test(r.homepage))
      .map((r) => ({
        title: String(r.owner?.login || r.name || "").trim(),
        url: String(r.homepage),
        snippet: String(r.description || "").slice(0, 260),
        source: "github" as const,
      }));
  } catch {
    return [];
  }
}

// ─── 2. Multi-Page Website Crawler (Homepage + /about, /pricing, /contact) ───

function parsePageHtml(html: string) {
  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities(titleM?.[1] || "").slice(0, 160);

  const metaM =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i) ||
    html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
  const description = decodeHtmlEntities(metaM?.[1] || "").slice(0, 420);

  const headings: string[] = [];
  for (const m of html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
    const h = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "));
    if (h.length >= 3 && h.length <= 140) headings.push(h);
    if (headings.length >= 12) break;
  }

  const linkedinCompanyMatch = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/company\/[a-zA-Z0-9._-]+/i);
  const linkedinCompanyUrl = linkedinCompanyMatch?.[0] || "";

  const xMatch = html.match(/https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{2,20})(?:[/"'?\s]|$)/i);
  const rawX = xMatch?.[1] || "";
  const validX =
    rawX && !["intent", "share", "home", "search", "i", "hashtag", "status", "explore"].includes(rawX.toLowerCase())
      ? rawX
      : "";

  const emails = new Set<string>();
  const cleanHtml = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  for (const m of cleanHtml.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})\b/g)) {
    const e = m[1].toLowerCase();
    if (!/\.(png|jpg|jpeg|svg|webp|gif|css|js|woff)$/i.test(e) && !e.startsWith("noreply") && !e.startsWith("no-reply")) {
      emails.add(e);
    }
  }

  const subLinks = new Set<string>();
  for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) {
    const href = m[1].trim();
    if (/^\/?(about|pricing|features|product|solutions|company|team|contact)\b/i.test(href.replace(/^https?:\/\/[^/]+/, ""))) {
      subLinks.add(href);
      if (subLinks.size >= 4) break;
    }
  }

  const text = decodeHtmlEntities(cleanHtml.replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<[^>]+>/g, " ")).slice(0, 4500);

  return {
    title,
    description,
    headings,
    linkedinCompanyUrl,
    xHandle: validX ? `@${validX}` : "",
    xProfileUrl: validX ? `https://x.com/${validX}` : "",
    emails: [...emails].slice(0, 5),
    subLinks: [...subLinks],
    text,
  };
}

export async function scrapeCompanyWebsiteDeep(websiteUrl: string): Promise<DeepWebsiteIntel> {
  const normalizedUrl = normalizeWebsiteUrl(websiteUrl);
  const domain = extractDomainName(normalizedUrl);
  if (!normalizedUrl || !domain) {
    return {
      normalizedUrl,
      domain,
      pagesCrawled: [],
      title: "",
      description: "",
      headings: [],
      combinedText: "",
      emails: [],
      linkedinCompanyUrl: "",
      xHandle: "",
      xProfileUrl: "",
      ok: false,
    };
  }

  const homeRes = await safeFetch(normalizedUrl, 7500, 180_000);
  if (!homeRes.ok || !homeRes.text) {
    return {
      normalizedUrl,
      domain,
      pagesCrawled: [],
      title: "",
      description: "",
      headings: [],
      combinedText: "",
      emails: [],
      linkedinCompanyUrl: "",
      xHandle: "",
      xProfileUrl: "",
      ok: false,
    };
  }

  const home = parsePageHtml(homeRes.text);
  const pagesCrawled = [homeRes.finalUrl || normalizedUrl];
  const candidateUrls: string[] = [];

  for (const rel of home.subLinks) {
    try {
      const abs = new URL(rel, homeRes.finalUrl || normalizedUrl).toString();
      if (extractDomainName(abs) === domain && !candidateUrls.includes(abs)) candidateUrls.push(abs);
    } catch {}
  }
  for (const fallbackPath of ["/about", "/pricing", "/contact"]) {
    const abs = `https://${domain}${fallbackPath}`;
    if (candidateUrls.length < 3 && !candidateUrls.includes(abs)) candidateUrls.push(abs);
  }

  const subResults = await Promise.all(candidateUrls.slice(0, 3).map((u) => safeFetch(u, 4500, 100_000)));
  const extraTexts: string[] = [];
  let linkedinCompanyUrl = home.linkedinCompanyUrl;
  let xHandle = home.xHandle;
  let xProfileUrl = home.xProfileUrl;
  const emailSet = new Set<string>(home.emails);
  const headingSet = new Set<string>(home.headings);

  for (const sub of subResults) {
    if (!sub.ok || !sub.text) continue;
    pagesCrawled.push(sub.finalUrl);
    const p = parsePageHtml(sub.text);
    if (p.text) extraTexts.push(p.text.slice(0, 1800));
    if (!linkedinCompanyUrl && p.linkedinCompanyUrl) linkedinCompanyUrl = p.linkedinCompanyUrl;
    if (!xHandle && p.xHandle) {
      xHandle = p.xHandle;
      xProfileUrl = p.xProfileUrl;
    }
    p.emails.forEach((e) => emailSet.add(e));
    p.headings.slice(0, 5).forEach((h) => headingSet.add(h));
  }

  return {
    normalizedUrl: homeRes.finalUrl || normalizedUrl,
    domain,
    pagesCrawled,
    title: home.title,
    description: home.description,
    headings: [...headingSet].slice(0, 16),
    combinedText: [home.text, ...extraTexts].join("\n\n").slice(0, 7500),
    emails: [...emailSet].slice(0, 6),
    linkedinCompanyUrl,
    xHandle,
    xProfileUrl,
    ok: true,
  };
}

// ─── 3. Public LinkedIn & X/Twitter Intelligence Scraping ────────────────────

function parseLinkedInPersonTitle(title: string): { name: string; role: string } | null {
  // Typical LinkedIn indexed title: "Sarah Chen - Founder & CEO at Acme | LinkedIn"
  const clean = title.replace(/\s*\|\s*LinkedIn.*$/i, "").trim();
  const parts = clean.split(/\s+[-–—|]\s+/);
  if (parts.length < 2) return null;
  const name = parts[0].trim();
  const role = parts.slice(1).join(" - ").trim().slice(0, 90);
  if (!name || name.length < 3 || name.length > 45 || /\d|linkedin|jobs|hiring|posts/i.test(name)) return null;
  return { name, role: role || "Decision Maker" };
}

export async function scrapeLinkedInForCompany(companyName: string, domain: string): Promise<{
  companyUrl: string;
  summary: string;
  people: DecisionMakerHit[];
  hits: WebSearchHit[];
}> {
  const cleanName = String(companyName || domain.split(".")[0]).trim();
  const [companyHits, peopleHits] = await Promise.all([
    searchLiveWeb(`site:linkedin.com/company "${cleanName}"`, 5),
    searchLiveWeb(`site:linkedin.com/in "${cleanName}" (Founder OR CEO OR "Co-Founder" OR Owner OR Director OR Head)`, 6),
  ]);

  const companyHit = companyHits.find((h) => /linkedin\.com\/company\//i.test(h.url)) || companyHits[0];
  const people: DecisionMakerHit[] = [];
  const seenNames = new Set<string>();

  for (const h of peopleHits) {
    if (!/linkedin\.com\/in\//i.test(h.url)) continue;
    const parsed = parseLinkedInPersonTitle(h.title);
    if (!parsed) continue;
    const key = parsed.name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    people.push({
      name: parsed.name,
      role: parsed.role,
      linkedinUrl: h.url,
      snippet: h.snippet.slice(0, 220),
    });
    if (people.length >= 4) break;
  }

  return {
    companyUrl: companyHit?.url || "",
    summary: companyHits
      .slice(0, 3)
      .map((h) => `${h.title}: ${h.snippet}`)
      .join(" | ")
      .slice(0, 900),
    people,
    hits: [...companyHits.slice(0, 3), ...peopleHits.slice(0, 4)],
  };
}

export async function scrapeTwitterForCompany(
  companyName: string,
  knownHandle: string,
  domain: string
): Promise<{
  handle: string;
  profileUrl: string;
  summary: string;
  hits: WebSearchHit[];
}> {
  const cleanHandle = String(knownHandle || "").replace(/^@/, "").trim();
  const cleanName = String(companyName || domain.split(".")[0]).trim();
  const query = cleanHandle
    ? `(site:x.com/${cleanHandle} OR site:twitter.com/${cleanHandle}) OR ("@${cleanHandle}")`
    : `(site:x.com OR site:twitter.com) "${cleanName}"`;

  const hits = await searchLiveWeb(query, 6);
  let handle = cleanHandle ? `@${cleanHandle}` : "";
  let profileUrl = cleanHandle ? `https://x.com/${cleanHandle}` : "";

  if (!handle) {
    for (const h of hits) {
      const m = h.url.match(/https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([a-zA-Z0-9_]{2,20})(?:\/|$)/i);
      if (m && !["search", "hashtag", "i", "home", "explore", "intent"].includes(m[1].toLowerCase())) {
        handle = `@${m[1]}`;
        profileUrl = `https://x.com/${m[1]}`;
        break;
      }
    }
  }

  const summary = hits
    .slice(0, 4)
    .map((h) => `${h.title}: ${h.snippet}`)
    .join(" | ")
    .slice(0, 900);

  return { handle, profileUrl, summary, hits };
}

/** Full multi-source live internet research for Stage 1 (Website + LinkedIn + X/Twitter + Web mentions) */
export async function gatherMultiSourceCompanyIntel(
  websiteUrl: string,
  hintCompanyName?: string
): Promise<MultiSourceCompanyIntel> {
  const website = await scrapeCompanyWebsiteDeep(websiteUrl);
  const guessName =
    hintCompanyName?.trim() ||
    (website.title ? website.title.split(/\s*[|\-–—:]\s*/)[0].trim().slice(0, 50) : "") ||
    (website.domain ? website.domain.split(".")[0].replace(/^./, (c) => c.toUpperCase()) : "");

  const [linkedin, twitter, webMentions] = await Promise.all([
    guessName ? scrapeLinkedInForCompany(guessName, website.domain) : Promise.resolve({ companyUrl: "", summary: "", people: [], hits: [] }),
    guessName ? scrapeTwitterForCompany(guessName, website.xHandle, website.domain) : Promise.resolve({ handle: "", profileUrl: "", summary: "", hits: [] }),
    guessName ? searchLiveWeb(`"${guessName}" ${website.domain || ""} reviews OR pricing OR customers`, 6) : Promise.resolve([]),
  ]);

  const finalLinkedinUrl = website.linkedinCompanyUrl || linkedin.companyUrl;
  const finalXHandle = website.xHandle || twitter.handle;
  const finalXUrl = website.xProfileUrl || twitter.profileUrl;

  const sourcesScraped: string[] = [];
  if (website.ok) sourcesScraped.push(`Website (${website.pagesCrawled.length} page${website.pagesCrawled.length === 1 ? "" : "s"})`);
  if (finalLinkedinUrl || linkedin.hits.length > 0) sourcesScraped.push("LinkedIn");
  if (finalXHandle || twitter.hits.length > 0) sourcesScraped.push("X / Twitter");
  if (webMentions.length > 0) sourcesScraped.push(`Web (${webMentions.length} results)`);

  return {
    website,
    linkedin: { ...linkedin, companyUrl: finalLinkedinUrl },
    twitter: { ...twitter, handle: finalXHandle, profileUrl: finalXUrl },
    webMentions,
    sourcesScraped,
  };
}

/** Live competitor search on the open web (G2, Capterra, alternatives, reviews) */
export async function searchLiveCompetitorsOnWeb(companyName: string, category: string, domain: string): Promise<WebSearchHit[]> {
  const q1 = `"${companyName}" competitors OR alternatives`;
  const q2 = `best "${category || companyName}" software OR tools OR agencies`;
  const [r1, r2] = await Promise.all([searchLiveWeb(q1, 6), searchLiveWeb(q2, 6)]);
  const seen = new Set<string>();
  const out: WebSearchHit[] = [];
  for (const h of [...r1, ...r2]) {
    if (domain && h.url.toLowerCase().includes(domain)) continue;
    const key = h.url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(h);
    if (out.length >= 10) break;
  }
  return out;
}

/** Lightweight LinkedIn + X/Twitter decision-maker enrichment for a discovered prospect */
export async function enrichProspectSocials(
  companyName: string,
  domain: string,
  existingLinkedin?: string,
  existingX?: string
): Promise<{
  contactName: string;
  contactRole: string;
  linkedinUrl: string;
  xHandle: string;
  socialContext: string;
}> {
  const [li, tw] = await Promise.all([
    scrapeLinkedInForCompany(companyName, domain),
    existingX
      ? Promise.resolve({ handle: existingX, profileUrl: `https://x.com/${existingX.replace(/^@/, "")}`, summary: "", hits: [] })
      : scrapeTwitterForCompany(companyName, "", domain),
  ]);

  const topPerson = li.people[0];
  const socialContext = [
    topPerson ? `LinkedIn decision maker: ${topPerson.name} (${topPerson.role}) — ${topPerson.snippet}` : "",
    li.summary ? `LinkedIn company: ${li.summary.slice(0, 260)}` : "",
    tw.summary ? `X / Twitter: ${tw.summary.slice(0, 260)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    contactName: topPerson?.name || "",
    contactRole: topPerson?.role || "",
    linkedinUrl: topPerson?.linkedinUrl || existingLinkedin || li.companyUrl || "",
    xHandle: existingX || tw.handle || "",
    socialContext,
  };
}
