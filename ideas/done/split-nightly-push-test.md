---
status: done
added: 2026-12-08
sim: no
size: S
---
# Split tests/repo/nightly-push.test.ts (494 of 500 lines)

Split by describe group into nightly-push.test.ts (pure decision + collect-and-fix fake runner) and nightly-push-second-chance.test.ts (pushArgsFor/dispatchPages, second chance, unrelated reds, redsAreUnrelated). No helper file needed: the groups share only two constants. Acceptance: both under 300 lines, same `it` count.

## Result

- Executed tests before: 55 (main version run), after: 55 (293 + 208 lines). Source `it` blocks: 48 before, 32 + 16 after.
