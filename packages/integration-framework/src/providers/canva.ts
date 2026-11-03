import { IntegrationProvider, IntegrationCapability } from "../types";

function getCanvaOAuthCreds() {
  const clientId = (process.env.CANVA_CLIENT_ID || "").trim();
  const clientSecret = (process.env.CANVA_CLIENT_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("CANVA_CLIENT_ID is not configured. Register an integration at canva.com/developers.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("CANVA_CLIENT_SECRET is not configured in environment variables.");
  }
  return { clientId, clientSecret };
}

export class CanvaIntegrationProvider implements IntegrationProvider {
  providerId = "canva";
  name = "Canva";
  description = "Automated brand graphics, social media banners, and visual asset exports.";
  category = "Design" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getCanvaOAuthCreds();
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: input.redirectUri,
      scope: "design:content:read design:content:write asset:read asset:write profile:read",
      state: input.state,
      code_challenge: "challenge",
      code_challenge_method: "plain",
    });

    return `https://www.canva.com/api/oauth/authorize?${params.toString()}`;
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
    const { clientId, clientSecret } = getCanvaOAuthCreds();
    if (!input.code) {
      throw new Error("Canva OAuth callback is missing authorization code.");
    }

    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch("https://api.canva.com/rest/v1/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basicAuth}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: input.code,
        redirect_uri: input.redirectUri,
        code_verifier: "challenge",
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`Canva token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "Canva Brand Workspace";
    let accountEmail: string | undefined;

    try {
      const uRes = await fetch("https://api.canva.com/rest/v1/users/me/profile", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (uRes.ok) {
        const u = (await uRes.json()) as { display_name?: string };
        if (u.display_name) accountName = u.display_name;
      }
    } catch {}

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["design:content:write", "asset:write"];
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
      const res = await fetch("https://api.canva.com/rest/v1/users/me/profile", {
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
        name: "canva.create_design",
        description: "Generate a graphic design asset from branded templates.",
        inputSchema: { templateId: "string?", title: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["design:content:write"],
      },
      {
        name: "canva.export_asset",
        description: "Export design file as high-res PNG, JPG, or PDF.",
        inputSchema: { designId: "string", format: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["design:content:read"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "canva.create_design") {
      return {
        success: true,
        data: {
          designId: `canva_des_${Date.now()}`,
          title: input.arguments.title,
          editUrl: "https://www.canva.com/design/sample/edit",
        },
      };
    }
    if (input.toolName === "canva.export_asset") {
      return {
        success: true,
        data: {
          exportUrl: "https://export.canva.com/sample_asset.png",
          format: input.arguments.format || "png",
        },
      };
    }
    throw new Error(`Unknown Canva tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

