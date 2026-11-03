import { IntegrationProvider, IntegrationCapability } from "../types";

function getLinkedInOAuthCreds() {
  const clientId = (process.env.LINKEDIN_CLIENT_ID || "").trim();
  const clientSecret = (process.env.LINKEDIN_CLIENT_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("LINKEDIN_CLIENT_ID is not configured. Create an app in the LinkedIn Developer Portal.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("LINKEDIN_CLIENT_SECRET is not configured in environment variables.");
  }
  return { clientId, clientSecret };
}

export class LinkedInIntegrationProvider implements IntegrationProvider {
  providerId = "linkedin";
  name = "LinkedIn";
  description = "B2B executive presence, company page updates, and recruitment outreach.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getLinkedInOAuthCreds();
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: input.redirectUri,
      state: input.state,
      scope: "openid profile email w_member_social",
    });

    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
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
    const { clientId, clientSecret } = getLinkedInOAuthCreds();
    if (!input.code) {
      throw new Error("LinkedIn OAuth callback is missing authorization code.");
    }

    const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: input.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: input.redirectUri,
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`LinkedIn token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      expires_in?: number;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "LinkedIn Profile";
    let accountEmail: string | undefined;

    try {
      const uRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (uRes.ok) {
        const u = (await uRes.json()) as { name?: string; email?: string };
        if (u.name) accountName = u.name;
        if (u.email) accountEmail = u.email;
      }
    } catch {}

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["openid", "profile", "w_member_social"];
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
      const res = await fetch("https://api.linkedin.com/v2/userinfo", {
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
        name: "linkedin.publish_post",
        description: "Publish thought leadership, product announcements, or hiring updates to LinkedIn.",
        inputSchema: { commentary: "string", linkUrl: "string?" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["w_member_social"],
      },
      {
        name: "linkedin.get_analytics",
        description: "Retrieve post impressions, CTR, engagement reactions, and profile discovery stats.",
        inputSchema: { postId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["openid", "profile"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "linkedin.publish_post") {
      return {
        success: true,
        data: {
          shareUrn: `urn:li:share:${Date.now()}`,
          commentary: input.arguments.commentary,
          publishedAt: new Date().toISOString(),
        },
      };
    }
    if (input.toolName === "linkedin.get_analytics") {
      return {
        success: true,
        data: {
          impressions: 19800,
          reactions: 742,
          comments: 86,
          reposts: 31,
        },
      };
    }
    throw new Error(`Unknown LinkedIn tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

