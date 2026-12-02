const FORBIDDEN_MARK_KEYS = new Set([
  "deduction",
  "deductions",
  "penalty",
  "penalties",
  "mark",
  "marks",
  "score",
  "scores",
  "points",
  "grade",
  "grades",
]);

function hasForbiddenMarkKey(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value))
    return value.some((item) => hasForbiddenMarkKey(item));
  for (const [key, nested] of Object.entries(
    value as Record<string, unknown>,
  )) {
    if (FORBIDDEN_MARK_KEYS.has(key.toLowerCase())) return true;
    if (hasForbiddenMarkKey(nested)) return true;
  }
  return false;
}

/**
 * No-deduction guardrail: rejects any model output that attempts to specify
 * a deduction, penalty, score, or mark instruction. Returns true if the output
 * is clean of mark-control fields.
 */
export function isFreeOfModelDeduction(rawOutput: unknown): boolean {
  let candidate: unknown = rawOutput;
  if (typeof rawOutput === "string") {
    try {
      candidate = JSON.parse(rawOutput);
    } catch {
      return true;
    }
  }
  return !hasForbiddenMarkKey(candidate);
}

/**
 * Authoritative deduction resolver: always returns the TA-configured deduction
 * for a constraint and ignores any model output completely.
 */
export function resolveAuthoritativeDeduction(
  taConfiguredDeduction: string,
  _modelOutput?: unknown,
): string {
  return taConfiguredDeduction;
}
