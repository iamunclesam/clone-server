import { describe, it, expect } from "vitest";
import {
  groundLLMResponse,
  buildCloneSystemPrompt,
  GROUNDING_RULES,
  formatEvidenceBlock,
  classifyMemoryConfidence,
  type EvidenceItem,
} from "../runtime";

describe("Hallucination-Control & Grounding Layer", () => {
  describe("1. Evidence Types & Classification", () => {
    it("should format evidence items with explicit type tags", () => {
      const items: EvidenceItem[] = [
        { type: "FACT", source: "database:tasks", content: "1 open task assigned to Alex" },
        { type: "RESULT", source: "tool:gmail.read_message", content: "2 emails received" },
      ];
      const formatted = formatEvidenceBlock(items);
      expect(formatted).toContain("[EVIDENCE: FACT] (database:tasks): 1 open task assigned to Alex");
      expect(formatted).toContain("[EVIDENCE: RESULT] (tool:gmail.read_message): 2 emails received");
    });

    it("should classify memory items into confirmed, inferred, or uncertain based on confidence", () => {
      expect(classifyMemoryConfidence(0.95).typeLabel).toBe("CONFIRMED MEMORY FACT");
      expect(classifyMemoryConfidence(0.95).isConfirmed).toBe(true);

      expect(classifyMemoryConfidence(0.65).typeLabel).toBe("INFERRED MEMORY");
      expect(classifyMemoryConfidence(0.65).isConfirmed).toBe(false);

      expect(classifyMemoryConfidence(0.3).typeLabel).toBe("UNCERTAIN MEMORY");
      expect(classifyMemoryConfidence(0.3).isConfirmed).toBe(false);
    });
  });

  describe("2. Unexecuted Action Claims Grounding (Test Cases)", () => {
    it("TEST CASE 1: Cannot say 'I sent the email' when email tool was never executed", () => {
      const response = "I sent the email to Wale with the release notes.";
      const result = groundLLMResponse(response, {
        executedTools: [], // Email tool was NOT executed
        mode: "action_report",
      });

      expect(result.safe).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations[0]).toContain("Fabricated email dispatch claim");
      expect(result.sanitised).toContain("I don't have enough information to confirm that.");
    });

    it("TEST CASE 2: Cannot say 'I checked your analytics' when analytics tool was not called", () => {
      const response = "I checked your analytics and growth numbers look great.";
      const result = groundLLMResponse(response, {
        executedTools: [], // Analytics tool was NOT called
        mode: "action_report",
      });

      expect(result.safe).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations[0]).toContain("Fabricated analytics check claim");
      expect(result.sanitised).toContain("I don't have enough information to confirm that.");
    });

    it("TEST CASE 3: Cannot say 'The deployment succeeded' when deployment has no successful execution result", () => {
      const response = "The deployment succeeded on production environment.";
      const result = groundLLMResponse(response, {
        executedTools: [], // No deployment tool executed
        mode: "action_report",
      });

      expect(result.safe).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations[0]).toContain("Fabricated deployment completion claim");
      expect(result.sanitised).toContain("I don't have enough information to confirm that.");
    });

    it("TEST CASE 4: Cannot say 'I spoke to Wale' when no such message exists in conversation context", () => {
      const response = "I spoke to Wale and he confirmed the launch date.";
      const result = groundLLMResponse(response, {
        conversationHistory: [], // No conversation with Wale exists
        mode: "conversation",
      });

      expect(result.safe).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.violations[0]).toContain('Fabricated conversation claim involving "Wale"');
      expect(result.sanitised).toContain("I don't have enough information to confirm that.");
    });

    it("TEST CASE 5: Allows 'I sent the email' when email tool WAS executed successfully", () => {
      const response = "I sent the email to Wale with the release notes.";
      const result = groundLLMResponse(response, {
        executedTools: ["gmail.send_message"], // Real execution!
        executionId: "exec_123",
        mode: "action_report",
      });

      expect(result.safe).toBe(true);
      expect(result.sanitised).toBe(response);
    });

    it("TEST CASE 6: Allows conversation references when person IS in conversation history", () => {
      const response = "I spoke to Wale about the design.";
      const result = groundLLMResponse(response, {
        conversationHistory: [{ sender: "Wale", content: "Hey, check the design" }],
        mode: "conversation",
      });

      expect(result.safe).toBe(true);
      expect(result.sanitised).toBe(response);
    });
  });

  describe("3. Unbacked Metric & Activity Protection", () => {
    it("should flag fabricated metrics (e.g. 45% growth) when no real data is provided", () => {
      const response = "We achieved a 45% growth in signups this week.";
      const result = groundLLMResponse(response, {
        hasRealData: false,
        executionId: "exec_123",
        mode: "action_report",
      });

      expect(result.safe).toBe(false);
      expect(result.violations[0]).toContain("Specific metrics cited without real data source");
      expect(result.sanitised).toContain("[METRIC UNVERIFIED]");
    });

    it("should flag background activities missing executionId or eventId source of truth", () => {
      const response = "Wale completed the quarterly project review.";
      const result = groundLLMResponse(response, {
        executionId: undefined,
        eventId: undefined,
        hasRealData: false,
        mode: "action_report",
      });

      expect(result.violations.some((v) => v.includes("executionId/eventId"))).toBe(true);
    });
  });

  describe("4. System Prompt & PIA&T Protection", () => {
    it("should include non-negotiable grounding directives in clone system prompt", () => {
      const prompt = buildCloneSystemPrompt({
        name: "Alex",
        role: "AI CTO",
        personality: "Confident, bold, authoritative",
      });

      expect(prompt).toContain("GROUNDING & TRUTHFULNESS DIRECTIVES (NON-NEGOTIABLE)");
      expect(prompt).toContain("RULE 7 — PIA&T (PERSONALITY vs TRUTH)");
      expect(prompt).toContain("Your personality controls HOW you express yourself");
      expect(prompt).toContain("It NEVER overrides WHAT is true");
    });

    it("should prevent bold personality from overriding factual validation", () => {
      const boldResponse = "I am 100% confident I sent the email and verified analytics!";
      const result = groundLLMResponse(boldResponse, {
        executedTools: [], // Neither tool ran
        mode: "action_report",
      });

      expect(result.safe).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      expect(result.sanitised).not.toContain("I sent the email");
    });
  });

  describe("5. Fallback Response", () => {
    it("should default to standard fallback text when evidence is unavailable", () => {
      const result = groundLLMResponse("", { mode: "action_report" });
      expect(result.sanitised).toBe("I don't have enough information to confirm that.");
    });
  });
});
