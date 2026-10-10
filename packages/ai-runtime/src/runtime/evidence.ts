/**
 * Evidence & Grounding Models
 *
 * Defines explicit evidence classification types and context formatters
 * to ensure Clone responses are strictly grounded in verifiable source of truth.
 *
 * Evidence Types:
 *   FACT      - Directly confirmed by database, tool result, user message, or trusted memory.
 *   INFERENCE - Reasoning derived from confirmed facts (must be qualified).
 *   PROPOSAL  - Something the Clone intends/plans to do (must not be described as completed).
 *   ACTION    - An action actually executed by the tool layer.
 *   RESULT    - Actual result returned by the executed tool.
 *   UNKNOWN   - Information the Clone does not have.
 */

export type EvidenceType =
  | "FACT"
  | "INFERENCE"
  | "PROPOSAL"
  | "ACTION"
  | "RESULT"
  | "UNKNOWN";

export interface EvidenceItem {
  type: EvidenceType;
  source: string;
  content: string;
  metadata?: Record<string, any>;
}

/**
 * Format a list of evidence items into structured prompt blocks for the LLM.
 */
export function formatEvidenceBlock(items: EvidenceItem[]): string {
  if (!items || items.length === 0) {
    return "[EVIDENCE: UNKNOWN] No evidence available for this request.";
  }

  return items
    .map(
      (item) =>
        `[EVIDENCE: ${item.type}] (${item.source}): ${item.content}`
    )
    .join("\n");
}

/**
 * Classify memory items by confidence level for memory grounding.
 *   Confidence >= 0.8  -> FACT
 *   0.5 <= Confidence < 0.8 -> INFERENCE
 *   Confidence < 0.5  -> UNCERTAIN
 */
export function classifyMemoryConfidence(confidence: number): {
  typeLabel: string;
  isConfirmed: boolean;
} {
  if (confidence >= 0.8) {
    return { typeLabel: "CONFIRMED MEMORY FACT", isConfirmed: true };
  }
  if (confidence >= 0.5) {
    return { typeLabel: "INFERRED MEMORY", isConfirmed: false };
  }
  return { typeLabel: "UNCERTAIN MEMORY", isConfirmed: false };
}
