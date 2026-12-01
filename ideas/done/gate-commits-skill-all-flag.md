---
status: done
added: 2026-12-01
---

# Gate-commits skill: document pc:greens --all

## Problem

`.claude/skills/list-table-of-last-gate-commits/SKILL.md` said `pc:greens` has no `--all` flag. `tools/ci/pc-greens.ts` accepts `--n`, `--json` and `--all` (includes Mac rows) and prints a machine column; by default only PC rows count, and `newestGreen` counts PC rows only. The nightly target uses only PC greens younger than 6 h (`LAST_GREEN_MAX_AGE_MS` in `tools/ci/nightly-target.ts`).

## Proposed fix

Update the skill's flag list and table notes (machine column, PC-only default, 6 h nightly rule).

## Test

`tests/repo/gate-commits-skill.test.ts` pins the skill's flag list to the flags in pc-greens.ts and fails on the old "there is no `--all`" text.
