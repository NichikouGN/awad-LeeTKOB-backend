# AI use log

## P-01 — Solutions for Sieve of Eratosthenes problems (Github Copilot - 2026-12-01)

- **Request:** make 7 solutions of implement Sieve of Eratosthenes algorithm 
- **Changed:** add `using namespace std;` and remove `std::` prefix to look like students' regular code, add evidence for actual call of violated alias in s04.
- **Validation:** run every solutions AI generated to confirm it runable and read to make sure the code match the labels.

## P-02 — Infix to Postfix case (Github Copilot - 2026-12-01)

- **Request:** write the statement, constraints, tests, and solutions for infix-to-postfix conversion
- **Rejected:** including `^` operator for this lab, constraints and tests around `^` operator. 
- **Validation:** check expected outputs with an independent shunting-yard reference and run `eval.mjs` to validate all labels and evidence. Run every solutions AI generated to confirm it runable and read to make sure the code match the labels.

## P-03 — Fix the checker for preproccessing, violated member call and enhance the prompt (Github Copilot - 2026-12-02)

- **Request:** update the hardrule checker to work with preproccessing define and recognize violated member call from object; update the prompt instructions to reduce false-positive violation detections by the model.
- **Change:** change the prompt instructions to prevent model return evidence on pass check and make it to return more specific evidences for algorithm violation.
- **Validation:** run the checker without model to confirm it works for hardrule check and with model to confirm it pass `eval.mjs` check.

## P-04 — Fix the checker: model-output-invalid problem (Github Copilot - 2026-12-02)
- **Request:** analyze, suggest and apply changed to handle `model-output-invalid` because of line misalignment.
- **Reject:** re-align line number from the output to match the submit code.
- **Change:** fetch the api with lineSource value for the model to locate the exact line.

## P-05 — PA#4 guardrails (Schema, Timeout, Cost cap, No deduction) and Human Gate (Antigravity - 2026-12-02)
- **Request:** implement the remaining PA#4 guardrails (one commit per guardrail with fake-model tests), replace first-N pass selection with random 10% pass sampling, implement the API-enforced Publish gate and student deduction hiding, and add the `Where we stop it` section to `PA4.md`.
- **Rejected:** rewriting or splitting PA#3 git history to manufacture per-guardrail commits, and keeping deterministic `passes.slice(0, ceil(n/10))` selection in `selectQueue`.
- **Changed:** added dedicated guardrail modules and fake-model tests (`schema-guardrail.ts`, `timeout-guardrail.ts`, `cost-cap-guardrail.ts`, `no-deduction-guardrail.ts`) in separate commits; replaced first-N pass selection with SHA-256 server-seeded random sampling; mounted `POST /labs/:labId/publish`, `POST /api/v1/labs/:labId/publish`, and `GET /labs/:labId/grade`; removed a Biome `noNonNullAssertion` warning and tightened `withModelTimeout` generic typing so `bun run typecheck` passes cleanly.
- **Validation:** ran `bun run lint`, `bun run typecheck`, `bun run format:check`, and `bun test` (133 pass, 0 fail).
