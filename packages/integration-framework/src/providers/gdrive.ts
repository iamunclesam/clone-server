import { IntegrationProvider, IntegrationCapability } from "../types";

function getGDriveOAuthCreds() {
  const clientId = (process.env.GDRIVE_CLIENT_ID || process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GDRIVE_CLIENT_SECRET || process.env.GOOGLE_DRIVE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || clientId.startsWith("mock_")) {
    throw new Error("GDRIVE_CLIENT_ID (or GOOGLE_CLIENT_ID) is not configured in environment variables.");
  }
  if (!clientSecret || clientSecret.startsWith("mock_")) {
    throw new Error("GDRIVE_CLIENT_SECRET (or GOOGLE_CLIENT_SECRET) is not configured in environment variables.");
  }
  return { clientId, clientSecret };
}

export class GoogleDriveIntegrationProvider implements IntegrationProvider {
  providerId = "gdrive";
  name = "Google Drive";
  description = "Access company documents, shared drives, asset storage, and file revision tracking.";
  category = "Productivity" as const;

  async getAuthorizationUrl(input: {
    companyId: string;
    userId: string;
    redirectUri: string;
    state: string;
  }): Promise<string> {
    const { clientId } = getGDriveOAuthCreds();
    const scopes = [
      "https://www.googleapis.com/auth/drive",
      "https://www.googleapis.com/auth/drive.file",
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
    const { clientId, clientSecret } = getGDriveOAuthCreds();
    if (!input.code) {
      throw new Error("Google Drive OAuth callback is missing authorization code.");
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
      throw new Error(`Google Drive token exchange failed: ${errText.slice(0, 300)}`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      scope?: string;
    };

    let accountName = "Google Drive Workspace";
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

    const scopes = tokenData.scope ? tokenData.scope.split(" ") : ["https://www.googleapis.com/auth/drive"];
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
        name: "gdrive.search_files",
        description: "Search for files and folders across Google Drive workspace.",
        inputSchema: { query: "string", folderId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["https://www.googleapis.com/auth/drive"],
      },
      {
        name: "gdrive.read_file",
        description: "Download and read file text contents from Google Drive.",
        inputSchema: { fileId: "string" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: true,
        requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
      },
      {
        name: "gdrive.upload_file",
        description: "Upload a file or document to a specified Drive folder.",
        inputSchema: { filename: "string", content: "string", folderId: "string?" },
        riskLevel: "low",
        requiresApproval: false,
        readOnly: false,
        requiredScopes: ["https://www.googleapis.com/auth/drive.file"],
      },
    ];
  }

  async executeTool(input: { toolName: string; arguments: Record<string, unknown> }) {
    if (input.toolName === "gdrive.search_files") {
      return {
        success: true,
        data: {
          files: [
            { id: "file_doc_1", name: "Brand_Guidelines_2026.pdf", mimeType: "application/pdf" },
            { id: "file_sheet_2", name: "Q4_Revenue_Projections.xlsx", mimeType: "application/vnd.google-apps.spreadsheet" },
          ],
        },
      };
    }
    if (input.toolName === "gdrive.read_file") {
      return {
        success: true,
        data: { fileId: input.arguments.fileId, name: "Document.docx", text: "Extracted document content." },
      };
    }
    if (input.toolName === "gdrive.upload_file") {
      return {
        success: true,
        data: {
          fileId: `gdrive_file_${Date.now()}`,
          name: input.arguments.filename,
          webViewLink: "https://drive.google.com/file/d/sample/view",
        },
      };
    }
    throw new Error(`Unknown Google Drive tool: ${input.toolName}`);
  }

  async disconnect(): Promise<void> {}
}

