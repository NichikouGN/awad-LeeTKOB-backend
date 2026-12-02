# Infix to postfix conversion

Given a valid infix arithmetic expression, convert it to postfix notation. Operands are lowercase letters or non-negative integer literals. The expression may contain the binary operators `+`, `-`, `*`, `/`, as well as parentheses. Whitespace in the expression should be ignored.

Operator precedence, from highest to lowest, is  `*` and `/`, then `+` and `-`. The operators are left-associative. Parentheses override precedence.

You must design your own stack data structure for this assignment.

## Input
1 line: containing a valid infix expression.

## Output
1 line: equivalent postfix expression. Separate each operand and operator with a single space.

## Example
Input
```
(a+b)*(c-d)
```
Output
```
a b + c d - *
```

## Limits
Time limit: 2 seconds. Memory limit: 256 MB. Compiled with `g++ -std=c++17 -O2`.

## Constraints
The lab constraints and their deductions are in `constraints.json`. A submission is Accepted when it passes every test; the constraints are checked separately, before grades are published.
