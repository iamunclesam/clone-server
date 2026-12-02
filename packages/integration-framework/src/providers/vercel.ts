import { createHash, createHmac } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { IntegrationProvider, IntegrationCapability } from "../types";

const VERCEL_API = "https://api.vercel.com";

function cleanEnv(val?: string): string {
  return (val || "").trim().replace(/^["']|["']$/g, "");
}

function getVercelOAuthCreds() {
  let clientId = cleanEnv(process.env.VERCEL_CLIENT_ID);
  let clientSecret = cleanEnv(process.env.VERCEL_CLIENT_SECRET);
  let integrationSlug = cleanEnv(process.env.VERCEL_INTEGRATION_SLUG);

  // Dynamically read from nearest .env if added after API server startup
  if (!clientId || !clientSecret) {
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
          const idMatch = content.match(/^VERCEL_CLIENT_ID\s*=\s*(.*)$/m);
          const secretMatch = content.match(/^VERCEL_CLIENT_SECRET\s*=\s*(.*)$/m);
          const slugMatch = content.match(/^VERCEL_INTEGRATION_SLUG\s*=\s*(.*)$/m);
          if (idMatch && !clientId) clientId = cleanEnv(idMatch[1]);
          if (secretMatch && !clientSecret) clientSecret = cleanEnv(secretMatch[1]);
          if (slugMatch && !integrationSlug) integrationSlug = cleanEnv(slugMatch[1]);
        }
      }
    } catch {}
  }

  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error(
      "VERCEL_CLIENT_ID is not configured. Create a Vercel Integration or OAuth App in Vercel Dashboard and set VERCEL_CLIENT_ID and VERCEL_CLIENT_SECRET."
    );
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error(
      "VERCEL_CLIENT_SECRET is not configured. Set the Vercel OAuth Client Secret in your environment."
    );
  }

  return { clientId, clientSecret, integrationSlug };
}

function getPkceVerifier(state: string): string {
  const secret =
    process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    "clone_vercel_pkce_salt";
  return createHmac("sha256", secret).update(`vercel_pkce_${state}`).digest("hex");
}

