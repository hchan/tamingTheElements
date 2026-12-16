---
status: done
added: 2026-12-15
priority: medium
---
# Prove picker-more-below-shot spec on the PC

Run `pnpm e2e -- tests/e2e/picker-more-below-shot.spec.ts` through the router (PC) and record the result.

## Result

Both viewports (1280x720, 800x500) green, 2 passed, 0 failed, no spec change needed. Run twice on the committed tree (second run reused the same-tree job).

e2e ran on: PC (queue job raw-20261216-004204-short-eae505, short lane, sha 7ed1f23 = snapshot of HEAD 90bdfce, 2026-12-15T16:43-08:00) -> exit 0
