---
status: done
added: 2026-12-01
---

# e2e reruns owed 2026-12-01 (one batched PC run)

## Problem

Each earlier run of these ended with exit 94 or 95, so there is no verdict. Each owes one PC run once the PC is free:

- `tests/e2e/headless-fixed-tick-shots.spec.ts -g "daze HALF then IMMUNE"` (branch a232ed0d)
- the wraith veiled Echo shot (`ideas/brainstorm/wraith-veiled-echo-shot.md`)
- `tests/e2e/parity/golden-paths.spec.ts` and `tests/e2e/training-panel.spec.ts`
- the noise backdrop spec and its four shots (branch a061d51)
- `tests/e2e/arcade-tag.spec.ts`

## Proposed fix

Batch all of them into ONE `pnpm e2e -- <specs>` invocation through the router (not one job each), after `pnpm pc:probe` shows the PC free. Record each spec's verdict and the `e2e ran on:` line.

## Test

One run, every listed spec has a pass or a recorded red.

## Result 2026-12-01 (e2e-reruns-owed-1201)

One batched run: `e2e ran on: PC (job 20261201-214751-short-9d2ba9, short lane) -> exit 1` (62 passed, 4 failed, 11m23s; worktree at main a3b3b83, router reported requested sha 1ba6526). Red specs rerun once: `e2e ran on: PC (job 20261201-215952-short-4ec1c1, short lane) -> exit 1` (0 passed, 4 failed).

| Spec | Verdict |
|---|---|
| headless-fixed-tick-shots (12 tests; "daze HALF then IMMUNE" is not on main, lives on branch a232ed0d) | pass |
| status-fx (4, includes veiled Echo; shots in `.scratch/remote-e2e/20261201-214751-short-9d2ba9/shots-named/`, veil not judged by eye here) | pass |
| parity/golden-paths (13) | pass |
| training-panel (2) | pass |
| stage-noise-shot (4: fire, water, earth, air) | RED on both runs, all attempts: stage-noise-shot.spec.ts:40 `expect(t?.noise.made).toBe(true)`, received false |
| arena-smoke (2), battle-teardown (1), match-end (5), round-result (2), round-result-real-fight (1) | pass |
| arcade-audio (2), playtest-replay (1), sfx-wiring (1), cleanse-fx (4), cc-fx (5), cc-fx-shot (7) | pass |
| arcade-tag | skipped by instruction (just re-verified) |

Note: the noise spec on main (commit 68ad1d9ce) expects `arena.terrain().noise.made`; branch a061d51 is unmerged, so the red is probably the noise layer itself not being created on main. See `stage-noise-shot-red-1201`.
