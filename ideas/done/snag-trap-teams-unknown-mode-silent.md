---
status: done
added: 2026-12-13
priority: low
---

# snag-trap-teams.mts: unknown mode ran nothing, printed done, exit 0

## Problem

A missing or mistyped mode (`snagg`, `--bogus-zz`, none) fell through the if/else chain and printed `done` with exit 0.

## Fix

Added tools/sim/snag-trap-mode.mts (`parseSnagTrapMode`, pure): only snag, teams, partners pass, and a flag-like output path is rejected. The script prints usage on stderr and exits 2. Test: tests/repo/snag-trap-teams-mode.test.ts.

Done: 2026-12-13.
