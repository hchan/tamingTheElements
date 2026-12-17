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
Run 1 (router): exit 95, PC busy; retried after the coordinator's go.
Run 2 (ladder + survival + tour specs): 7 passed, 0 failed, exit 0. e2e ran on: PC (job raw-20261217-083047-short-1a685c, short lane, snapshot of HEAD f69cfa5).
Run 3 (tour.spec.ts --repeat-each 6): 30 passed, 0 failed, 7m02s, exit 0. e2e ran on: PC (job raw-20261217-085401-short-cec5bc, short lane, snapshot of HEAD f69cfa5).
Verdict: no flake in 6 repeats; the line-22 splash timeout did not reproduce. No spec change made. Left in-progress for the coordinator to close.
