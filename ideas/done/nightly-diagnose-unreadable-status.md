---
status: done
added: 2026-12-02
---
# nightly:diagnose must not call a wrong-shaped status file fine

## Problem
`tools/ci/nightly-diagnose.ts` already exits 22 for status files with corrupt JSON (readJson catch). But valid JSON of the wrong shape (`null`, `[]`, `{}`, no `finishedAt`, non-boolean `pushed`) parses fine, then `statusNight(new Date(undefined))` yields `NaN-NaN-NaN`, the status counts as "not tonight's" and is ignored: the verdict can be exit 0 "night is fine" with a silent torn/garbled status. A silent check is a red.
Git failures: rev-parse --git-common-dir failure already exits 22; reflog/rev-list failure is a deliberate documented skip (fresh clone) with a loud stderr line, left unchanged.

## Proposed fix
Add `statusShapeError` and `readStatus` in nightly-diagnose.ts: a shape-invalid status is pushed to the existing `unreadable` list, so the existing RED line and `exitWithUnreadable` (0 -> 22) apply.

## Test
tests/*/nightly-diagnose.test.ts: CLI cases for null, {}, [], no finishedAt, bad finishedAt, empty file each exit 22 with the RED line naming nightly-fix-status.json.
