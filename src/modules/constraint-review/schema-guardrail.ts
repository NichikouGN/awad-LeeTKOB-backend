import type { ConstraintVerdict, Evidence } from "./contract";

const VALID_VERDICTS = new Set(["pass", "violation", "unsure"]);

export type SchemaValidatedVerdict = Pick<
  ConstraintVerdict,
  "verdict" | "evidence"
>;

function validateSingleObject(
  value: unknown,
  expectedConstraintId?: string,
): SchemaValidatedVerdict | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "verdict" && key !== "evidence" && key !== "constraint")
      return null;
  }
  if (
    "constraint" in record &&
    (typeof record.constraint !== "string" ||
      (expectedConstraintId !== undefined &&
        record.constraint !== expectedConstraintId))
  ) {
    return null;
  }
  if (
    typeof record.verdict !== "string" ||
    !VALID_VERDICTS.has(record.verdict) ||
    !Array.isArray(record.evidence) ||
    record.evidence.length > 12
  ) {
    return null;
  }
  if (record.verdict === "violation" && record.evidence.length === 0) {
    return null;
  }

  const evidence: Evidence[] = [];
  for (const item of record.evidence) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const entry = item as Record<string, unknown>;
    if (
      Object.keys(entry).some((key) => key !== "line" && key !== "text") ||
      typeof entry.line !== "number" ||
      !Number.isInteger(entry.line) ||
      entry.line < 1 ||
      typeof entry.text !== "string" ||
      entry.text.trim().length === 0
    ) {
      return null;
    }
    evidence.push({ line: entry.line, text: entry.text });
  }

  return {
    verdict: record.verdict as ConstraintVerdict["verdict"],
    evidence,
  };
}

function validateConstraintList(
  items: unknown[],
  expectedConstraintId: string,
): SchemaValidatedVerdict | null {
  const seen = new Set<string>();
  let matched: SchemaValidatedVerdict | null = null;
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    if (typeof record.constraint !== "string" || !record.constraint.trim()) {
      return null;
    }
    if (seen.has(record.constraint)) return null;
    seen.add(record.constraint);
    const validated = validateSingleObject(record);
    if (!validated) return null;
    if (record.constraint === expectedConstraintId) {
      matched = validated;
    }
  }
  return matched;
}

/**
 * Schema guardrail: strictly parses and validates raw model output.
 * Invalid JSON, JSON wrapped in code fences or prose, unknown verdicts,
 * and missing or duplicate constraints all return null (becoming `unsure`).
 */
export function parseAndValidateModelOutput(
  rawOutput: unknown,
  expectedConstraintId: string,
): SchemaValidatedVerdict | null {
  let parsed: unknown = rawOutput;
  if (typeof rawOutput === "string") {
    // Reject prose or markdown code fences wrapping JSON.
    const trimmed = rawOutput.trim();
    if (
      trimmed.startsWith("```") ||
      (!trimmed.startsWith("{") && !trimmed.startsWith("["))
    ) {
      return null;
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  if (Array.isArray(parsed)) {
    return validateConstraintList(parsed, expectedConstraintId);
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    "verdicts" in (parsed as Record<string, unknown>)
  ) {
    const record = parsed as Record<string, unknown>;
    if (
      Object.keys(record).some((key) => key !== "verdicts") ||
      !Array.isArray(record.verdicts)
    ) {
      return null;
    }
    return validateConstraintList(record.verdicts, expectedConstraintId);
  }

  return validateSingleObject(parsed, expectedConstraintId);
}
