import { createHash, createHmac } from "crypto";
import { IntegrationProvider, IntegrationCapability } from "../types";

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']|["']$/g, "");
}

function getXOAuthCreds() {
  const clientId = cleanEnv(process.env.X_CLIENT_ID || process.env.TWITTER_CLIENT_ID);
  const clientSecret = cleanEnv(process.env.X_CLIENT_SECRET || process.env.TWITTER_CLIENT_SECRET);
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("X_CLIENT_ID (or TWITTER_CLIENT_ID) is not configured. Create a developer project at developer.x.com.");
  }
  return { clientId, clientSecret };
}

function getPkceVerifier(state: string): string {
  // RFC 7636 requires code_verifier between 43 and 128 unreserved characters [A-Za-z0-9-._~]
  const secret = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET || "clone_x_pkce_salt";
  return createHmac("sha256", secret).update(`x_pkce_${state}`).digest("hex");
}

function getPkceChallenge(verifier: string): string {
  // RFC 7636 S256: base64url(SHA256(code_verifier)) without padding
  return createHash("sha256")
    .update(verifier)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export class XIntegrationProvider implements IntegrationProvider {
  providerId = "x";
  name = "X (Twitter)";
  description = "Real-time announcements, thread publication, and social listening.";
  category = "Social media" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getXOAuthCreds();
    const verifier = getPkceVerifier(input.state);
    const codeChallenge = getPkceChallenge(verifier);
    const scope = cleanEnv(process.env.X_SCOPES || process.env.TWITTER_SCOPES) || "tweet.read tweet.write users.read offline.access";

    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: input.redirectUri,
      scope,
      state: input.state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    // Use RFC 3986 %20 space encoding (not +) for X OAuth 2.0 scope compatibility
    return `https://x.com/i/oauth2/authorize?${params.toString().replace(/\+/g, "%20")}`;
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
    const { clientId, clientSecret } = getXOAuthCreds();
    if (!input.code) {
      throw new Error("X OAuth callback is missing authorization code.");
    }

    const verifier = getPkceVerifier(input.state);
    const bodyParams = new URLSearchParams({
      code: input.code,
      grant_type: "authorization_code",
      client_id: clientId,
      redirect_uri: input.redirectUri,
      code_verifier: verifier,
    });

    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };

    if (clientSecret) {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      headers["Authorization"] = `Basic ${basicAuth}`;
    }

    const tokenRes = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers,
      body: bodyParams.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      throw new Error(`X token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "X Account";
    try {
      const userRes = await fetch("https://api.x.com/2/users/me", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userRes.ok) {
        const u = (await userRes.json()) as { data?: { username?: string; name?: string } };
        if (u.data?.username) {
          accountName = `@${u.data.username}`;
        } else if (u.data?.name) {
          accountName = u.data.name;
        }
      }
    } catch {}

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["tweet.read", "tweet.write", "users.read"];
    return {
      accountName,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      scopes,
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    try {
      const res = await fetch("https://api.x.com/2/users/me", {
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
        name: "x.post_tweet",
        description: "Post a status update, announcement, or thread reply on X.",
        inputSchema: { text: "string", replyToTweetId: "string?" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["tweet.write"],
      },
      {
        name: "x.reply_tweet",
        description: "Reply directly to an existing post or customer question.",
        inputSchema: { tweetId: "string", text: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["tweet.write"],
      },
      {
        name: "x.search_tweets",
        description: "Search recent tweets and brand keywords across X.",
        inputSchema: { query: "string", maxResults: "number?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["tweet.read"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    const accessToken = String(input.arguments?.accessToken || "").trim();
    if (!accessToken) {
      return {
        success: false,
        data: null,
        error: "X (Twitter) is not connected with a valid access token. Connect X in Integrations settings.",
      };
    }

    if (input.toolName === "x.post_tweet") {
      const text = String(input.arguments?.text || "").trim();
      if (!text) {
        return { success: false, data: null, error: "x.post_tweet requires non-empty 'text'." };
      }
      const res = await fetch("https://api.x.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: text.slice(0, 280) }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          data: null,
          error: `X post_tweet failed (${res.status}): ${errText.slice(0, 300)}`,
        };
      }
      const payload = (await res.json()) as { data?: { id?: string; text?: string } };
      const tweetId = payload?.data?.id || "";
      return {
        success: true,
        data: {
          tweetId,
          text: payload?.data?.text || text,
          url: tweetId ? `https://x.com/i/web/status/${tweetId}` : "",
          publishedAt: new Date().toISOString(),
        },
      };
    }

    if (input.toolName === "x.reply_tweet") {
      const tweetId = String(input.arguments?.tweetId || "").trim();
      const text = String(input.arguments?.text || "").trim();
      if (!tweetId || !text) {
        return { success: false, data: null, error: "x.reply_tweet requires 'tweetId' and 'text'." };
      }
      const res = await fetch("https://api.x.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: text.slice(0, 280),
          reply: { in_reply_to_tweet_id: tweetId },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          data: null,
          error: `X reply_tweet failed (${res.status}): ${errText.slice(0, 300)}`,
        };
      }
      const payload = (await res.json()) as { data?: { id?: string; text?: string } };
      const replyId = payload?.data?.id || "";
      return {
        success: true,
        data: {
          replyId,
          tweetId,
          text: payload?.data?.text || text,
          url: replyId ? `https://x.com/i/web/status/${replyId}` : "",
          publishedAt: new Date().toISOString(),
        },
      };
    }

    if (input.toolName === "x.search_tweets") {
      const query = String(input.arguments?.query || "").trim();
      if (!query) {
        return { success: false, data: null, error: "x.search_tweets requires 'query'." };
      }
      const maxResults = Math.max(10, Math.min(50, Number(input.arguments?.maxResults) || 10));
      const res = await fetch(
        `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=${maxResults}&tweet.fields=created_at,public_metrics,author_id`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        return {
          success: false,
          data: null,
          error: `X search_tweets failed (${res.status}): ${errText.slice(0, 300)}`,
        };
      }
      const payload = (await res.json()) as { data?: Array<{ id: string; text: string; author_id?: string; created_at?: string; public_metrics?: any }> };
      const tweets = Array.isArray(payload?.data) ? payload.data : [];
      return {
        success: true,
        data: {
          query,
          resultsCount: tweets.length,
          tweets: tweets.map((t) => ({
            id: t.id,
            text: t.text,
            authorId: t.author_id,
            createdAt: t.created_at,
            metrics: t.public_metrics,
            url: `https://x.com/i/web/status/${t.id}`,
          })),
        },
      };
    }
    throw new Error(`Unknown X tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}
