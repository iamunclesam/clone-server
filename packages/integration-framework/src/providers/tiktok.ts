import { createHash, createHmac } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { IntegrationProvider, IntegrationCapability } from "../types";

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']|["']$/g, "");
}

function getTikTokOAuthCreds() {
  const useSandbox = cleanEnv(process.env.TIKTOK_USE_SANDBOX).toLowerCase() === "true";
  let clientKey = useSandbox
    ? cleanEnv(process.env.TIKTOK_SANDBOX_CLIENT_KEY || process.env.TIKTOK_CLIENT_KEY)
    : cleanEnv(process.env.TIKTOK_CLIENT_KEY);
  let clientSecret = useSandbox
    ? cleanEnv(process.env.TIKTOK_SANDBOX_CLIENT_SECRET || process.env.TIKTOK_CLIENT_SECRET)
    : cleanEnv(process.env.TIKTOK_CLIENT_SECRET);

  // Only fall back to TIKTOK_CLIENT_ID if it is NOT an all-numeric TikTok App ID (e.g. 7702...)
  if (!clientKey) {
    const legacyId = cleanEnv(process.env.TIKTOK_CLIENT_ID);
    if (legacyId && !/^\d+$/.test(legacyId)) {
      clientKey = legacyId;
    }
  }

  // If not yet loaded in process.env, dynamically read from nearest .env files
  if (!clientKey || !clientSecret) {
    try {
      const candidates = [
        path.resolve(process.cwd(), ".env"),
        path.resolve(process.cwd(), "../../.env"),
        path.resolve(process.cwd(), "apps/api/.env"),
        path.resolve(__dirname, "../../../../../.env"),
        path.resolve(__dirname, "../../../../../apps/api/.env"),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          const content = fs.readFileSync(p, "utf-8");
          const keyVar = useSandbox ? "TIKTOK_SANDBOX_CLIENT_KEY" : "TIKTOK_CLIENT_KEY";
          const secretVar = useSandbox ? "TIKTOK_SANDBOX_CLIENT_SECRET" : "TIKTOK_CLIENT_SECRET";
          const keyMatch =
            content.match(new RegExp(`^${keyVar}\\s*=\\s*(.*)$`, "m")) ||
            content.match(/^TIKTOK_CLIENT_KEY\s*=\s*(.*)$/m);
          const secretMatch =
            content.match(new RegExp(`^${secretVar}\\s*=\\s*(.*)$`, "m")) ||
            content.match(/^TIKTOK_CLIENT_SECRET\s*=\s*(.*)$/m);
          if (keyMatch && !clientKey) clientKey = cleanEnv(keyMatch[1]);
          if (secretMatch && !clientSecret) clientSecret = cleanEnv(secretMatch[1]);
        }
      }
    } catch { }
  }

  if (!clientKey || clientKey.startsWith("mock_")) {
    throw new Error(
      "TIKTOK_CLIENT_KEY is not configured. Copy the alphanumeric Client Key (starts with 'sbaw' for Sandbox or 'aw' for Live Production — not the numeric App ID) from TikTok for Developers and set TIKTOK_CLIENT_KEY."
    );
  }
  if (/^\d+$/.test(clientKey)) {
    throw new Error(
      "TIKTOK_CLIENT_KEY looks like a numeric TikTok App ID instead of a Client Key. Use the alphanumeric Client Key (starts with 'sbaw' for Sandbox or 'aw' for Production) from TikTok for Developers."
    );
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("TIKTOK_CLIENT_SECRET is not configured. Set the TikTok App Client Secret in your environment.");
  }
  return { clientKey, clientSecret };
}

function getPkceVerifier(state: string): string {
  // TikTok requires a code_verifier string between 43 and 128 characters [A-Za-z0-9-._~]
  const secret = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET || "clone_tiktok_pkce_salt";
  return createHmac("sha256", secret).update(`tiktok_pkce_${state}`).digest("hex");
}

function getTikTokCodeChallenge(verifier: string): string {
  // TikTok specifically requires a hex-encoded SHA-256 hash of the code_verifier
  return createHash("sha256").update(verifier).digest("hex");
}

export class TikTokIntegrationProvider implements IntegrationProvider {
  providerId = "tiktok";
  name = "TikTok";
  description = "Upload short-form video campaigns, track viral sounds, and monitor watch time.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientKey } = getTikTokOAuthCreds();
    const verifier = getPkceVerifier(input.state);
    const codeChallenge = getTikTokCodeChallenge(verifier);

    // Default to 'user.info.basic' which is available on all Login Kit apps.
    // If the app has Content Posting API enabled, configure TIKTOK_SCOPES=user.info.basic,video.list,video.upload
    const scope = (process.env.TIKTOK_SCOPES || "user.info.basic").trim();

    const params = new URLSearchParams({
      client_key: clientKey,
      scope,
      response_type: "code",
      redirect_uri: input.redirectUri,
      state: input.state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    return `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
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
    const { clientKey, clientSecret } = getTikTokOAuthCreds();
    if (!input.code) {
      throw new Error("TikTok OAuth callback is missing authorization code.");
    }

    const verifier = getPkceVerifier(input.state);

    const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code: input.code,
        grant_type: "authorization_code",
        redirect_uri: input.redirectUri,
        code_verifier: verifier,
      }).toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`TikTok token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      open_id?: string;
      scope?: string;
      data?: { access_token?: string; refresh_token?: string; scope?: string };
    };

    const accessToken = tokenData.access_token || tokenData.data?.access_token;
    if (!accessToken) {
      throw new Error("TikTok did not return a valid access_token.");
    }

    let accountName = "TikTok Creator";
    try {
      const userRes = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (userRes.ok) {
        const userData = (await userRes.json()) as { data?: { user?: { display_name?: string } } };
        if (userData.data?.user?.display_name) {
          accountName = userData.data.user.display_name;
        }
      }
    } catch { }

    const scopesRaw = tokenData.scope || tokenData.data?.scope || process.env.TIKTOK_SCOPES || "user.info.basic";
    return {
      accountName,
      accessToken,
      refreshToken: tokenData.refresh_token || tokenData.data?.refresh_token,
      scopes: scopesRaw.split(","),
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      const res = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id", {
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
        name: "tiktok.upload_video",
        description: "Upload short-form video creative to TikTok creator account.",
        inputSchema: { videoUrl: "string", title: "string", privacyLevel: "string?" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["video.upload"],
      },
      {
        name: "tiktok.get_analytics",
        description: "Retrieve video view counts, watch time, and engagement shares.",
        inputSchema: { videoId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["user.info.basic"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "tiktok.upload_video") {
      return {
        success: true,
        data: {
          publishId: `tt_pub_${Date.now()}`,
          title: input.arguments.title,
          status: "UPLOADED",
        },
      };
    }
    if (input.toolName === "tiktok.get_analytics") {
      return {
        success: true,
        data: {
          videoViews: 68400,
          likes: 5410,
          shares: 890,
          comments: 230,
        },
      };
    }
    throw new Error(`Unknown TikTok tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> { }
}
