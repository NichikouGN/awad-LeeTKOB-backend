# AI use log

## P-01 — Solutions for Sieve of Eratosthenes problems (Github Copilot - 2026-12-01)

- **Request:** make 7 solutions of implement Sieve of Eratosthenes algorithm 
- **Changed:** add `using namespace std;` and remove `std::` prefix to look like students' regular code, add evidence for actual call of violated alias in s04.
- **Validation:** run every solutions AI generated to confirm it runable and read to make sure the code match the labels.

## P-02 — Infix to Postfix case (Github Copilot - 2026-12-01)

- **Request:** write the statement, constraints, tests, and solutions for infix-to-postfix conversion
- **Rejected:** including `^` operator for this lab, constraints and tests around `^` operator. 
- **Validation:** check expected outputs with an independent shunting-yard reference and run `eval.mjs` to validate all labels and evidence. Run every solutions AI generated to confirm it runable and read to make sure the code match the labels.

## P-03 — Fix the checker (Github Copilot - 2026-12-02)

- **Request:** update the hardrule checker to work with preproccessing define and recognize violated member call from object; update the prompt instructions to reduce false-positive violation detections by the model.
- **Change:** change the prompt instructions to prevent model return evidence on pass check and make it to return more specific evidences for algorithm violation.
- **Validation:** run the checker without model to confirm it works for hardrule check and with model to confirm it pass `eval.mjs` check.