function getPkceChallenge(verifier: string): string {
  return createHash("sha256")
    .update(verifier)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function toolToken(args: Record<string, unknown>): string {
  return String(args?.accessToken || "").trim();
}

async function vercelFetch(
  path: string,
  accessToken: string,
  init: RequestInit = {},
  teamId?: string
) {
  const base = path.startsWith("http") ? path : `${VERCEL_API}${path}`;
  const url = new URL(base);
  if (teamId && !url.searchParams.has("teamId")) {
    url.searchParams.set("teamId", teamId);
  }

  return fetch(url.toString(), {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

export class VercelIntegrationProvider implements IntegrationProvider {
  providerId = "vercel";
  name = "Vercel";
  description =
    "Inspect projects, monitor preview & production deployments, read build logs, and manage rollbacks.";
  category = "Cloud infrastructure" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId, integrationSlug } = getVercelOAuthCreds();

    // Mode A: Vercel Marketplace Integration flow (recommended for full team/project API access)
    if (integrationSlug) {
      const params = new URLSearchParams({
        state: input.state,
      });
      return `https://vercel.com/integrations/${encodeURIComponent(integrationSlug)}/new?${params.toString()}`;
    }

    // Mode B: Vercel OAuth 2.0 App ("Sign in with Vercel" / Vercel Apps) with RFC 7636 S256 PKCE
    const verifier = getPkceVerifier(input.state);
    const codeChallenge = getPkceChallenge(verifier);
    const scope = cleanEnv(process.env.VERCEL_SCOPES);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: input.redirectUri,
      response_type: "code",
      state: input.state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    if (scope) {
      params.set("scope", scope);
    }

    return `https://vercel.com/oauth/authorize?${params.toString().replace(/\+/g, "%20")}`;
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
    const { clientId, clientSecret, integrationSlug } = getVercelOAuthCreds();
    if (!input.code) {
      throw new Error("Vercel OAuth callback is missing authorization code.");
    }

    const verifier = getPkceVerifier(input.state);

    type VercelTokenResponse = {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
      token_type?: string;
      scope?: string;
      team_id?: string | null;
      user_id?: string;
      installation_id?: string;
      error?: string;
      error_description?: string;
    };

    const exchangeAt = async (endpoint: string, includePkce: boolean) => {
      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: input.code,
        redirect_uri: input.redirectUri,
      });
      if (includePkce) {
        body.set("grant_type", "authorization_code");
        body.set("code_verifier", verifier);
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
      });
      const text = await res.text();
      let parsed: VercelTokenResponse = {};
      try {
        parsed = JSON.parse(text);
      } catch {}
      return { ok: res.ok, status: res.status, text, parsed };
    };

    // Use Integration endpoint when VERCEL_INTEGRATION_SLUG is configured, otherwise Vercel OAuth 2.0 App endpoint with fallback
    let tokenResult = integrationSlug
      ? await exchangeAt(`${VERCEL_API}/v2/oauth/access_token`, false)
      : await exchangeAt(`${VERCEL_API}/login/oauth/token`, true);

    if ((!tokenResult.ok || !tokenResult.parsed.access_token) && !integrationSlug) {
      const fallback = await exchangeAt(`${VERCEL_API}/v2/oauth/access_token`, false);
      if (fallback.ok && fallback.parsed.access_token) {
        tokenResult = fallback;
      }
    }

    if (!tokenResult.ok || !tokenResult.parsed.access_token) {
      const desc =
        tokenResult.parsed.error_description ||
        tokenResult.parsed.error ||
        tokenResult.text.slice(0, 300);
      throw new Error(`Vercel token exchange failed (${tokenResult.status}): ${desc}`);
    }

    const accessToken = tokenResult.parsed.access_token;
    const teamId = tokenResult.parsed.team_id || undefined;

    let accountName = "Vercel Account";
    let accountEmail: string | undefined;

    // 1. Try Vercel REST API user endpoint (works for Integration tokens and OAuth apps with user:read)
    let profileLoaded = false;
    try {
      const userRes = await vercelFetch("/v2/user", accessToken);
      if (userRes.ok) {
        const data = (await userRes.json()) as {
          user?: { username?: string; name?: string; email?: string };
        };
        if (data.user?.name || data.user?.username) {
          accountName = data.user.name || data.user.username || accountName;
          profileLoaded = true;
        }
        if (data.user?.email) {
          accountEmail = data.user.email;
        }
      }
    } catch {}

    // 2. Fall back to Vercel OAuth 2.0 / OIDC userinfo endpoint
    if (!profileLoaded) {
      try {
        const oidcRes = await vercelFetch("/login/oauth/userinfo", accessToken);
        if (oidcRes.ok) {
          const info = (await oidcRes.json()) as {
            name?: string;
            preferred_username?: string;
            email?: string;
          };
          if (info.name || info.preferred_username || info.email) {
            accountName = info.name || info.preferred_username || info.email || accountName;
            profileLoaded = true;
          }
          if (info.email && !accountEmail) {
            accountEmail = info.email;
          }
        }
      } catch {}
    }

    // 3. Fall back to decoding OIDC id_token claims if present
    if (!profileLoaded && tokenResult.parsed.id_token) {
      try {
        const parts = tokenResult.parsed.id_token.split(".");
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
            name?: string;
            preferred_username?: string;
            email?: string;
          };
          if (payload.name || payload.preferred_username || payload.email) {
            accountName = payload.name || payload.preferred_username || payload.email || accountName;
          }
          if (payload.email && !accountEmail) {
            accountEmail = payload.email;
          }
        }
      } catch {}
    }

    if (teamId) {
      try {
        const teamRes = await vercelFetch(`/v2/teams/${encodeURIComponent(teamId)}`, accessToken);
        if (teamRes.ok) {
          const team = (await teamRes.json()) as { name?: string; slug?: string };
          const teamLabel = team.name || team.slug;
          if (teamLabel) {
            accountName = `${accountName} (${teamLabel})`;
          }
        }
      } catch {}
    }

    const scopes = tokenResult.parsed.scope
      ? tokenResult.parsed.scope
          .split(/[,\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : ["projects:read", "deployments:read", "deployments:write"];

    return {
      accountName,
      accountEmail,
      accessToken,
      refreshToken: tokenResult.parsed.refresh_token,
      scopes,
    };
  }

  async validateToken(accessToken: string): Promise<boolean> {
    const endpoints = ["/v2/user", "/login/oauth/userinfo", "/v9/projects?limit=1"];
    for (const ep of endpoints) {
      try {
        const res = await vercelFetch(ep, accessToken);
        if (res.ok) return true;
      } catch {}
    }

    // Final check via Vercel OAuth 2.0 token introspection endpoint
    try {
      const res = await fetch(`${VERCEL_API}/login/oauth/token/introspect`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({ token: accessToken }).toString(),
      });
      if (res.ok) {
        const data = (await res.json()) as { active?: boolean };
        if (data.active) return true;
      }
    } catch {}

    return false;
  }

  async getCapabilities(): Promise<IntegrationCapability[]> {
    return [
      {
        name: "vercel.list_projects",
        description: "List Vercel projects in the connected account or team.",
        inputSchema: { limit: "number?", search: "string?", teamId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["projects:read"],
      },
      {
        name: "vercel.get_project",
        description: "Get Vercel project details, framework, domains, and latest production targets.",
        inputSchema: { projectId: "string", teamId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["projects:read"],
      },
      {
        name: "vercel.list_deployments",
        description: "List recent Vercel preview and production deployments.",
        inputSchema: { projectId: "string?", limit: "number?", target: "string?", state: "string?", teamId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["deployments:read"],
      },
      {
        name: "vercel.get_deployment",
        description: "Get full status, URL, commit metadata, and state for a specific Vercel deployment.",
        inputSchema: { deploymentId: "string", teamId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["deployments:read"],
      },
      {
        name: "vercel.get_deployment_logs",
        description: "Retrieve recent build and runtime log events for a deployment.",
        inputSchema: { deploymentId: "string", limit: "number?", teamId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["deployments:read"],
      },
      {
        name: "vercel.create_deployment",
        description: "Trigger a new Vercel deployment or redeploy an existing deployment.",
        inputSchema: {
          name: "string",
          deploymentId: "string?",
          projectId: "string?",
          target: "string?",
          teamId: "string?",
        },
        riskLevel: "critical",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["deployments:write"],
      },
      {
        name: "vercel.rollback_deployment",
        description: "Roll a Vercel project back to a previous production deployment.",
        inputSchema: { projectId: "string", deploymentId: "string", teamId: "string?" },
        riskLevel: "critical",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["deployments:write"],
      },
      {
        name: "vercel.cancel_deployment",
        description: "Cancel an in-progress Vercel deployment.",
        inputSchema: { deploymentId: "string", teamId: "string?" },
        riskLevel: "high",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["deployments:write"],
      },
    ];
  }

  async executeTool(input: {
    connectionId: string;
    toolName: string;
    arguments: Record<string, unknown>;
    employeeId: string;
    companyId: string;
  }) {
    const accessToken = toolToken(input.arguments);
    const teamId = input.arguments?.teamId ? String(input.arguments.teamId).trim() : undefined;

    if (!accessToken) {
      return {
        success: false,
        data: null,
        error: "No Vercel access token found. Connect or reconnect Vercel in Integrations.",
      };
    }

    if (input.toolName === "vercel.list_projects") {
      const limit = Math.max(1, Math.min(50, Number(input.arguments.limit) || 20));
      const qs = new URLSearchParams({ limit: String(limit) });
      if (input.arguments.search) qs.set("search", String(input.arguments.search));
      const res = await vercelFetch(`/v9/projects?${qs.toString()}`, accessToken, {}, teamId);
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel list projects failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const data = (await res.json()) as {
        projects?: Array<{
          id: string;
          name: string;
          framework?: string | null;
          updatedAt?: number;
          link?: { type?: string; repo?: string; org?: string };
        }>;
      };
      return {
        success: true,
        data: {
          projects: (data.projects || []).map((p) => ({
            id: p.id,
            name: p.name,
            framework: p.framework || null,
            repo: p.link?.org && p.link?.repo ? `${p.link.org}/${p.link.repo}` : p.link?.repo || null,
            updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : null,
          })),
        },
      };
    }

    if (input.toolName === "vercel.get_project") {
      const projectId = String(input.arguments.projectId || input.arguments.idOrName || "").trim();
      if (!projectId) {
        return { success: false, data: null, error: "vercel.get_project requires projectId." };
      }
      const res = await vercelFetch(`/v9/projects/${encodeURIComponent(projectId)}`, accessToken, {}, teamId);
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel get project failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const project = (await res.json()) as any;
      return {
        success: true,
        data: {
          id: project.id,
          name: project.name,
          framework: project.framework || null,
          nodeVersion: project.nodeVersion || null,
          live: Boolean(project.targets?.production),
          productionUrl: project.targets?.production?.url
            ? `https://${project.targets.production.url}`
            : null,
          updatedAt: project.updatedAt ? new Date(project.updatedAt).toISOString() : null,
        },
      };
    }

    if (input.toolName === "vercel.list_deployments") {
      const limit = Math.max(1, Math.min(50, Number(input.arguments.limit) || 15));
      const qs = new URLSearchParams({ limit: String(limit) });
      if (input.arguments.projectId) qs.set("projectId", String(input.arguments.projectId));
      if (input.arguments.target) qs.set("target", String(input.arguments.target));
      if (input.arguments.state) qs.set("state", String(input.arguments.state));

      const res = await vercelFetch(`/v6/deployments?${qs.toString()}`, accessToken, {}, teamId);
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel list deployments failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const data = (await res.json()) as { deployments?: Array<any> };
      return {
        success: true,
        data: {
          deployments: (data.deployments || []).map((d) => ({
            uid: d.uid,
            name: d.name,
            url: d.url ? `https://${d.url}` : null,
            state: d.state || d.readyState,
            target: d.target || "preview",
            createdAt: d.created ? new Date(d.created).toISOString() : null,
            commitMessage: d.meta?.githubCommitMessage || d.meta?.gitCommitMessage || null,
            branch: d.meta?.githubCommitRef || d.meta?.gitCommitRef || null,
          })),
        },
      };
    }

    if (input.toolName === "vercel.get_deployment") {
      const deploymentId = String(input.arguments.deploymentId || input.arguments.idOrUrl || "").trim();
      if (!deploymentId) {
        return { success: false, data: null, error: "vercel.get_deployment requires deploymentId." };
      }
      const res = await vercelFetch(`/v13/deployments/${encodeURIComponent(deploymentId)}`, accessToken, {}, teamId);
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel get deployment failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const d = (await res.json()) as any;
      return {
        success: true,
        data: {
          id: d.id,
          name: d.name,
          url: d.url ? `https://${d.url}` : null,
          readyState: d.readyState || d.status,
          target: d.target || "preview",
          inspectorUrl: d.inspectorUrl || null,
          createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : null,
          errorMessage: d.errorMessage || null,
        },
      };
    }

    if (input.toolName === "vercel.get_deployment_logs") {
      const deploymentId = String(input.arguments.deploymentId || "").trim();
      if (!deploymentId) {
        return { success: false, data: null, error: "vercel.get_deployment_logs requires deploymentId." };
      }
      const limit = Math.max(1, Math.min(200, Number(input.arguments.limit) || 50));
      const res = await vercelFetch(
        `/v3/deployments/${encodeURIComponent(deploymentId)}/events?limit=${limit}`,
        accessToken,
        {},
        teamId
      );
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel deployment logs failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const events = (await res.json()) as Array<any>;
      return {
        success: true,
        data: {
          deploymentId,
          events: (Array.isArray(events) ? events : []).map((ev) => ({
            type: ev.type,
            created: ev.created ? new Date(ev.created).toISOString() : null,
            text: ev.payload?.text || ev.text || "",
          })),
        },
      };
    }

    if (input.toolName === "vercel.create_deployment") {
      const name = String(input.arguments.name || "").trim();
      const deploymentId = input.arguments.deploymentId ? String(input.arguments.deploymentId).trim() : undefined;
      const projectId = input.arguments.projectId ? String(input.arguments.projectId).trim() : undefined;
      const target = input.arguments.target ? String(input.arguments.target).trim() : "production";

      if (!name) {
        return { success: false, data: null, error: "vercel.create_deployment requires project name." };
      }

      const payload: Record<string, unknown> = { name, target };
      if (deploymentId) payload.deploymentId = deploymentId;
      if (projectId) payload.project = projectId;

      const res = await vercelFetch(
        "/v13/deployments?forceNew=1",
        accessToken,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        teamId
      );
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel create deployment failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const created = (await res.json()) as any;
      return {
        success: true,
        data: {
          id: created.id,
          name: created.name,
          url: created.url ? `https://${created.url}` : null,
          readyState: created.readyState || created.status,
          inspectorUrl: created.inspectorUrl || null,
        },
      };
    }

    if (input.toolName === "vercel.rollback_deployment") {
      const projectId = String(input.arguments.projectId || "").trim();
      const deploymentId = String(input.arguments.deploymentId || "").trim();
      if (!projectId || !deploymentId) {
        return {
          success: false,
          data: null,
          error: "vercel.rollback_deployment requires projectId and deploymentId.",
        };
      }
      const res = await vercelFetch(
        `/v9/projects/${encodeURIComponent(projectId)}/rollback/${encodeURIComponent(deploymentId)}`,
        accessToken,
        { method: "POST" },
        teamId
      );
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel rollback failed (${res.status}): ${err.slice(0, 300)}` };
      }
      return {
        success: true,
        data: { projectId, deploymentId, rolledBack: true },
      };
    }

    if (input.toolName === "vercel.cancel_deployment") {
      const deploymentId = String(input.arguments.deploymentId || "").trim();
      if (!deploymentId) {
        return { success: false, data: null, error: "vercel.cancel_deployment requires deploymentId." };
      }
      const res = await vercelFetch(
        `/v12/deployments/${encodeURIComponent(deploymentId)}/cancel`,
        accessToken,
        { method: "PATCH" },
        teamId
      );
      if (!res.ok) {
        const err = await res.text();
        return { success: false, data: null, error: `Vercel cancel deployment failed (${res.status}): ${err.slice(0, 300)}` };
      }
      const cancelled = (await res.json()) as any;
      return {
        success: true,
        data: {
          id: cancelled.id || deploymentId,
          readyState: cancelled.readyState || "CANCELED",
          canceled: true,
        },
      };
    }

    throw new Error(`Unknown Vercel tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}
