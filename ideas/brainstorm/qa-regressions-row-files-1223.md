---
status: idea
added: 2026-12-23
priority: medium
class: process
---

# QA-REGRESSIONS rows as one file each, so merges stop conflicting

Seen 2026-12-23: two merge-queue rows (mq-runner-launchd-1222, pc-gate-status-stale-place-1222) failed with rc=4 on the same conflict in docs/QA-REGRESSIONS.md, because every owner-reported bug appends a row at the end of one table.

## Shape
- One small file per row under `docs/qa-regressions/<slug>.md` (frontmatter: date, bug, test path).
- A generator (`tools/docs/qa-regressions-table.ts`) builds the table in docs/QA-REGRESSIONS.md between markers; a repo test fails when the table is stale.
- `tests/repo/done-bug-ideas-name-a-test.test.ts` and any test that reads the table keep passing.

## Acceptance
- A test shows two branches adding rows no longer touch the same file.
- Existing rows are migrated unchanged.
