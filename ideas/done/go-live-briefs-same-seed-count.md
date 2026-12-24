---
status: done
priority: low
added: 2026-12-24
---

# Go-live balance measures use one seed count on both arms

## Problem
Comparing a new measure to the 16-seed baselines gave false FAILs (Apocalypse 2v2): the arms had different seed counts, so noise read as a delta.

## Proposed fix
State in the go-live brief template that the flag-on and flag-off arms run the same seeds and the same count; re-run the baseline arm instead of reusing a smaller recorded one.

## Test
A repo test over the brief template or measure tool that rejects unequal arm seed counts.

## Outcome
`balance:compare` (tools/sim/balance.ts `seedMismatchMessage`) refuses unequal seed counts or seed bases with exit 2 unless `--allow-seed-mismatch`; test: tests/repo/balance-gate.test.ts ('refuses unequal seed counts'). Sentence added to docs/BALANCE.md.
