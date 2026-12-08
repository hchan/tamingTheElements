---
status: done
added: 2026-12-02
---

# e2e:runs: torn history lines and rows without a start time must show as rows

## Problem

`tools/ci/e2e-runs.ts` already counts torn or non-object lines of `nightly-history.jsonl` and prints a footer count
(`parseHistoryCounted`, `tableText`). Still silent: (1) no stderr line names the file or the line; (2) a torn line is not a
row, so a red night that was torn on write is absent from the table and `consecutiveNonPass` undercounts it; (3) a parsed
row whose `startedAt` is missing or unparsable is dropped by the `isFinite` filter in `runsFrom` and is not even counted as
corrupt; (4) a missing or unreadable history file is swallowed by an empty `catch`. A silent check counts as red.

## Proposed fix

Each bad line and each row without a usable `startedAt` becomes an `unreadable` row (reason `history line N`), placed by file
order (just after the last good row before it) and counted as non-pass in `consecutiveNonPass`. `main` writes one stderr line
per bad line naming the file, and a stderr line when the history file is missing or unreadable.

## Test

`tests/repo/e2e-runs.test.ts`: a torn line between two runs gives an `unreadable` row and raises `consecutiveNonPass`; a row
without `startedAt` gives an `unreadable` row and `corrupt` counts it; `main` on a fixture repo prints the stderr line naming the file.
