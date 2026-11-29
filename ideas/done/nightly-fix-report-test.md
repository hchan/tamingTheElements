---
status: done
added: 2026-11-29
---

# Direct test for tools/ci/nightly-fix-logic-report.ts

sim: no | size: small | blocked-by: none

No test imports tools/ci/nightly-fix-logic-report.ts directly. Add tests/repo/nightly-fix-logic-report.test.ts covering: finalState, slug (truncates at 40), errorTail (last ERR_LINES lines, cut 160), describeFix, morningReport. Pure functions; no source edit unless a bug is found (report it). Prove a test fails when one branch is mutated, then revert. Do not touch tools/ci/*.json.
