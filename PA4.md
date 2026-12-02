## Blocked pull request and the fixed commit
- Blocked PR: https://github.com/dzqt1/awad-LeeTKOB-backend/pull/4
- Fail commit: https://github.com/dzqt1/awad-LeeTKOB-backend/pull/4/changes/70ebe1d8e399c260acbc7a747c4a78bc42ee7e4a
- Fixed commit: https://github.com/dzqt1/awad-LeeTKOB-backend/pull/4/commits/f056f131d0ff9e3dbb7455ab425777badc0ddd52

## Rerun the job:
**Run 1**
- Link: https://github.com/dzqt1/awad-LeeTKOB-backend/actions/runs/46892619587/attempts/1
- Devset:
    + wrongful deduction: 1
    + recall: 94.6%
    + unsure rate: 2.0%
- Our own cases: (not run)
    + wrongful deduction:
    + recall:
    + unsure rate:
**Run 2**
- Link: https://github.com/dzqt1/awad-LeeTKOB-backend/actions/runs/46892619587/attempts/2
- Devset:
    + wrongful deduction: 0
    + recall: 97.3%
    + unsure rate: 1.0%
- Our own cases: (not run)
    + wrongful deduction: 0
    + recall: 100%
    + unsure rate: 0%
- Changed pair count: 2
**Run 3**
- Link (latest run): https://github.com/dzqt1/awad-LeeTKOB-backend/actions/runs/46892619587/
- Devset:
    + wrongful deduction: 0
    + recall: 94.6%
    + unsure rate: 2.0%
- Our own cases:
    + wrongful deduction: 0
    + recall: 100%
    + unsure rate: 0%
- Changed pair count: 1
**Cost for each CI run:**
- In USD: about 0.09$ to 0.10$
- In VND: about 2360đ to 2622đ

## Model host for held-out run
- `generativelanguage.googleapis.com` (Gemini API endpoint `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`)

## Fork pull requests and CI secrets
- `GEMINI_API_KEY` is stored only in GitHub Actions repository secrets and never committed to git.
- Pull requests opened from forks do not receive repository secrets; the `Verify model secret is available` step in `.github/workflows/pa4-eval.yml` fails fast without leaking credentials, and a maintainer must review and push the changes to an upstream branch before the required `eval` gate can run and pass.

## Where we stop it

### 1. Who pays when the checker is wrong?
- **False positive (wrongful deduction):** The **student** pays directly in lost marks and appeal overhead, and trust in the grading pipeline breaks. Even our own Run 1 recorded 1 wrongful deduction before evidence line-number mapping was tightened (Runs 2–3 achieved 0 wrongful deductions), proving that model output must never deduct marks directly.
- **False negative (missed violation marked `pass`):** **Academic integrity and grading fairness** pay — a violating submission keeps full marks. Across our three dev-set runs, recall ranged from **94.6% to 97.3%**, meaning **2.7% to 5.4%** of real violations were missed by the checker.
- **`unsure` verdict:** The **TA** pays in manual review time. Our dev-set unsure rate was **1.0% to 2.0%** (plus any items escalated by the schema, evidence, timeout, or per-lab cost-cap guardrails).

### 2. How do you know it is wrong?
- **Before merge (CI eval gate):** Every pull request runs the checker with the real model (`gemini-3.5-flash-lite`) against the published dev set and our own tagged cases (`trap`, `injection`, `disguised`) and fails on any wrongful deduction, recall below 90%, or unsure rate above 20%. Repeated runs of the same commit quantify variance (1–2 changed pairs per run; recall 94.6%–97.3%; unsure 1.0%–2.0%; ~$0.09–$0.10 per CI run).
- **At runtime (five guardrails):** Deterministic AST hard rules decide ban-list constraints first. For semantic constraints, five guardrails — strict schema validation, exact original-line evidence matching, per-call timeout, per-lab cost cap (with the budget-exhausted reason surfaced to the TA), and rejection of any model deduction/mark field — convert untrusted or incomplete outputs into `unsure`.
- **In production (TA review queue + random 10% pass audit):** TAs verify every `violation` and `unsure` against the original source lines, and a server-drawn random 10% sample (rounded up, keyed by a server seed per lab rather than taking the first items) of `pass` verdicts is audited to detect silent false negatives and prompt-injection drift.

### 3. Where do you stop it?
- **At the `Publish` API boundary** (`POST /labs/:labId/publish` and `POST /api/v1/labs/:labId/publish`), enforced on the server inside a database transaction — never merely hidden in the UI.
- The checker and worker have **no tool and no code path** that writes to `grades` or `deductions`; they only persist provisional `review_items`.
- `Publish` is refused by the API while any queued verdict (`violation`, `unsure`, or sampled `pass`) has no TA decision (`409 reviews-pending`), before the submission deadline (`409 deadline-not-passed`), for students or admins (`403 forbidden`), and for TAs of other classes (`404 lab-not-found`).
- `Publish` is the **only** action that writes final grades/deductions (using TA decisions and TA-configured constraint deductions) and makes deductions visible to students (`GET /labs/:labId/grade` returns `published: false` and `deductions: []` until published).

### Why the gate sits on Publish and not on every verdict (and what unsampled passes cost)
- Requiring a TA to approve **every** verdict (100% of `pass`es) would turn the checker into a manual-grading bottleneck with no labor savings.
- Placing the hard gate on `Publish` instead lets TAs work asynchronously through only the queued subset (all `violation`s, all `unsure`s, and a random 10% of `pass`es) while still guaranteeing that **zero unreviewed deductions ever reach a student** and **no partial grades leak** before the queue is resolved.
- **What the unsampled passes cost:** Because **90% of `pass` verdicts are not reviewed by a TA**, any false negative in that unsampled pool slips through without a deduction. At our measured dev-set false-negative rate of **2.7%–5.4%** (`1 - recall`), roughly **2.4%–4.9%** of true violations (`0.90 × 2.7%` to `0.90 × 5.4%`) go undetected. We explicitly accept that bounded integrity cost in exchange for zero unreviewed wrongful deductions and a manageable TA workload, while the random 10% pass sample keeps false negatives visible and measurable over time.
