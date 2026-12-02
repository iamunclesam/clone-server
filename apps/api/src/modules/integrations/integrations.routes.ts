import { FastifyInstance } from "fastify";
import { prisma } from "@clone/database";
import { requireAuth } from "../../middleware/auth";
import { IntegrationRegistry } from "@clone/integration-framework";
import { randomBytes, createCipheriv, createDecipheriv } from "crypto";
import { z } from "zod";

const ENCRYPTION_KEY = Buffer.from(process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY || "0".repeat(64), "hex");

function encryptToken(token: string): string {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

async function guardCompanyAccess(companyId: string, userId: string, reply: any, requestId: string) {
  const m = await prisma.membership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  if (!m) { reply.status(403).send({ success: false, error: { code: "FORBIDDEN", message: "Access denied", requestId } }); return null; }
  return m;
}

function isDemoConnectedAccount(connection: any): boolean {
  const token = String(connection?.encryptedToken || "");
  const name = String(connection?.accountName || "");
  const email = String(connection?.accountEmail || "");

  // Any mock token or Acme placeholder accounts
  if (
    token.startsWith("enc_github_token") ||
    token.startsWith("enc_slack_token") ||
    token.includes("_mock_") ||
    token.includes("mock_")
  ) {
    return true;
  }
  if (
    name === "Acme-Org" ||
    name === "Acme-GitHub-Org" ||
    name === "Acme Workspace" ||
    name === "Acme HubSpot CRM" ||
    name === "Google Calendar Workspace" ||
    name === "Acme Knowledge Workspace" ||
    name === "Acme Linear Team"
  ) {
    return true;
  }
  if (
    email === "devops@acme.com" ||
    email === "bot@acme.slack.com" ||
    email === "sales@acme.com" ||
    email === "calendar@acme.com" ||
    email === "docs@acme.com" ||
    email === "pm@acme.com" ||
    email === "crm@hubspot.com"
  ) {
    return true;
  }

  return false;
}

function oauthRedirectUri(provider: string): string {
  const upper = provider.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  const isGoogle = ["gmail", "calendar", "gdrive", "google_drive", "youtube", "sheets", "google_sheets"].includes(provider);
  const explicit = process.env[`${upper}_REDIRECT_URI`] ||
    (provider === "github" ? process.env.GITHUB_OAUTH_REDIRECT_URI : undefined) ||
    (provider === "x" ? process.env.TWITTER_REDIRECT_URI : undefined) ||
    (provider === "gdrive" ? (process.env.GOOGLE_DRIVE_REDIRECT_URI || process.env.GDRIVE_REDIRECT_URI) : undefined) ||
    (provider === "sheets" ? (process.env.GOOGLE_SHEETS_REDIRECT_URI || process.env.SHEETS_REDIRECT_URI) : undefined) ||
    (provider === "calendar" ? (process.env.GOOGLE_CALENDAR_REDIRECT_URI || process.env.CALENDAR_REDIRECT_URI) : undefined) ||
    (isGoogle ? (process.env.GOOGLE_REDIRECT_URI || process.env.GOOGLE_OAUTH_REDIRECT_URI) : undefined);
  if (explicit) return explicit.trim();
  const apiUrl = (process.env.API_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:4000")
    .trim()
    .replace(/\/+$/, "");
  return `${apiUrl}/api/v1/integrations/${provider}/callback`;
}

function inferPermissionLevel(scopes: string[], capabilities: any[]): "READ_ONLY" | "READ_WRITE" | "EXECUTE" {
  const joined = scopes.join(" ").toLowerCase();
  if (
    joined.includes("write") ||
    joined.includes("repo") ||
    joined.includes("send") ||
    joined.includes("admin") ||
    joined.includes("modify") ||
    joined.includes("compose")
  ) {
    return "READ_WRITE";
  }
  const hasWriteCap = capabilities.some((c: any) => !c.readOnly);
  if (scopes.length > 0 && !joined.includes("read") && hasWriteCap) {
    return "READ_WRITE";
  }
  return "READ_ONLY";
}

function sanitizeConnection(connection: any) {
  if (!connection) return null;
  const scopesList = Array.isArray(connection.grantedScopes) && connection.grantedScopes.length > 0
    ? connection.grantedScopes
    : String(connection.scopes || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
  return {
    id: connection.id,
    companyId: connection.companyId,
    provider: connection.provider,
    accountName: connection.accountName,
    accountEmail: connection.accountEmail,
    scopes: connection.scopes || scopesList.join(","),
    grantedScopes: scopesList,
    permissionLevel: connection.permissionLevel || inferPermissionLevel(scopesList, []),
    status: connection.status,
    operationalScope: connection.operationalScope,
    lastSyncAt: connection.lastSyncAt || null,
    lastSyncStatus: connection.lastSyncStatus || "NEVER",
    validatedAt: connection.validatedAt || connection.updatedAt || connection.createdAt || null,
    lastError: connection.lastError || null,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}

function getRecoveryInstructions(providerId: string, errorMsg?: string): string {
  const upper = providerId.toUpperCase().replace(/[^A-Z0-9]/g, "_");
  if (errorMsg && errorMsg.toLowerCase().includes("state")) {
    return `Your OAuth authorization session expired or was already used. Click "Connect ${providerId}" again to start a fresh authorization flow.`;
  }
  if (errorMsg && (errorMsg.toLowerCase().includes("denied") || errorMsg.toLowerCase().includes("access_denied"))) {
    return `Authorization was cancelled in ${providerId}. Click "Retry Connection" and approve the requested read/write scopes, or click "Skip for now" to continue onboarding.`;
  }
  return `Ensure ${upper}_CLIENT_ID and ${upper}_CLIENT_SECRET are configured in your environment and the callback URL (${oauthRedirectUri(providerId)}) is registered in your ${providerId} OAuth app settings, or skip this optional integration for now.`;
}

function evaluateProviderRecommendation(providerId: string, company: any): { recommended: boolean; reason: string; priority: number } {
  const id = providerId.toLowerCase();
  const contextText = [
    company?.productDescription || "",
    company?.businessStage || "",
    ...(Array.isArray(company?.goals) ? company.goals : []),
    ...(Array.isArray(company?.challenges) ? company.challenges : []),
  ]
    .join(" ")
    .toLowerCase();

  if (id === "github" || id === "gitlab" || id === "vercel") {
    return {
      recommended: true,
      reason:
        id === "vercel"
          ? "Recommended to monitor preview and production deployments, inspect build logs, and manage safe rollbacks."
          : company?.githubRepo
            ? `Recommended to inspect ${company.githubRepo} architecture, README, open issues, and pull requests.`
            : "Recommended for inspecting codebase architecture, package manifests, recent commits, issues, and PRs.",
      priority: id === "vercel" ? 2 : 1,
    };
  }
  if (id === "linear" || id === "jira") {
    return {
      recommended: true,
      reason: "Recommended for discovering active product roadmap tasks, engineering backlog, and blockers.",
      priority: 2,
    };
  }
  if (id === "gmail" || id === "google_calendar" || id === "calendar" || id === "google_drive" || id === "gdrive" || id === "notion" || id === "sheets") {
    return {
      recommended: true,
      reason: "Recommended for indexing product docs, tabular data, founder communications, and file storage context.",
      priority: 3,
    };
  }
  if (id === "slack") {
    return {
      recommended: true,
      reason: "Recommended for team communication, real-time notifications, and approval alerts.",
      priority: 4,
    };
  }
  if (id === "facebook" || id === "instagram" || id === "tiktok" || id === "x" || id === "youtube" || id === "linkedin" || id === "canva") {
    const hasSocialFocus = /social|marketing|brand|audience|content|growth|creative|video/.test(contextText);
    return {
      recommended: true,
      reason: hasSocialFocus
        ? "Strongly recommended for multi-channel publishing, audience growth, and creative asset delivery."
        : "Recommended for brand updates, social listening, and visual media distribution.",
      priority: hasSocialFocus ? 3 : 7,
    };
  }
  if (id === "sentry") {
    const hasReliabilityFocus = /bug|incident|error|stability|sentry|crash|debt/.test(contextText);
    return {
      recommended: true,
      reason: hasReliabilityFocus
        ? "Strongly recommended based on your reliability/bug challenges to track production incidents."
        : "Recommended for monitoring production exceptions and reliability risks.",
      priority: hasReliabilityFocus ? 2 : 5,
    };
  }
  if (id === "stripe" || id === "hubspot" || id === "posthog" || id === "mixpanel") {
    const hasGrowthFocus = /growth|revenue|sales|customer|marketing|gtm|churn|pricing/.test(contextText);
    return {
      recommended: true,
      reason: hasGrowthFocus
        ? "Strongly recommended based on your growth and revenue goals to surface business & customer insights."
        : "Recommended for revenue, customer pipeline, and product analytics insights.",
      priority: hasGrowthFocus ? 2 : 6,
    };
  }
  return {
    recommended: false,
    reason: "Optional integration for extended workflow automation.",
    priority: 10,
  };
}

export async function integrationsRoutes(app: FastifyInstance) {
  const registry = IntegrationRegistry.getInstance();

  // GET /companies/:companyId/integrations
  app.get("/companies/:companyId/integrations", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId } = request.params as { companyId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    const connections = await prisma.connectedAccount.findMany({ where: { companyId }, orderBy: { connectedAt: "desc" } });
    const live = [];
    for (const connection of connections || []) {
      if (isDemoConnectedAccount(connection)) {
        if (connection.status === "CONNECTED") {
          await prisma.connectedAccount.update({ where: { id: connection.id }, data: { status: "DISCONNECTED" } }).catch(() => null);
        }
        continue;
      }
      live.push(connection);
    }

    const sanitizedConnections = live.map(sanitizeConnection).filter(Boolean);
    const catalog = [];
    for (const provider of registry.getAllProviders()) {
      const capabilities = await provider.getCapabilities("").catch(() => []);
      const readOnlyCapabilities = capabilities.filter((c: any) => Boolean(c.readOnly));
      const writeExecuteCapabilities = capabilities.filter((c: any) => !c.readOnly);
      const connection = sanitizedConnections.find(
        (c: any) => String(c.provider || "").toLowerCase() === provider.providerId && c.status === "CONNECTED"
      );
      const rec = evaluateProviderRecommendation(provider.providerId, company);
      catalog.push({
        providerId: provider.providerId,
        name: provider.name,
        description: provider.description,
        category: provider.category,
        capabilities,
        permissionsBreakdown: {
          readOnly: readOnlyCapabilities.map((c: any) => ({
            name: c.name,
            description: c.description,
            requiredScopes: c.requiredScopes || [],
          })),
          writeExecute: writeExecuteCapabilities.map((c: any) => ({
            name: c.name,
            description: c.description,
            riskLevel: c.riskLevel,
            requiresApproval: Boolean(c.requiresApproval),
            requiredScopes: c.requiredScopes || [],
          })),
        },
        recommended: rec.recommended,
        recommendationReason: rec.reason,
        recommendationPriority: rec.priority,
        recoveryInstructions: getRecoveryInstructions(provider.providerId),
        connected: Boolean(connection),
        connection: connection || null,
      });
    }
    catalog.sort((a, b) => {
      if (a.connected !== b.connected) return a.connected ? -1 : 1;
      return a.recommendationPriority - b.recommendationPriority;
    });
    return reply.send({ success: true, data: { connections: sanitizedConnections, catalog }, requestId: request.id });
  });

  // POST /companies/:companyId/integrations/:provider/connect — initiate OAuth
  app.post("/companies/:companyId/integrations/:provider/connect", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, provider } = request.params as { companyId: string; provider: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    const body = (request.body as { returnTo?: string } | undefined) || {};
    const integrationProvider = registry.getProvider(provider);
    if (!integrationProvider) {
      return reply.status(404).send({
        success: false,
        error: {
          code: "PROVIDER_NOT_FOUND",
          message: `Integration "${provider}" is not supported`,
          recoveryInstructions: "Select a supported integration from the catalog or skip optional integrations.",
          requestId: request.id,
        },
      });
    }

    const canonicalProvider = integrationProvider.providerId;

    try {
      const stateToken = randomBytes(32).toString("hex");
      const redirectUri = oauthRedirectUri(canonicalProvider);

      await prisma.oAuthState.create({
        data: {
          stateToken,
          companyId,
          userId: request.user!.userId,
          provider: canonicalProvider,
          redirectUri,
          returnTo: body.returnTo || undefined,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });

      const authUrl = await integrationProvider.getAuthorizationUrl({ companyId, userId: request.user!.userId, redirectUri, state: stateToken });
      return reply.send({ success: true, data: { authorizationUrl: authUrl, provider: canonicalProvider, redirectUri }, requestId: request.id });
    } catch (err: any) {
      request.log.error({ err }, "Failed to initiate OAuth");
      return reply.status(500).send({
        success: false,
        error: {
          code: "OAUTH_INIT_FAILED",
          message: err?.message || `Could not start ${provider} OAuth`,
          recoveryInstructions: getRecoveryInstructions(provider, err?.message),
          requestId: request.id,
        },
      });
    }
  });

  // GET /integrations/:provider/callback
  app.get("/integrations/:provider/callback", async (request, reply) => {
    const { provider } = request.params as { provider: string };
    const { code, state, error, error_description } = request.query as { code?: string; state?: string; error?: string; error_description?: string };
    const webUrl = process.env.WEB_URL || "http://localhost:3000";

    if (error) {
      const errMsg = encodeURIComponent(error_description || error);
      const recovery = encodeURIComponent(getRecoveryInstructions(provider, error_description || error));
      return reply.redirect(`${webUrl}/integrations/callback?provider=${provider}&status=error&error=${errMsg}&recovery=${recovery}`);
    }

    if (!code || !state) {
      const recovery = encodeURIComponent(getRecoveryInstructions(provider, "Missing OAuth code or state"));
      return reply.redirect(`${webUrl}/integrations/callback?provider=${provider}&status=error&error=Missing+OAuth+code+or+state&recovery=${recovery}`);
    }

    const oauthState = await prisma.oAuthState.findUnique({ where: { stateToken: state } });
    const isGoogleFamily = (p: string) => ["gmail", "calendar", "gdrive", "google_drive", "youtube", "sheets", "google_sheets", "google"].includes(p);
    const providerMatches = Boolean(
      oauthState &&
      (oauthState.provider === provider ||
       (isGoogleFamily(oauthState.provider) && isGoogleFamily(provider)))
    );

    if (!oauthState || oauthState.expiresAt < new Date() || !providerMatches) {
      const recovery = encodeURIComponent(getRecoveryInstructions(provider, "OAuth state is invalid or expired"));
      return reply.redirect(`${webUrl}/integrations/callback?provider=${provider}&status=error&error=OAuth+state+is+invalid+or+expired&recovery=${recovery}`);
    }

    const targetProvider = oauthState.provider;
    const returnToParam = oauthState.returnTo ? `&returnTo=${encodeURIComponent(oauthState.returnTo)}` : "";

    // Delete used state (prevent replay)
    await prisma.oAuthState.delete({ where: { stateToken: state } });

    const integrationProvider = IntegrationRegistry.getInstance().getProvider(targetProvider);
    if (!integrationProvider) {
      return reply.redirect(`${webUrl}/integrations/callback?provider=${targetProvider}&status=error&error=Unknown+provider${returnToParam}`);
    }

    let result: Awaited<ReturnType<typeof integrationProvider.handleCallback>>;
    try {
      result = await integrationProvider.handleCallback({ code, state, redirectUri: oauthState.redirectUri });
    } catch (err: any) {
      const errMsg = encodeURIComponent(err?.message || "OAuth token exchange failed");
      const recovery = encodeURIComponent(getRecoveryInstructions(targetProvider, err?.message));
      return reply.redirect(`${webUrl}/integrations/callback?provider=${targetProvider}&status=error&error=${errMsg}&recovery=${recovery}${returnToParam}`);
    }

    // Validate connection before marking CONNECTED
    if (!result || !result.accessToken || String(result.accessToken).trim().length === 0) {
      const recovery = encodeURIComponent(getRecoveryInstructions(targetProvider, "Empty access token returned by provider"));
      return reply.redirect(`${webUrl}/integrations/callback?provider=${targetProvider}&status=error&error=Invalid+credentials+returned+by+provider&recovery=${recovery}${returnToParam}`);
    }

    if (typeof (integrationProvider as any).validateToken === "function") {
      const isValid = await (integrationProvider as any).validateToken(result.accessToken).catch(() => false);
      if (!isValid) {
        const recovery = encodeURIComponent(getRecoveryInstructions(targetProvider, "Token validation check failed"));
        return reply.redirect(`${webUrl}/integrations/callback?provider=${targetProvider}&status=error&error=Provider+token+validation+failed&recovery=${recovery}${returnToParam}`);
      }
    }

    const capabilities = await integrationProvider.getCapabilities("").catch(() => []);
    const scopes = Array.isArray(result.scopes) ? result.scopes : [];
    const permissionLevel = inferPermissionLevel(scopes, capabilities);
    const encryptedToken = encryptToken(result.accessToken);
    const validatedAt = new Date();

    const existing = await prisma.connectedAccount.findFirst({
      where: { companyId: oauthState.companyId, provider: targetProvider },
    });

    if (existing) {
      await prisma.connectedAccount.update({
        where: { id: existing.id },
        data: {
          accountName: result.accountName,
          accountEmail: result.accountEmail,
          encryptedToken,
          refreshToken: result.refreshToken ? encryptToken(result.refreshToken) : existing.refreshToken,
          scopes: scopes.join(","),
          grantedScopes: scopes,
          permissionLevel,
          status: "CONNECTED",
          validatedAt,
          lastError: null,
        },
      });
    } else {
      await prisma.connectedAccount.create({
        data: {
          companyId: oauthState.companyId,
          provider: targetProvider,
          accountName: result.accountName,
          accountEmail: result.accountEmail,
          encryptedToken,
          refreshToken: result.refreshToken ? encryptToken(result.refreshToken) : null,
          scopes: scopes.join(","),
          grantedScopes: scopes,
          permissionLevel,
          status: "CONNECTED",
          lastSyncStatus: "NEVER",
          validatedAt,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        companyId: oauthState.companyId,
        userId: oauthState.userId,
        action: "INTEGRATION_CONNECTED",
        resource: targetProvider,
        result: "SUCCESS",
        metadata: JSON.stringify({ accountName: result.accountName, scopes, permissionLevel }),
      },
    });

    await prisma.activityLog.create({
      data: {
        companyId: oauthState.companyId,
        actorName: "Integration Gateway",
        action: "INTEGRATION_CONNECTED",
        resource: targetProvider,
        status: "COMPLETED",
        details: `Connected ${targetProvider} (${result.accountName}) with ${permissionLevel} access.`,
      },
    });

    return reply.redirect(`${webUrl}/integrations/callback?provider=${targetProvider}&status=success${returnToParam}`);
  });

  // POST /companies/:companyId/integrations/:connectionId/validate
  app.post("/companies/:companyId/integrations/:connectionId/validate", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, connectionId } = request.params as { companyId: string; connectionId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    const connection = await prisma.connectedAccount.findFirst({ where: { id: connectionId, companyId } });
    if (!connection) {
      return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Connection not found", requestId: request.id } });
    }
    if (isDemoConnectedAccount(connection) || !connection.encryptedToken) {
      await prisma.connectedAccount.update({
        where: { id: connectionId },
        data: { status: "DISCONNECTED", lastError: "Unverified or demo token rejected" },
      });
      return reply.status(400).send({
        success: false,
        error: {
          code: "INVALID_CONNECTION",
          message: "Connection credentials could not be verified",
          recoveryInstructions: getRecoveryInstructions(connection.provider),
          requestId: request.id,
        },
      });
    }

    const updated = await prisma.connectedAccount.update({
      where: { id: connectionId },
      data: { validatedAt: new Date(), status: "CONNECTED" },
    });
    return reply.send({ success: true, data: { connection: sanitizeConnection(updated), valid: true }, requestId: request.id });
  });

  // POST /companies/:companyId/integrations/:connectionId/disconnect
  app.post("/companies/:companyId/integrations/:connectionId/disconnect", { preHandler: [requireAuth] }, async (request, reply) => {
    const { companyId, connectionId } = request.params as { companyId: string; connectionId: string };
    if (!await guardCompanyAccess(companyId, request.user!.userId, reply, request.id)) return;

    const connection = await prisma.connectedAccount.findFirst({ where: { id: connectionId, companyId } });
    if (!connection) return reply.status(404).send({ success: false, error: { code: "NOT_FOUND", message: "Connection not found", requestId: request.id } });

    await prisma.connectedAccount.update({ where: { id: connectionId }, data: { status: "DISCONNECTED" } });
    await prisma.auditLog.create({ data: { companyId, userId: request.user!.userId, action: "INTEGRATION_DISCONNECTED", resource: connection.provider, result: "SUCCESS" } });

    return reply.send({ success: true, data: { message: "Integration disconnected" }, requestId: request.id });
  });
}
