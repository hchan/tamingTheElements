---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for run-match-sim

## Problem

tools/sim/run-match-sim.ts (`runMatch`, the headless match runner) had no direct unit test.

## Fix

tests/repo/run-match-sim.test.ts: 14 short-match tests (determinism, timeout and stalemate end reasons, KO and winner side mapping with
`aIsTeam0` both ways, `onTick`, 3-decimal rounding, rosters, team sizes, arcade fun block, arcade flags, arcade damage attribution).
No source change; no bug found. `damageBySide` means damage dealt BY that side (documented in a test comment).
