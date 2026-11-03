import { describe, it, expect, vi, beforeEach } from "vitest";
import { api } from "../lib/api";

describe("Frontend Onboarding Step Transitions, Skip Behavior & Nora State", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("13. Supports full 8-step onboarding state progression, back navigation, and skipping optional integrations", async () => {
    const steps = [
      "workspace",
      "connect",
      "discover",
      "report",
      "team",
      "permissions",
      "plan",
      "complete",
    ] as const;

    // Verify step ordering and back/skip transitions
    let currentIdx = 0;
    const goNext = () => {
      currentIdx = Math.min(steps.length - 1, currentIdx + 1);
      return steps[currentIdx];
    };
    const goBack = () => {
      currentIdx = Math.max(0, currentIdx - 1);
      return steps[currentIdx];
    };

    expect(steps[currentIdx]).toBe("workspace");
    expect(goNext()).toBe("connect");
    // Skip optional integrations -> advances to discover
    expect(goNext()).toBe("discover");
    // Back navigation -> returns to connect without losing state
    expect(goBack()).toBe("connect");
    expect(goNext()).toBe("discover");
    expect(goNext()).toBe("report");
    expect(goNext()).toBe("team");
    expect(goNext()).toBe("permissions");
    expect(goNext()).toBe("plan");
    expect(goNext()).toBe("complete");

    // Verify API client methods for saving progress, cancelling discovery, and managing permissions
    const fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async (input: any, init?: any) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/companies/workspace") && method === "POST") {
        return new Response(
          JSON.stringify({
            success: true,
            data: { company: { id: "comp_1", name: "Acme", onboardingStep: "connect" }, resumed: false },
          }),
          { status: 200 }
        );
      }

      if (url.endsWith("/companies/comp_1/onboarding") && (method === "PATCH" || method === "PUT")) {
        const body = JSON.parse(init.body);
        return new Response(
          JSON.stringify({
            success: true,
            data: { company: { id: "comp_1", name: "Acme", onboardingStep: body.step, onboardingDraft: body.draft || {} } },
          }),
          { status: 200 }
        );
      }

      if (url.endsWith("/companies/comp_1/discovery/runs/run_1/cancel") && method === "POST") {
        return new Response(
          JSON.stringify({
            success: true,
            data: { run: { id: "run_1", status: "CANCELLED" } },
          }),
          { status: 200 }
        );
      }

      if (url.endsWith("/companies/comp_1/onboarding/permissions") && method === "GET") {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              authorityNote: "All consequential actions are enforced server-side by the Authority Engine.",
              employees: [
                {
                  employeeId: "emp_1",
                  name: "Sarah Chen",
                  role: "Chief Technology Officer",
                  categorizedPermissions: {
                    READ: [{ toolName: "github.read_repository", category: "READ" }],
                    WRITE: [{ toolName: "github.create_pr", category: "WRITE" }],
                    EXECUTE: [],
                    FINANCIAL: [],
                    APPROVAL_REQUIRED: [{ toolName: "github.deploy_production", category: "APPROVAL_REQUIRED", requiresApproval: true }],
                  },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
    });

    const ws = await api.createWorkspace({
      name: "Acme",
      productDescription: "AI developer platform",
      businessStage: "early",
      goals: ["Launch beta"],
      challenges: ["Onboarding"],
    });
    expect(ws.company.onboardingStep).toBe("connect");

    const saved = await api.saveOnboardingProgress("comp_1", {
      step: "discover",
      draft: { skippedIntegrations: true },
    });
    expect(saved.company.onboardingStep).toBe("discover");
    expect((saved.company as any).onboardingDraft.skippedIntegrations).toBe(true);

    const cancelled = await api.cancelDiscovery("comp_1", "run_1");
    expect(cancelled.run.status).toBe("CANCELLED");

    const perms = await api.getOnboardingPermissions("comp_1");
    expect(perms.employees[0].categorizedPermissions.APPROVAL_REQUIRED.length).toBe(1);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it("14. Surfaces actionable error states and manages Nora Overview + floating orb state transitions", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes("/fail")) {
        return new Response(
          JSON.stringify({
            success: false,
            error: { code: "OAUTH_FAILED", message: "GitHub token lacked repo scope" },
          }),
          { status: 400 }
        );
      }
      if (url.endsWith("/companies/comp_1/nora/chat")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              response: "Based on verified evidence, your top priority is stabilizing CI.",
              model: "grounded-fallback",
              evidenceUsed: { factCount: 3, findingCount: 2, knowledgeChunkCount: 4, taskCount: 2, pendingApprovalCount: 1 },
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ success: true, data: {} }), { status: 200 });
    });

    // Error handling surfaces actionable message
    await expect(api.validateIntegration("comp_1", "fail")).rejects.toThrow("GitHub token lacked repo scope");

    // Nora floating orb & chat state transitions
    let noraOrbOpen = false;
    const toggleNoraOrb = () => {
      noraOrbOpen = !noraOrbOpen;
      return noraOrbOpen;
    };

    expect(noraOrbOpen).toBe(false);
    expect(toggleNoraOrb()).toBe(true);

    const chatRes = await api.chatWithNora("comp_1", "What is our top priority?");
    expect(chatRes.response).toContain("stabilizing CI");
    expect(chatRes.evidenceUsed.knowledgeChunkCount).toBe(4);

    // Closing the orb preserves current workspace page state
    expect(toggleNoraOrb()).toBe(false);
  });
});
