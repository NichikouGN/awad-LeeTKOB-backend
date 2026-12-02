import type { ModelLedger, ModelPrompt, SemanticModel } from "./contract";
import { ModelProviderError } from "./gemini-model";

const PROPOSAL_REASON_MESSAGES: Record<string, string> = {
  "model-budget-exhausted":
    "Lab model cost cap reached; remaining constraints require TA review.",
  "model-cost-reservation-exceeded":
    "Model call exceeded reserved lab cost budget; requires TA review.",
  "model-timeout": "Model call timed out; requires TA review.",
  "model-output-invalid":
    "Model output failed schema or evidence checks; requires TA review.",
  "model-off": "Model review is disabled; requires TA review.",
  "model-not-configured": "Model is not configured; requires TA review.",
  "model-unavailable": "Model provider unavailable; requires TA review.",
  "model-audit-unavailable": "Model audit log unavailable; requires TA review.",
};

export function formatProposalReason(reason: string | null): string | null {
  if (!reason) return null;
  return PROPOSAL_REASON_MESSAGES[reason] ?? reason;
}

/**
 * Cost cap guardrail: atomically reserves worst-case call cost against the
 * per-lab cap before any model request is sent. When the cap is reached,
 * throws ModelProviderError("model-budget-exhausted") so remaining constraints
 * become `unsure` with an explicit reason shown to the TA.
 */
export async function reserveLabBudget(input: {
  ledger: ModelLedger;
  model: SemanticModel;
  labId?: string;
  submissionId?: string;
  attemptNumber?: number;
  constraintId: string;
  limitMicros: number;
  prompt: ModelPrompt;
}): Promise<{ reservationId: string; reservedMicros: number }> {
  if (!input.labId) {
    throw new ModelProviderError("model-budget-scope-missing");
  }
  const amountMicros = input.model.estimateCostMicros?.(input.prompt);
  if (!amountMicros) {
    throw new ModelProviderError("model-cost-estimate-missing");
  }
  const reservationId = await input.ledger.reserve({
    scope: input.labId,
    submissionId: input.submissionId,
    attemptNumber: input.attemptNumber,
    constraintId: input.constraintId,
    amountMicros,
    limitMicros: input.limitMicros,
    prompt: input.prompt,
  });
  if (!reservationId) {
    throw new ModelProviderError("model-budget-exhausted");
  }
  return { reservationId, reservedMicros: amountMicros };
}
