---
status: idea
added: 2026-11-29
---

# Merge queue refuses a branch that deletes a test file

sim: no | size: small | blocked-by: none

The merge-queue cheap check should refuse a branch that deletes a *.test.ts or *.spec.ts unless the subject says split, delete, remove, drop or move. Reuse isTestFile from tools/ci/redmain-fix-logic.ts. Test in tests/repo that fails without the guard. Files: tools/ci/merge-queue*.ts and the test only.
