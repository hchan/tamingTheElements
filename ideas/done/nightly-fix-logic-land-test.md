---
status: done
added: 2026-11-30
sim: no
size: S
---

# Unit tests for uncovered branches of nightly-fix-logic-land

Most exports are covered in tests/repo/nightly-fix-pure.test.ts. Uncovered: the integrationRefusals noEnvOverride branch (false refuses, undefined/true do not), exact message strings of pushBlockers/landBlockers, and mergedBranchName with a custom prefix and the -19 boundary. Added in tests/repo/nightly-fix-logic-land.test.ts.
