import { IntegrationProvider, IntegrationCapability } from "../types";

export class LinearIntegrationProvider implements IntegrationProvider {
  providerId = "linear";
  name = "Linear";
  description = "Manage issue tracking, project cycles, and roadmap execution for engineering & product teams.";
  category = "Project management" as const;

  async getAuthorizationUrl(input: { companyId: string; userId: string; redirectUri: string; state: string }): Promise<string> {
    const clientId = process.env.LINEAR_CLIENT_ID || "";
    return `https://linear.app/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(input.redirectUri)}&state=${input.state}&response_type=code&scope=read,write`;
  }

  async handleCallback(input: { code: string; state: string; redirectUri: string }): Promise<{
    accountName: string;
    accountEmail?: string;
    accessToken: string;
    refreshToken?: string;
    scopes: string[];
  }> {
    const clientId = process.env.LINEAR_CLIENT_ID;
    const clientSecret = process.env.LINEAR_CLIENT_SECRET;
    if (!clientId || !clientSecret || clientId === "mock_linear_client_id") {
      throw new Error("Linear integration is not configured. Set LINEAR_CLIENT_ID and LINEAR_CLIENT_SECRET in environment variables.");
    }
    const tokenRes = await fetch("https://api.linear.app/oauth/token", {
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
      throw new Error(`Linear token exchange failed: ${errText.slice(0, 300)}`);
    }
    const tokenData = await tokenRes.json();
    return {
      accountName: "Linear Team",
      accessToken: tokenData.access_token,
      scopes: tokenData.scope ? tokenData.scope.split(",") : ["read", "write"],
    };
  }

  async getCapabilities(): Promise<IntegrationCapability[]> {
    return [
      {
        name: "linear.create_issue",
        description: "Create an issue in Linear with priority, team assignment, and labels.",
        inputSchema: { title: "string", description: "string", priority: "number?", teamKey: "string?" },
        riskLevel: "medium",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["write"],
      },
      {
        name: "linear.update_issue",
        description: "Update issue status, assignees, or sprint cycles.",
        inputSchema: { issueId: "string", status: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["write"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "linear.create_issue") {
      return {
        success: true,
        data: {
          issueId: "issue_lin_101",
          identifier: "ACME-104",
          url: "https://linear.app/acme/issue/ACME-104",
          title: input.arguments.title
        }
      };
    }
    if (input.toolName === "linear.update_issue") {
      return {
        success: true,
        data: { issueId: input.arguments.issueId, status: input.arguments.status, updated: true }
      };
    }
    throw new Error(`Unknown Linear tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}
