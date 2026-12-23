---
status: done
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

## Outcome
- One file per row in `docs/qa-regressions/` (the 10 existing rows migrated with unchanged content; links are one `../` deeper in the files); `tools/docs/qa-regressions-table.ts` writes the table between markers in docs/QA-REGRESSIONS.md, sorted by date then file name. Run it with `corepack pnpm exec tsx tools/docs/qa-regressions-table.ts` (`--check` verifies).
- A row appended to the table the old way is converted into a row file by the next generator run (not lost); the stale-table test fails on it and says how to convert.
- `.gitattributes` gives docs/QA-REGRESSIONS.md `merge=union`, so two branches each adding a row merge without conflict.
- Tests: `tests/repo/qa-regressions-table.test.ts` (stale table, hand-appended row, union merge of two branches); `tests/repo/done-bug-ideas-name-a-test.test.ts` unchanged and green.
