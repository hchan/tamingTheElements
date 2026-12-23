---
title: Rotate the victory-still fights by UTC day (full on TTE_E2E_VICTORY_STILL_FULL=1)
status: done
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

tests/e2e/victory-still.spec.ts is the longest remaining spec in tools/ci/e2e-durations.json (239 s). Run a UTC-day quarter of the per-hero fights by default,
all of them with TTE_E2E_VICTORY_STILL_FULL=1; the regression pins (nykra KO, hyalia results fit) run every day.

## Outcome

tests/e2e/victory-still.spec.ts now runs only a UTC-day subset of its 10 fights: `fightsFor` in tests/e2e/support/victory-still-rotation.ts keeps the pins (`nykra-ko`, `hyalia-win`) every day and rotates the other 8 in 4 slots (2 per day, every fight within 4 days). `TTE_E2E_VICTORY_STILL_FULL=1` (or a SHOT_DIR run) runs all. Pinned by tests/repo/victory-still-rotation.test.ts (fails on main's spec: the gating assertion).

Measured on the PC (short lane): before 52 s (idea e2e-30min-trim-victory-still-1221, 10 tests); after raw-20261223-071450-short-a3066b: 4 passed, 24 s.

Flag for the weekly rest run (owned by another agent, E2E_FULL_FLAGS in tools/ci/nightly-e2e.ts, not edited here): `TTE_E2E_VICTORY_STILL_FULL=1`.
