# AI use log

## P-01 — Solutions for Sieve of Eratosthenes problems (2026-12-01)

- **Request:** make 7 solutions of implement Sieve of Eratosthenes algorithm 
- **Changed:** add `using namespace std;` and remove `std::` prefix to look like students' regular code, add evidence for actual call of violated alias in s04.
- **Validation:** run every solutions AI generated to confirm it runable and read to make sure the code match the labels.

## P-02 — Infix to Postfix case (2026-12-01)

- **Request:** write the statement, constraints, tests, and solutions for infix-to-postfix conversion
- **Rejected:** including `^` operator for this lab, constraints and tests around `^` operator. 
- **Validation:** check expected outputs with an independent shunting-yard reference and run `eval.mjs` to validate all labels and evidence. Run every solutions AI generated to confirm it runable and read to make sure the code match the labels.