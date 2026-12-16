---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Direct tests for failingRule and supersedingGreen

Added tests/repo/nightly-push-failing-rule.test.ts (failingRule in tools/ci/nightly-push.ts) and a supersedingGreen block in
tests/repo/nightly-pc-gate.test.ts (tools/ci/nightly-pc-gate.ts). Both functions were already exported; no source change.
