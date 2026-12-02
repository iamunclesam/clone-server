import { IntegrationProvider } from "./types";
import { GitHubIntegrationProvider } from "./providers/github";
import { SlackIntegrationProvider } from "./providers/slack";
import { GmailIntegrationProvider } from "./providers/gmail";
import { NotionIntegrationProvider } from "./providers/notion";
import { LinearIntegrationProvider } from "./providers/linear";
import { HubSpotIntegrationProvider } from "./providers/hubspot";
import { GoogleCalendarIntegrationProvider } from "./providers/calendar";
import { FacebookIntegrationProvider } from "./providers/facebook";
import { InstagramIntegrationProvider } from "./providers/instagram";
import { TikTokIntegrationProvider } from "./providers/tiktok";
import { XIntegrationProvider } from "./providers/x";
import { YouTubeIntegrationProvider } from "./providers/youtube";
import { GoogleDriveIntegrationProvider } from "./providers/gdrive";
import { LinkedInIntegrationProvider } from "./providers/linkedin";
import { CanvaIntegrationProvider } from "./providers/canva";
import { GoogleSheetsIntegrationProvider } from "./providers/sheets";
import { VercelIntegrationProvider } from "./providers/vercel";

const PROVIDER_ALIASES: Record<string, string> = {
  twitter: "x",
  google_drive: "gdrive",
  drive: "gdrive",
  google_sheets: "sheets",
  sheet: "sheets",
  spreadsheets: "sheets",
  google_calendar: "calendar",
  gcal: "calendar",
  google_mail: "gmail",
  yt: "youtube",
  fb: "facebook",
  ig: "instagram",
  li: "linkedin",
};

export function normalizeProviderId(providerId: string): string {
  const cleaned = String(providerId || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return PROVIDER_ALIASES[cleaned] || cleaned;
}

export class IntegrationRegistry {
  private static instance: IntegrationRegistry;
  private providers: Map<string, IntegrationProvider> = new Map();

  private constructor() {
    this.registerProvider(new GitHubIntegrationProvider());
    this.registerProvider(new SlackIntegrationProvider());
    this.registerProvider(new GmailIntegrationProvider());
    this.registerProvider(new NotionIntegrationProvider());
    this.registerProvider(new LinearIntegrationProvider());
    this.registerProvider(new HubSpotIntegrationProvider());
    this.registerProvider(new GoogleCalendarIntegrationProvider());
    this.registerProvider(new FacebookIntegrationProvider());
    this.registerProvider(new InstagramIntegrationProvider());
    this.registerProvider(new TikTokIntegrationProvider());
    this.registerProvider(new XIntegrationProvider());
    this.registerProvider(new YouTubeIntegrationProvider());
    this.registerProvider(new GoogleDriveIntegrationProvider());
    this.registerProvider(new LinkedInIntegrationProvider());
    this.registerProvider(new CanvaIntegrationProvider());
    this.registerProvider(new GoogleSheetsIntegrationProvider());
    this.registerProvider(new VercelIntegrationProvider());
  }

  public static getInstance(): IntegrationRegistry {
    if (!IntegrationRegistry.instance) {
      IntegrationRegistry.instance = new IntegrationRegistry();
    }
    return IntegrationRegistry.instance;
  }

  public registerProvider(provider: IntegrationProvider): void {
    this.providers.set(normalizeProviderId(provider.providerId), provider);
  }

  public getProvider(providerId: string): IntegrationProvider | undefined {
    const key = normalizeProviderId(providerId);
    return this.providers.get(key);
  }

  public getAllProviders(): IntegrationProvider[] {
    return Array.from(this.providers.values());
  }
}
