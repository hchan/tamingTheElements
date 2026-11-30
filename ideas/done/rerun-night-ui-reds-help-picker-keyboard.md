---
status: done
added: 2026-11-29
sim: no
size: S
---

# Rerun the four UI specs the 2026-11-29 night listed as red, fix what is still red

The night's Do next lines name four UI specs to rerun on current main: `tests/e2e/help-controls.spec.ts` (Jump to label own line, five chips one row), `tests/e2e/hero-unselect.spec.ts` (World Tour picker tile names not clipped), `tests/e2e/keyboard.spec.ts` (no keyboard trap on #help), `tests/e2e/picker-bar.spec.ts` (slots and first tile row above the bar at scroll 0). Several were fixed by day builders since (help chips, responsive).

Do: `corepack pnpm e2e -- <the four specs>` through the router; for each red, fix the cause (CSS or view, no sim), rerun the same spec until green, cap 3 rounds; report which were already green. Copy the `e2e ran on:` line.

Files: tests/e2e/help-controls.spec.ts, tests/e2e/hero-unselect.spec.ts, tests/e2e/keyboard.spec.ts, tests/e2e/picker-bar.spec.ts (read; edit only what a red needs). Do not touch tools/ci/known-red.json (shared, claimed elsewhere).
Sim-blocked: no
Shared files: none

Progress: 2026-11-29 all four specs already green on main 889d695 (39 passed, 0 failed, PC short lane job 20261129-145343-short-0c0e30). No fix needed.
