# PA3 — LeeTKOB Prototype with the LLM Feature Running

## 1. Public Deployment
- **Frontend URL:** `<!-- TODO: điền URL frontend đã deploy -->`
- **Backend API URL:** `<!-- TODO: điền URL backend đã deploy -->`
- **Deployment status:** Kept running until PA#4 marks are out.

## 2. Test Accounts
<!-- TODO: Cập nhật lại nếu tài khoản trên môi trường deploy khác với seed mặc định -->
| Role | Email / Username | Password | Class / Notes |
| --- | --- | --- | --- |
| Admin | `seed:admin` | `1234` | System admin |
| TA 1 | `seed:ta` | `1234` | `Demo Programming Class` (Class 1) |
| TA 2 | `seed:ta2` | `1234` | `Demo Programming Class 2` (Class 2) |
| Student 1 | `seed:student` | `1234` | Enrolled in `Demo Programming Class` (Class 1) |
| Student 2 | `seed:student2` | `1234` | Enrolled in `Demo Programming Class` (Class 1) |

## 3. CI Run & Repositories
- **Backend Repository:** `https://github.com/NichikouGN/awad-LeeTKOB-backend`
- **Frontend Repository:** `https://github.com/dzqt1/awad-LeeTKOB-frontend`
- **Tag:** `pa3`
- **CI Workflow Run URL:** `https://github.com/NichikouGN/awad-LeeTKOB-backend/actions/runs/46268814527`

## 4. Committed Dev-Set Eval Run
- **Dataset:** `test/fixtures/hard-rule-dev` (10 solution-constraint pairs)
- **Predictions:** [`docs/eval/pa3-dev-run/predictions.jsonl`](docs/eval/pa3-dev-run/predictions.jsonl)
- **Decisions:** [`docs/eval/pa3-dev-run/predictions.jsonl.decisions.jsonl`](docs/eval/pa3-dev-run/predictions.jsonl.decisions.jsonl)
- **Cost Summary:** [`docs/eval/pa3-dev-run/predictions.jsonl.cost-summary.json`](docs/eval/pa3-dev-run/predictions.jsonl.cost-summary.json)
- **Summary / Metrics:** `<!-- TODO: bổ sung điểm/metrics nếu bạn có chạy eval script trên tập dev của lớp -->`

## 5. Checker Command (`Dockerfile.checker` & `MODEL_OFF=1`)
```bash
docker build -f Dockerfile.checker -t leetkob-checker:local .
docker run --rm --network none --memory 512m --pids-limit 64 \
  -e MODEL_OFF=1 \
  --mount type=bind,src="$PWD/test/fixtures/hard-rule-dev",dst=/data,readonly \
  --mount type=bind,src="$PWD/checker-output",dst=/output \
  leetkob-checker:local /data /output/predictions.jsonl
```

## 6. Screen Recording (Fallback)
- **Video URL (≤ 5 minutes, Criterion 1 flow on deployment):** `<!-- TODO: dán link video quay màn hình -->`
