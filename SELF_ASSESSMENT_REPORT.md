# PA3 self-assessment

Score based on the current PA3 branch, CI checks, and deployment readiness. The
`pa3` tag workflow link, deployment URL, and test accounts are recorded in
[`PA3.md`](PA3.md).

| Criterion | Claimed points | Evidence |
|---|---:|---|
| 1. The flow, end to end, on your deployment | 12/15 | End-to-end flow (TA creates lab with constraints, student submits, worker judges, Accepted submission runs constraint review into TA review queue) is implemented across [`src/modules/lab/`](src/modules/lab/), [`src/modules/submissions/`](src/modules/submissions/), [`src/modules/judging/`](src/modules/judging/), and [`src/modules/constraint-review/`](src/modules/constraint-review/), plus the frontend TA review queue. Deployment URL and test accounts are recorded in [`PA3.md`](PA3.md). |
| 2. Queue and sandbox | 17/20 | Separate worker [`src/worker.ts`](src/worker.ts) and outbox/BullMQ queue [`src/modules/judging/judging.queue.ts`](src/modules/judging/judging.queue.ts) with restart recovery test [`test/judging.queue.integration.test.ts`](test/judging.queue.integration.test.ts). Isolated C++ sandbox [`Dockerfile.judge`](Dockerfile.judge) and [`src/modules/judging/docker-sandbox.ts`](src/modules/judging/docker-sandbox.ts) enforce all nine minimums, with 9 attack submissions in [`test/sandbox/attacks/`](test/sandbox/attacks/) executed in CI via [`test/sandbox/docker-sandbox.test.ts`](test/sandbox/docker-sandbox.test.ts) and [`.github/workflows/quality.yml`](.github/workflows/quality.yml). |
| 3. Hard rules first | 13/15 | Syntax-aware C++ parser and ban-list evaluator in [`src/modules/constraint-review/cpp-parser.ts`](src/modules/constraint-review/cpp-parser.ts) and [`src/modules/constraint-review/hard-rules.ts`](src/modules/constraint-review/hard-rules.ts) decide ban-list constraints before any model call. Trap cases (alias, own-function, string-trap, injection) are verified in [`test/hard-rules.test.ts`](test/hard-rules.test.ts) and [`test/hard-rule.integration.test.ts`](test/hard-rule.integration.test.ts). |
| 4. The model judges the semantic constraints | 14/20 | Real Gemini model client [`src/modules/constraint-review/gemini-model.ts`](src/modules/constraint-review/gemini-model.ts), comment/identity stripping [`src/modules/constraint-review/privacy.ts`](src/modules/constraint-review/privacy.ts) ([`test/model-privacy.test.ts`](test/model-privacy.test.ts)), and call/cost ledger [`src/modules/constraint-review/model-ledger.ts`](src/modules/constraint-review/model-ledger.ts) ([`test/model-ledger.test.ts`](test/model-ledger.test.ts)). |
| 5. First limits, and the review queue | 9/10 | Schema validation and timeout fallback to `unsure` are implemented in [`src/modules/constraint-review/service.ts`](src/modules/constraint-review/service.ts) and tested with fake models in [`test/constraint-review.test.ts`](test/constraint-review.test.ts). Verdicts land only in the class-authorized TA review queue [`src/modules/constraint-review/queue.service.ts`](src/modules/constraint-review/queue.service.ts) ([`test/review-queue.test.ts`](test/review-queue.test.ts), [`test/review-queue.routes.test.ts`](test/review-queue.routes.test.ts)) and never modify published student marks without TA action. |
| 6. The checker command and a first eval | 7/10 | [`Dockerfile.checker`](Dockerfile.checker) and [`src/modules/constraint-review/checker.ts`](src/modules/constraint-review/checker.ts) support `MODEL_OFF=1` with `--network none` in CI ([`.github/workflows/quality.yml`](.github/workflows/quality.yml)). Own labelled fixture cases (including traps and injection) sit in [`test/fixtures/hard-rule-dev/own-ban-list/`](test/fixtures/hard-rule-dev/own-ban-list/), and dev-run predictions are committed under [`docs/eval/pa3-dev-run/`](docs/eval/pa3-dev-run/). |
| 7. Tests first, one part per commit | 4/5 | Separate focused commits cover queue/sandbox, hard rules, model ledger/privacy, checker, and TA review queue, with unit and integration tests alongside each part. |
| 8. AI-LOG.md | 4/5 | [`AI-LOG.md`](AI-LOG.md) documents tools used per part and concrete changed/rejected assistant decisions. |
| **Total** | **80/100** | |

## What we did not manage yet

- Complete and commit a full real-model run on the published class dev set with
  provider request IDs and the `eval.mjs` report (current committed run in
  [`docs/eval/pa3-dev-run/`](docs/eval/pa3-dev-run/) is from `MODEL_OFF=1` on our
  own fixture set).
- Attach the 5-minute backup screen recording link and final deployment URLs in
  [`PA3.md`](PA3.md) before final submission.
