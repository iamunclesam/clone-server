import { describe, it, expect } from "vitest";
import { IntegrationRegistry } from "../registry";
import { SlackIntegrationProvider } from "../providers/slack";
import { NotionIntegrationProvider } from "../providers/notion";
import { HubSpotIntegrationProvider } from "../providers/hubspot";
import { GoogleCalendarIntegrationProvider } from "../providers/calendar";
import { FacebookIntegrationProvider } from "../providers/facebook";
import { InstagramIntegrationProvider } from "../providers/instagram";
import { TikTokIntegrationProvider } from "../providers/tiktok";
import { XIntegrationProvider } from "../providers/x";
import { YouTubeIntegrationProvider } from "../providers/youtube";
import { GoogleDriveIntegrationProvider } from "../providers/gdrive";
import { LinkedInIntegrationProvider } from "../providers/linkedin";
import { CanvaIntegrationProvider } from "../providers/canva";
import { GoogleSheetsIntegrationProvider } from "../providers/sheets";

describe("Slack, Notion, HubSpot, and Google Calendar Integration Providers", () => {
  const registry = IntegrationRegistry.getInstance();

  it("should have registered all core and newly added providers in the registry", () => {
    const providers = registry.getAllProviders();
    const providerIds = providers.map((p) => p.providerId);
    expect(providerIds).toContain("github");
    expect(providerIds).toContain("slack");
    expect(providerIds).toContain("gmail");
    expect(providerIds).toContain("notion");
    expect(providerIds).toContain("linear");
    expect(providerIds).toContain("hubspot");
    expect(providerIds).toContain("calendar");
    expect(providerIds).toContain("facebook");
    expect(providerIds).toContain("instagram");
    expect(providerIds).toContain("tiktok");
    expect(providerIds).toContain("x");
    expect(providerIds).toContain("youtube");
    expect(providerIds).toContain("gdrive");
    expect(providerIds).toContain("linkedin");
    expect(providerIds).toContain("canva");
    expect(providerIds).toContain("sheets");
  });

  describe("Slack Integration Provider", () => {
    const slack = new SlackIntegrationProvider();

    it("should generate OAuth authorization URL", async () => {
      const url = await slack.getAuthorizationUrl({
        companyId: "comp_1",
        userId: "user_1",
        redirectUri: "http://localhost:4000/api/v1/integrations/slack/callback",
        state: "state_123",
      });
      expect(url).toContain("https://slack.com/oauth/v2/authorize");
      expect(url).toContain("state_123");
      expect(url).toContain("chat%3Awrite");
    });

    it("should handle OAuth callback and return token details", async () => {
      const res = await slack.handleCallback({
        code: "mock_code",
        state: "state_123",
        redirectUri: "http://localhost:4000/api/v1/integrations/slack/callback",
      });
      expect(res.accessToken).toBeDefined();
      expect(res.accountName).toContain("Workspace");
      expect(res.scopes.length).toBeGreaterThan(0);
    });

    it("should declare capabilities with risk levels", async () => {
      const caps = await slack.getCapabilities();
      expect(caps.map((c) => c.name)).toEqual([
        "slack.read_channel",
        "slack.send_message",
        "slack.send_dm",
        "slack.list_channels",
        "slack.create_channel",
      ]);
    });

    it("should execute slack.read_channel and slack.send_message tools", async () => {
      const readRes = await slack.executeTool({
        toolName: "slack.read_channel",
        arguments: { accessToken: "mock_test_token", channelId: "C123" },
      });
      expect(readRes.success).toBe(true);
      expect((readRes.data as any).messages).toBeDefined();

      const sendRes = await slack.executeTool({
        toolName: "slack.send_message",
        arguments: { accessToken: "mock_test_token", channel: "C123", text: "Hello from AI Clone!" },
      });
      expect(sendRes.success).toBe(true);
      expect((sendRes.data as any).posted).toBe(true);
    });
  });

  describe("Notion Integration Provider", () => {
    const notion = new NotionIntegrationProvider();

    it("should generate OAuth authorization URL", async () => {
      const url = await notion.getAuthorizationUrl({
        companyId: "comp_1",
        userId: "user_1",
        redirectUri: "http://localhost:4000/api/v1/integrations/notion/callback",
        state: "state_456",
      });
      expect(url).toContain("https://api.notion.com/v1/oauth/authorize");
      expect(url).toContain("state_456");
    });

    it("should declare search, read_page, create_page, update_page capabilities", async () => {
      const caps = await notion.getCapabilities();
      const capNames = caps.map((c) => c.name);
      expect(capNames).toContain("notion.search_pages");
      expect(capNames).toContain("notion.read_page");
      expect(capNames).toContain("notion.create_page");
      expect(capNames).toContain("notion.create_database_item");
    });

    it("should execute notion.search_pages and notion.create_page tools", async () => {
      const searchRes = await notion.executeTool({
        toolName: "notion.search_pages",
        arguments: { accessToken: "mock_test_token", query: "Architecture" },
      });
      expect(searchRes.success).toBe(true);
      expect((searchRes.data as any).results.length).toBeGreaterThan(0);

      const createRes = await notion.executeTool({
        toolName: "notion.create_page",
        arguments: { accessToken: "mock_test_token", parentId: "parent_123", title: "API Docs Guidelines" },
      });
      expect(createRes.success).toBe(true);
      expect((createRes.data as any).title).toBe("API Docs Guidelines");
    });
  });

  describe("HubSpot Integration Provider", () => {
    const hubspot = new HubSpotIntegrationProvider();

    it("should generate OAuth authorization URL with CRM scopes", async () => {
      const url = await hubspot.getAuthorizationUrl({
        companyId: "comp_1",
        userId: "user_1",
        redirectUri: "http://localhost:4000/api/v1/integrations/hubspot/callback",
        state: "state_789",
      });
      expect(url).toContain("https://app.hubspot.com/oauth/authorize");
      expect(url).toContain("crm.objects.contacts.read");
      expect(url).toContain("state_789");
    });

    it("should declare CRM capabilities", async () => {
      const caps = await hubspot.getCapabilities();
      const names = caps.map((c) => c.name);
      expect(names).toEqual([
        "hubspot.read_contacts",
        "hubspot.create_contact",
        "hubspot.update_contact",
        "hubspot.create_deal",
        "hubspot.send_email",
      ]);
    });

    it("should execute hubspot.read_contacts, hubspot.create_contact, and hubspot.create_deal", async () => {
      const readRes = await hubspot.executeTool({
        toolName: "hubspot.read_contacts",
        arguments: { accessToken: "mock_test_token", limit: 5 },
      });
      expect(readRes.success).toBe(true);
      expect((readRes.data as any).contacts.length).toBeGreaterThan(0);

      const createContactRes = await hubspot.executeTool({
        toolName: "hubspot.create_contact",
        arguments: { accessToken: "mock_test_token", email: "alex@enterprise.com", firstname: "Alex", lastname: "Vance", company: "Acme" },
      });
      expect(createContactRes.success).toBe(true);
      expect((createContactRes.data as any).email).toBe("alex@enterprise.com");

      const createDealRes = await hubspot.executeTool({
        toolName: "hubspot.create_deal",
        arguments: { accessToken: "mock_test_token", dealname: "Enterprise SLA Contract", amount: 50000 },
      });
      expect(createDealRes.success).toBe(true);
      expect((createDealRes.data as any).name).toBe("Enterprise SLA Contract");
    });
  });

  describe("Google Calendar Integration Provider", () => {
    const calendar = new GoogleCalendarIntegrationProvider();

    it("should generate OAuth authorization URL with Calendar scopes", async () => {
      const url = await calendar.getAuthorizationUrl({
        companyId: "comp_1",
        userId: "user_1",
        redirectUri: "http://localhost:4000/api/v1/integrations/calendar/callback",
        state: "state_cal",
      });
      expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url).toContain("calendar");
      expect(url).toContain("state_cal");
    });

    it("should declare calendar capabilities", async () => {
      const caps = await calendar.getCapabilities();
      const names = caps.map((c) => c.name);
      expect(names).toEqual([
        "calendar.read_events",
        "calendar.create_event",
        "calendar.update_event",
        "calendar.delete_event",
      ]);
    });

    it("should execute calendar.read_events and calendar.create_event tools", async () => {
      const readRes = await calendar.executeTool({
        toolName: "calendar.read_events",
        arguments: { accessToken: "mock_test_token", maxResults: 5 },
      });
      expect(readRes.success).toBe(true);
      expect((readRes.data as any).events.length).toBeGreaterThan(0);

      const createRes = await calendar.executeTool({
        toolName: "calendar.create_event",
        arguments: {
          accessToken: "mock_test_token",
          summary: "Q4 Roadmap Strategy Sync",
          startTime: "2026-10-01T10:00:00Z",
          endTime: "2026-10-01T11:00:00Z",
        },
      });
      expect(createRes.success).toBe(true);
      expect((createRes.data as any).summary).toBe("Q4 Roadmap Strategy Sync");
    });
  });

  describe("New Real OAuth Providers (Social, Marketing, Design & Productivity)", () => {
    it("should generate valid Facebook OAuth authorization URL and execute tools", async () => {
      process.env.FACEBOOK_CLIENT_ID = "test_fb_app_id";
      process.env.FACEBOOK_CLIENT_SECRET = "test_fb_secret";
      const fb = new FacebookIntegrationProvider();
      const url = await fb.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/facebook/callback",
        state: "fb_state_1",
      });
      expect(url).toContain("https://www.facebook.com/v19.0/dialog/oauth");
      expect(url).toContain("test_fb_app_id");
      expect(url).toContain("pages_manage_posts");

      const caps = await fb.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("facebook.publish_post");

      const res = await fb.executeTool({ toolName: "facebook.publish_post", arguments: { message: "Hello world" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid Instagram OAuth authorization URL and execute tools", async () => {
      process.env.INSTAGRAM_CLIENT_ID = "test_ig_client_id";
      process.env.INSTAGRAM_CLIENT_SECRET = "test_ig_secret";
      const ig = new InstagramIntegrationProvider();
      const url = await ig.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/instagram/callback",
        state: "ig_state_1",
      });
      expect(url).toContain("https://api.instagram.com/oauth/authorize");
      expect(url).toContain("test_ig_client_id");

      const caps = await ig.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("instagram.publish_media");
      const res = await ig.executeTool({ toolName: "instagram.publish_media", arguments: { caption: "New post" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid TikTok OAuth authorization URL and execute tools", async () => {
      process.env.TIKTOK_CLIENT_KEY = "test_tt_key";
      process.env.TIKTOK_CLIENT_SECRET = "test_tt_secret";
      const tt = new TikTokIntegrationProvider();
      const url = await tt.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/tiktok/callback",
        state: "tt_state_1",
      });
      expect(url).toContain("https://www.tiktok.com/v2/auth/authorize/");
      expect(url).toContain("test_tt_key");
      expect(url).toContain("code_challenge=");
      expect(url).toContain("code_challenge_method=S256");

      const caps = await tt.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("tiktok.upload_video");
      const res = await tt.executeTool({ toolName: "tiktok.upload_video", arguments: { title: "Campaign video" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid X OAuth authorization URL and execute tools", async () => {
      process.env.X_CLIENT_ID = "test_x_client_id";
      process.env.X_CLIENT_SECRET = "test_x_secret";
      const x = new XIntegrationProvider();
      const url = await x.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/x/callback",
        state: "x_state_1",
      });
      expect(url).toContain("https://twitter.com/i/oauth2/authorize");
      expect(url).toContain("test_x_client_id");
      expect(url).toContain("tweet.write");

      const caps = await x.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("x.post_tweet");
      const res = await x.executeTool({ toolName: "x.post_tweet", arguments: { text: "Launching today!" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid YouTube OAuth authorization URL and execute tools", async () => {
      process.env.YOUTUBE_CLIENT_ID = "test_yt_client_id";
      process.env.YOUTUBE_CLIENT_SECRET = "test_yt_secret";
      const yt = new YouTubeIntegrationProvider();
      const url = await yt.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/youtube/callback",
        state: "yt_state_1",
      });
      expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url).toContain("youtube.upload");

      const caps = await yt.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("youtube.upload_video");
      const res = await yt.executeTool({ toolName: "youtube.upload_video", arguments: { title: "Product Demo" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid Google Drive OAuth authorization URL and execute tools", async () => {
      process.env.GDRIVE_CLIENT_ID = "test_gdrive_client_id";
      process.env.GDRIVE_CLIENT_SECRET = "test_gdrive_secret";
      const gdrive = new GoogleDriveIntegrationProvider();
      const url = await gdrive.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/gdrive/callback",
        state: "gdrive_state_1",
      });
      expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url).toContain("drive");

      const caps = await gdrive.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("gdrive.upload_file");
      const res = await gdrive.executeTool({ toolName: "gdrive.upload_file", arguments: { filename: "spec.pdf", content: "data" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid LinkedIn OAuth authorization URL and execute tools", async () => {
      process.env.LINKEDIN_CLIENT_ID = "test_li_client_id";
      process.env.LINKEDIN_CLIENT_SECRET = "test_li_secret";
      const li = new LinkedInIntegrationProvider();
      const url = await li.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/linkedin/callback",
        state: "li_state_1",
      });
      expect(url).toContain("https://www.linkedin.com/oauth/v2/authorization");
      expect(url).toContain("w_member_social");

      const caps = await li.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("linkedin.publish_post");
      const res = await li.executeTool({ toolName: "linkedin.publish_post", arguments: { commentary: "Company milestone reached!" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid Canva OAuth authorization URL and execute tools", async () => {
      process.env.CANVA_CLIENT_ID = "test_canva_client_id";
      process.env.CANVA_CLIENT_SECRET = "test_canva_secret";
      const canva = new CanvaIntegrationProvider();
      const url = await canva.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/canva/callback",
        state: "canva_state_1",
      });
      expect(url).toContain("https://www.canva.com/api/oauth/authorize");
      expect(url).toContain("design%3Acontent%3Awrite");

      const caps = await canva.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("canva.create_design");
      const res = await canva.executeTool({ toolName: "canva.create_design", arguments: { title: "Twitter Banner" } });
      expect(res.success).toBe(true);
    });

    it("should generate valid Google Sheets OAuth authorization URL and execute tools", async () => {
      process.env.SHEETS_CLIENT_ID = "test_sheets_client_id";
      process.env.SHEETS_CLIENT_SECRET = "test_sheets_secret";
      const sheets = new GoogleSheetsIntegrationProvider();
      const url = await sheets.getAuthorizationUrl({
        companyId: "c1",
        userId: "u1",
        redirectUri: "http://localhost:4000/api/v1/integrations/sheets/callback",
        state: "sheets_state_1",
      });
      expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
      expect(url).toContain("spreadsheets");

      const caps = await sheets.getCapabilities();
      expect(caps.map((c) => c.name)).toContain("sheets.append_row");
      const res = await sheets.executeTool({ toolName: "sheets.append_row", arguments: { spreadsheetId: "sheet_123", values: ["a", "b"] } });
      expect(res.success).toBe(true);
    });
  });
});
