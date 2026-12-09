---
status: done
added: 2026-12-01
---

# gate-rerun isIncompleteResult has no direct test

## Problem

`isIncompleteResult` in tools/ci/gate-rerun.ts decides whether a red `test` step is a crash or has fewer `FAIL ` lines than the summary's `Tests  N failed` count, and so is not a clean flaky candidate for the single rerun. Nothing in tests/ names it, so changing `>` to `>=` or dropping a crash marker or the ANSI strip would go unnoticed and could rerun a partial red.

## Proposed fix

Add tests/repo/gate-rerun-incomplete.test.ts that calls `isIncompleteResult` directly. No change to tools/ci/gate.ts or gate-rerun.ts.

## Test

Five cases: "Unhandled Rejection" gives true; `Tests  3 failed` with 2 FAIL lines gives true; 3 failed with 3 FAIL lines gives false; no summary line gives false; ANSI-coloured crash text gives true. Mutation check: `>` to `>=` makes the 3-of-3 case fail.
