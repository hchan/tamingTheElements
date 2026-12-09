---
status: done
priority: low
added: 2026-12-08
---

# merge-queue --timeout must be positive

`parseArgs` in tools/ci/merge-queue.ts accepts `--timeout 0`, `-5` and `''` (Number('') is 0), so the gate wait times out at once. Require a value above 0.
