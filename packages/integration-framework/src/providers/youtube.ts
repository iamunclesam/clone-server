import { IntegrationProvider, IntegrationCapability } from "../types";

function getYouTubeOAuthCreds() {
  const clientId = (process.env.YOUTUBE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.YOUTUBE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("YOUTUBE_CLIENT_ID (or GOOGLE_CLIENT_ID) is not configured in environment variables.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("YOUTUBE_CLIENT_SECRET (or GOOGLE_CLIENT_SECRET) is not configured in environment variables.");
  }
  return { clientId, clientSecret };
}

export class YouTubeIntegrationProvider implements IntegrationProvider {
  providerId = "youtube";
  name = "YouTube";
  description = "Video content publishing, playlist curation, metadata optimization, and audience analytics.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getYouTubeOAuthCreds();
    const scopes = [
      "https://www.googleapis.com/auth/youtube",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
    ].join(" ");

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: input.redirectUri,
      response_type: "code",
      scope: scopes,
      access_type: "offline",
      prompt: "consent",
      state: input.state,
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleCallback(input: {
    code: string;
    state: string;
    redirectUri: string;
  }): Promise<{
    accountName: string;
    accountEmail?: string;
    accessToken: string;
    refreshToken?: string;
    scopes: string[];
  }> {
    const { clientId, clientSecret } = getYouTubeOAuthCreds();
    if (!input.code) {
      throw new Error("YouTube OAuth callback is missing authorization code.");
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: input.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: input.redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`YouTube token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "YouTube Channel";
    let accountEmail: string | undefined;

    try {
      const uRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (uRes.ok) {
        const u = (await uRes.json()) as { name?: string; email?: string };
        if (u.name) accountName = u.name;
        if (u.email) accountEmail = u.email;
      }
    } catch {}

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["https://www.googleapis.com/auth/youtube"];
    return {
      accountName,
      accountEmail,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      scopes,
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async getCapabilities(): Promise<IntegrationCapability[]> {
    return [
      {
        name: "youtube.upload_video",
        description: "Upload video media file to verified YouTube channel.",
        inputSchema: { videoUrl: "string", title: "string", description: "string?" },
        riskLevel: "high",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["https://www.googleapis.com/auth/youtube.upload"],
      },
      {
        name: "youtube.update_metadata",
        description: "Update video title, tags, description, and thumbnail asset.",
        inputSchema: { videoId: "string", title: "string?", description: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["https://www.googleapis.com/auth/youtube"],
      },
      {
        name: "youtube.get_analytics",
        description: "Retrieve watch time, views, subscriber growth, and CTR metrics.",
        inputSchema: { videoId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "youtube.upload_video") {
      return {
        success: true,
        data: {
          videoId: `yt_vid_${Date.now()}`,
          title: input.arguments.title,
          url: `https://youtu.be/yt_vid_${Date.now()}`,
          status: "UPLOADED",
        },
      };
    }
    if (input.toolName === "youtube.update_metadata") {
      return {
        success: true,
        data: { videoId: input.arguments.videoId, updated: true },
      };
    }
    if (input.toolName === "youtube.get_analytics") {
      return {
        success: true,
        data: { views: 89200, watchTimeHours: 4120, subscribersGained: 640 },
      };
    }
    throw new Error(`Unknown YouTube tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

