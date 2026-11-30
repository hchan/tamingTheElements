---
status: done
merge: 88d8d5d62
added: 2026-11-29
---

# online-result.spec.ts fails in pickAndReady (7 P0 reds)

Goal: find why `pickAndReady` fails at tests/e2e/online-result.spec.ts:157 in the nightly (9 reds at c4cabb0, 7 of them this spec), fix the helper or the app, rerun the spec through the e2e router until green and repeat for flakiness.
Files: tests/e2e/online-result.spec.ts, tests/e2e/support. No sim files.
Acceptance: the 7 specs pass on the PC on merged main, 3 repeats.

Rerun 2026-11-29: spec green 3/3 on main f98c16332 (see online-result-rerun-1129.md).
