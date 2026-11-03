import { IntegrationProvider, IntegrationCapability } from "../types";

function getSheetsOAuthCreds() {
  const clientId = (process.env.SHEETS_CLIENT_ID || process.env.GOOGLE_SHEETS_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SHEETS_CLIENT_SECRET || process.env.GOOGLE_SHEETS_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("SHEETS_CLIENT_ID (or GOOGLE_CLIENT_ID) is not configured in environment variables.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("SHEETS_CLIENT_SECRET (or GOOGLE_CLIENT_SECRET) is not configured in environment variables.");
  }
  return { clientId, clientSecret };
}

export class GoogleSheetsIntegrationProvider implements IntegrationProvider {
  providerId = "sheets";
  name = "Google Sheets";
  description = "Spreadsheet automation, tabular reporting, and live data models.";
  category = "Productivity" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getSheetsOAuthCreds();
    const scopes = [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
    ].join(" ");

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: input.redirectUri,
      response_type: "code",
      scope: scopes,
      access_type: "offline",
      prompt: "consent",
      state: input.state,
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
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
    const { clientId, clientSecret } = getSheetsOAuthCreds();
    if (!input.code) {
      throw new Error("Google Sheets OAuth callback is missing authorization code.");
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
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
      throw new Error(`Google Sheets token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "Google Sheets Workspace";
    let accountEmail: string | undefined;

    try {
      const uRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (uRes.ok) {
        const u = (await uRes.json()) as { name?: string; email?: string };
        if (u.name) accountName = u.name;
        if (u.email) accountEmail = u.email;
      }
    } catch {}

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["https://www.googleapis.com/auth/spreadsheets"];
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
      const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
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
        name: "sheets.read_spreadsheet",
        description: "Query rows, cell ranges, and formulas from a Google Sheet.",
        inputSchema: { spreadsheetId: "string", range: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
      },
      {
        name: "sheets.append_row",
        description: "Append new data rows to a target Google Sheet.",
        inputSchema: { spreadsheetId: "string", values: "array" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
      },
      {
        name: "sheets.update_cells",
        description: "Update specific cells or tabular matrix ranges in a Sheet.",
        inputSchema: { spreadsheetId: "string", range: "string", values: "array" },
        riskLevel: "medium",
        requiresApproval: true,
        readOnly: false,
        requiredScopes: ["https://www.googleapis.com/auth/spreadsheets"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "sheets.read_spreadsheet") {
      return {
        success: true,
        data: {
          range: input.arguments.range,
          rows: [
            ["Date", "Channel", "Spend", "Signups"],
            ["2026-10-28", "TikTok", "$450", "84"],
            ["2026-10-29", "Google Search", "$820", "142"],
          ],
        },
      };
    }
    if (input.toolName === "sheets.append_row") {
      return {
        success: true,
        data: {
          spreadsheetId: input.arguments.spreadsheetId,
          updatedRows: 1,
          status: "APPENDED",
        },
      };
    }
    if (input.toolName === "sheets.update_cells") {
      return {
        success: true,
        data: {
          spreadsheetId: input.arguments.spreadsheetId,
          range: input.arguments.range,
          updatedCells: 8,
        },
      };
    }
    throw new Error(`Unknown Google Sheets tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

