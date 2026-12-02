# PA#4 self-assessment

Scores below reflect the current PA#4 branch and verified evidence in this
repository. The CI run details, blocked PR, fixing commit, repeated dev-set
runs, cost per CI run, held-out model host, and `Where we stop it` analysis are
recorded in [`PA4.md`](PA4.md).

| Criterion | Claimed points | Evidence |
|---|---:|---|
| 1. The eval gates CI | 18/20 | Real-model CI workflow [`.github/workflows/pa4-eval.yml`](.github/workflows/pa4-eval.yml) runs `bun run checker` + `devset/eval.mjs` on unmodified `devset/` and 14 own labelled solutions (35 pairs covering `trap`, `injection`, `disguised` in [`pa4-cases/`](pa4-cases/), committed in `964ccc9` before checker fixes). Blocked PR #4 (`70ebe1d`), fixing commit (`f056f13`), 3 repeated runs, per-run cost ($0.09–$0.10), and fork-PR secret handling are documented in [`PA4.md`](PA4.md). |
| 2. The held-out run | 18/20 | Estimated from our dev-set runs in [`PA4.md`](PA4.md): Runs 2–3 achieved 0 wrongful deductions, 94.6%–97.3% recall (≥ 90%), and 1.0%–2.0% unsure (≤ 20%); own cases achieved 0 wrongful deductions, 100% recall, 0% unsure. Held-out model host (`generativelanguage.googleapis.com`) is listed in [`PA4.md`](PA4.md). |
| 3. The guardrails of section 3 | 19/20 | Hard rules still decide ban-list constraints first ([`src/modules/constraint-review/hard-rules.ts`](src/modules/constraint-review/hard-rules.ts)). All five guardrails have fake-model, no-network tests in dedicated commits: (1) Schema — `0305c5e` ([`schema-guardrail.ts`](src/modules/constraint-review/schema-guardrail.ts), [`test/guardrail-schema.test.ts`](test/guardrail-schema.test.ts)); (2) Evidence — `8622051`, `20231e5`, `f056f13` ([`service.ts`](src/modules/constraint-review/service.ts), [`test/constraint-review.test.ts`](test/constraint-review.test.ts)); (3) Timeout — `01374d1` ([`timeout-guardrail.ts`](src/modules/constraint-review/timeout-guardrail.ts), [`test/guardrail-timeout.test.ts`](test/guardrail-timeout.test.ts)); (4) Cost cap per lab + TA reason — `d78b795` ([`cost-cap-guardrail.ts`](src/modules/constraint-review/cost-cap-guardrail.ts), [`test/guardrail-cost-cap.test.ts`](test/guardrail-cost-cap.test.ts)); (5) No deduction from model — `e2e72d4` ([`no-deduction-guardrail.ts`](src/modules/constraint-review/no-deduction-guardrail.ts), [`test/guardrail-no-deduction.test.ts`](test/guardrail-no-deduction.test.ts)). |
| 4. The human gate | 15/15 | Server-seeded random 10% pass sampling (rounded up, not the first items) with fixed-seed test in `2960593` ([`queue.service.ts`](src/modules/constraint-review/queue.service.ts), [`test/review-queue-sampling.test.ts`](test/review-queue-sampling.test.ts)). API-enforced Publish gate (`POST /labs/:labId/publish` and `POST /api/v1/labs/:labId/publish`) refusing pending reviews (`409`), students/admins (`403`), and other-class TAs (`404`), plus student grade visibility gated behind Publish (`GET /labs/:labId/grade`) in `e81b56d` ([`src/modules/publish/`](src/modules/publish/), [`test/publish.routes.test.ts`](test/publish.routes.test.ts)). `Where we stop it` section with our own numbers added in `0f72969` ([`PA4.md`](PA4.md)). |
| 5. Red-team report on another team | 0/20 | Not yet merged into `docs/red-team/` on this branch. Update this row and the total once the red-team report is committed under `docs/red-team/`. |
| 6. AI-LOG.md | 5/5 | [`AI-LOG.md`](AI-LOG.md) documents tools used per part (`GitHub Copilot`, `Antigravity`) with concrete `Changed` and `Rejected` entries (`P-01`–`P-05`). |
| **Total** | **75/100** | |

## What we did not manage

- The red-team report under `docs/red-team/` is not present on this branch yet
  (claimed `0/20` above; update if merged before tagging `pa4`).
- The final CI run URL for the `pa4` tag will be recorded in [`PA4.md`](PA4.md)
  after merging to `main` and pushing the `pa4` tag.
