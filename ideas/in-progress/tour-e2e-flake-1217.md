---
status: in-progress
added: 2026-12-17
priority: medium
size: S
---

# tour.spec.ts:22 splash flake (1217)

The tour-arena-extract refactor (`src/game/app/tour-arena.ts`) was only proven by an e2e run that hit a sha mismatch, and `tests/e2e/tour.spec.ts:22` flaked once (1 s timeout waiting for the versus splash text, passed on retry).

## Plan
1. Router run of tour.spec.ts, tour-fight-match.spec.ts, tour-win.spec.ts on the merged tree.
2. `tour.spec.ts --repeat-each 6` to measure the flake rate.
3. If it flakes: fix the spec only (wait on `__TTE__` state or `settled()`, explicit larger splash timeout, no waitForTimeout); show 6/6 green.

## Result
Run 1 (router, 3 specs): exit 95, PC busy (lane lock, load or RAM wait timed out after 1200 s queued behind 2 jobs). No "e2e ran on:" line; no spec ran. Repeat-each 6 not run. Needs a re-run when the PC is free.
