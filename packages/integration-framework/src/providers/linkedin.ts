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
    const accessToken = String(input.arguments?.accessToken || "").trim();
    if (!accessToken) {
      return {
        success: false,
        data: null,
        error: "LinkedIn is not connected with a valid access token. Connect LinkedIn in Integrations settings.",
      };
    }

    if (input.toolName === "linkedin.publish_post") {
      const commentary = String(input.arguments?.commentary || input.arguments?.text || "").trim();
      if (!commentary) {
        return { success: false, data: null, error: "linkedin.publish_post requires 'commentary'." };
      }
      const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!meRes.ok) {
        const errText = await meRes.text();
        return { success: false, data: null, error: `LinkedIn userinfo failed (${meRes.status}): ${errText.slice(0, 240)}` };
      }
      const me = (await meRes.json()) as { sub?: string };
      if (!me?.sub) {
        return { success: false, data: null, error: "LinkedIn profile ID (sub) could not be resolved." };
      }

      const authorUrn = `urn:li:person:${me.sub}`;
      const visibility = String(input.arguments?.visibility || "PUBLIC").toUpperCase() === "CONNECTIONS" ? "CONNECTIONS" : "PUBLIC";
      const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify({
          author: authorUrn,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text: commentary.slice(0, 3000) },
              shareMediaCategory: "NONE",
            },
          },
          visibility: {
            "com.linkedin.ugc.MemberNetworkVisibility": visibility,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        return { success: false, data: null, error: `LinkedIn publish_post failed (${res.status}): ${errText.slice(0, 300)}` };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      const shareUrn = data?.id || res.headers.get("x-restli-id") || "";
      return {
        success: true,
        data: {
          shareUrn,
          commentary,
          url: shareUrn ? `https://www.linkedin.com/feed/update/${encodeURIComponent(shareUrn)}` : "https://www.linkedin.com/feed/",
          publishedAt: new Date().toISOString(),
        },
      };
    }

    if (input.toolName === "linkedin.get_analytics") {
      const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!meRes.ok) {
        return { success: false, data: null, error: `LinkedIn profile lookup failed (${meRes.status}).` };
      }
      const me = (await meRes.json()) as { name?: string; email?: string; sub?: string };
      return {
        success: true,
        data: {
          profile: { name: me.name, email: me.email, sub: me.sub },
          note: "LinkedIn member post impression analytics require LinkedIn Marketing Developer Platform organization scopes.",
        },
      };
    }
    throw new Error(`Unknown LinkedIn tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

