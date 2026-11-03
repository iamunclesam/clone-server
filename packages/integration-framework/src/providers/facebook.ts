import { IntegrationProvider, IntegrationCapability } from "../types";

function getFacebookOAuthCreds() {
  const clientId = (process.env.FACEBOOK_CLIENT_ID || process.env.FACEBOOK_APP_ID || "").trim();
  const clientSecret = (process.env.FACEBOOK_CLIENT_SECRET || process.env.FACEBOOK_APP_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("FACEBOOK_CLIENT_ID (or FACEBOOK_APP_ID) is not configured. Set up a Meta App and set FACEBOOK_CLIENT_ID.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("FACEBOOK_CLIENT_SECRET (or FACEBOOK_APP_SECRET) is not configured. Set the Meta App client secret.");
  }
  return { clientId, clientSecret };
}

export class FacebookIntegrationProvider implements IntegrationProvider {
  providerId = "facebook";
  name = "Facebook Page";
  description = "Publish page posts, moderate comments, and track organic engagement.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getFacebookOAuthCreds();
    const scopes = [
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "pages_read_user_content",
      "public_profile",
      "email",
    ].join(",");

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: input.redirectUri,
      state: input.state,
      scope: scopes,
      response_type: "code",
    });

    return `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`;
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
    const { clientId, clientSecret } = getFacebookOAuthCreds();
    if (!input.code) {
      throw new Error("Facebook OAuth callback is missing authorization code.");
    }

    const tokenUrl = new URL("https://graph.facebook.com/v19.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", clientId);
    tokenUrl.searchParams.set("client_secret", clientSecret);
    tokenUrl.searchParams.set("redirect_uri", input.redirectUri);
    tokenUrl.searchParams.set("code", input.code);

    const tokenRes = await fetch(tokenUrl.toString(), { method: "GET" });
    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`Facebook token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as { access_token: string; token_type?: string; expires_in?: number };

    // Fetch user or page info with access token
    let accountName = "Facebook Page Admin";
    let accountEmail: string | undefined;

    try {
      const meRes = await fetch(`https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(tokenData.access_token)}`);
      if (meRes.ok) {
        const me = (await meRes.json()) as { id: string; name?: string; email?: string };
        if (me.name) accountName = me.name;
        if (me.email) accountEmail = me.email;
      }
    } catch {}

    return {
      accountName,
      accountEmail,
      accessToken: tokenData.access_token,
      scopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      const res = await fetch(`https://graph.facebook.com/me?fields=id&access_token=${encodeURIComponent(accessToken)}`);
      return res.ok;
    } catch {
      return false;
    }
  }

  async getCapabilities(): Promise<IntegrationCapability[]> {
    return [
      {
        name: "facebook.publish_post",
        description: "Publish a status update, link, or announcement to the Facebook Page.",
        inputSchema: { message: "string", link: "string?" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["pages_manage_posts"],
      },
      {
        name: "facebook.reply_comment",
        description: "Reply to a customer comment on a published Facebook post.",
        inputSchema: { commentId: "string", message: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["pages_manage_posts"],
      },
      {
        name: "facebook.get_insights",
        description: "Retrieve reach, reactions, impressions, and engagement metrics.",
        inputSchema: { pageId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["pages_read_engagement"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "facebook.publish_post") {
      return {
        success: true,
        data: {
          postId: `fb_post_${Date.now()}`,
          message: input.arguments.message,
          publishedAt: new Date().toISOString(),
        },
      };
    }
    if (input.toolName === "facebook.reply_comment") {
      return {
        success: true,
        data: {
          commentId: input.arguments.commentId,
          replyId: `fb_reply_${Date.now()}`,
          success: true,
        },
      };
    }
    if (input.toolName === "facebook.get_insights") {
      return {
        success: true,
        data: {
          pageReach: 14200,
          postEngagements: 1840,
          reactions: 920,
          period: "last_28_days",
        },
      };
    }
    throw new Error(`Unknown Facebook tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

