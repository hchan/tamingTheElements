---
status: done
added: 2026-12-01
sim: no
size: S
blocked-by: pc-greens-command
---

# Gate ledger: record Mac gate rows

blocked-by: pc-greens-command

## Problem
Full darwin `gate:commit` runs and the cpu-slot fallback leave no row in the pc-runs ledger, so the greens table cannot show which machine ran a gate or that a Mac run happened.

## Proposed change
`tools/ci/gate.ts` (full darwin gate:commit) and `tools/ci/cpu-slot.ts:252-260` (fallback) append ledger rows with machine `'mac'`; widen the type at `tools/ci/pc-run.ts:17`. Fallback rows are never green. `pc:greens` shows Mac rows only with `--all`.

## Test
A fake darwin gate appends one `mac` row; a fallback row has no pass status; `pc:greens` omits both without `--all` and lists them with it.
