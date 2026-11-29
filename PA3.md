# PA3 — LeeTKOB Prototype with the LLM Feature Running

## 1. Public Deployment
- **Frontend URL:** `<!-- TODO: điền URL frontend đã deploy -->`
- **Backend API URL:** `<!-- TODO: điền URL backend đã deploy -->`
- **Deployment status:** Kept running until PA#4 marks are out.

## 2. Test Accounts
<!-- TODO: Cập nhật lại nếu tài khoản trên môi trường deploy khác với seed mặc định -->
| Role | Email / Username | Password | Notes |
| --- | --- | --- | --- |
| Admin | `seed:admin` | `1234` | Local seed default |
| TA | `seed:ta` | `1234` | Local seed default |
| Student | `<!-- TODO -->` | `<!-- TODO -->` | <!-- TODO: tạo/ghi tài khoản student hợp lệ trên deployment --> |

## 3. CI Run
- **Repository:** `https://github.com/NichikouGN/awad-LeeTKOB-backend`
- **Tag:** `pa3`
- **CI Workflow Run URL:** `<!-- TODO: dán link GitHub Actions run cho tag pa3 -->`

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
