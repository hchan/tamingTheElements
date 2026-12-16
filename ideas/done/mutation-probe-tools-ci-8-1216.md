---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation-probe tools/ci helpers (mutation-probe-tools-ci-8-1216)

Probed 14 mutants in 10 tools/ci helpers. Survivors of their sibling tests now have cases in tests/repo/ci-8-mutation-probes.test.ts: retryOn89 attempt cap (`<=`), estimateSec default (`?? 0`), loadVerdict inclusive cap. Equivalent, no test: exitToResult isInteger guard (resultFromExit covers it), isRecordedE2eRed `=== 'e2e'` vs `!== 'unit'`. The other cases are kept as extra pins.
