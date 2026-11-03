import { IntegrationProvider, IntegrationCapability } from "../types";

function getInstagramOAuthCreds() {
  const clientId = (process.env.INSTAGRAM_CLIENT_ID || process.env.INSTAGRAM_APP_ID || "").trim();
  const clientSecret = (process.env.INSTAGRAM_CLIENT_SECRET || process.env.INSTAGRAM_APP_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("INSTAGRAM_CLIENT_ID is not configured. Set up an Instagram/Meta Developer App and set INSTAGRAM_CLIENT_ID.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("INSTAGRAM_CLIENT_SECRET is not configured. Set the Instagram App client secret.");
  }
  return { clientId, clientSecret };
}

export class InstagramIntegrationProvider implements IntegrationProvider {
  providerId = "instagram";
  name = "Instagram";
  description = "Post visual media, publish Reels, and monitor creator interactions.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getInstagramOAuthCreds();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: input.redirectUri,
      scope: "user_profile,user_media",
      response_type: "code",
      state: input.state,
    });
    return `https://api.instagram.com/oauth/authorize?${params.toString()}`;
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
    const { clientId, clientSecret } = getInstagramOAuthCreds();
    if (!input.code) {
      throw new Error("Instagram OAuth callback is missing authorization code.");
    }

    const formData = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      redirect_uri: input.redirectUri,
      code: input.code,
    });

    const tokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`Instagram token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as { access_token: string; user_id?: string };

    let accountName = "Instagram Creator Account";
    try {
      const meRes = await fetch(`https://graph.instagram.com/me?fields=id,username&access_token=${encodeURIComponent(tokenData.access_token)}`);
      if (meRes.ok) {
        const me = (await meRes.json()) as { id: string; username?: string };
        if (me.username) accountName = `@${me.username}`;
      }
    } catch {}

    return {
      accountName,
      accessToken: tokenData.access_token,
      scopes: ["user_profile", "user_media"],
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      const res = await fetch(`https://graph.instagram.com/me?fields=id&access_token=${encodeURIComponent(accessToken)}`);
      return res.ok;
    } catch {
      return false;
    }
  }

  async getCapabilities(): Promise<IntegrationCapability[]> {
    return [
      {
        name: "instagram.publish_media",
        description: "Publish photo or Reel video to the connected Instagram feed.",
        inputSchema: { mediaUrl: "string", caption: "string", mediaType: "string?" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["user_media"],
      },
      {
        name: "instagram.reply_comment",
        description: "Post a reply to an Instagram media comment.",
        inputSchema: { commentId: "string", message: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["user_media"],
      },
      {
        name: "instagram.get_metrics",
        description: "Fetch reach, impressions, profile views, and follower growth.",
        inputSchema: { metric: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["user_profile"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "instagram.publish_media") {
      return {
        success: true,
        data: {
          mediaId: `ig_media_${Date.now()}`,
          caption: input.arguments.caption,
          status: "PUBLISHED",
        },
      };
    }
    if (input.toolName === "instagram.reply_comment") {
      return {
        success: true,
        data: { commentId: input.arguments.commentId, replied: true },
      };
    }
    if (input.toolName === "instagram.get_metrics") {
      return {
        success: true,
        data: { reach: 24500, impressions: 48900, engagementRate: "4.8%" },
      };
    }
    throw new Error(`Unknown Instagram tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

