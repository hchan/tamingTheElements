---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: qa
---
# The seeded random-play tests are cheaper to run and still catch their faults

## Goal

Bring every permanent random-play test file under 12 s on a quiet Mac without losing what it can catch.

## Files

- `src/game/app/online-random-play.test.ts`
- `src/game/app/two-peer-all-heroes.test.ts`
- `src/game/scenes/every-move-draws.dom.test.ts`
- `src/game/scenes/replay-as-played.dom.test.ts`

## Acceptance

- Each changed file fails again when the fault it was written for is put back.
- No game code changes; no fewer heroes or event kinds reached.

## Outcome

Four files were cheapened. Seconds are vitest's own duration of one file alone on a 14-core Mac, with the 1 minute load
beside each. The Mac was never quiet (load 10 to 90), so "under 12 s on a quiet Mac" is an estimate, not measured;
`every-move-draws` and `two-peer-all-heroes` are the closest to the line.

| file | before (load) | after (load) | how | fails again when |
| --- | --- | --- | --- | --- |
| `online-random-play` | 26.0 (11), 24.1 (30) | 12.8 (13), 12.2 (16) | three everyday matches with shorter seeds; `TTE_RANDOM_SEEDS` hunts as before | the owed-press queue of `arena-online-step.ts` is put back to its old form (all 3 matches) |
| `two-peer-all-heroes` | 23.9 (18) | 12.6 (22) | shorter seeds; hashes every 25 ticks (the app: 50); only the first round of the no-key fight runs out on the clock | a rollback keeps the `arcade` state instead of restoring it |
| `every-move-draws` | 27.2 (18), 34.8 (22) | 21.2 (32); before the last round cut 14.0 (16), 15.4 (14) | two ticks a drawn frame, rounds cut sooner; `TTE_RANDOM_SEEDS` draws every tick | the mote texture is not made ("unknown texture tte:mote") |
| `replay-as-played` | 15.2 (17), 21.3 (20) | 8.7 (13) | the real 1.6 s pause before the results is skipped | assist picks are left out of the replay header |

Unchanged, already under 12 s alone: `random-fight` 11.9, `menu-walk` 6.6, `board-random` 6.1, `training-random` 6.1,
`replay-playback-random` 1.2 (all at load 10), `random-bot-audit` 0.3. Left alone: career random tests and `src/core/sim`
(`sim-property-invariants`, 29.8 in the full run).

Not fixed, seen while trimming: with some seeds, a knockout can copy a picture that was never drawn (texture `__DEFAULT`,
scale 0, invisible) in `src/game/views/pose-ghosts.ts`.

Slowest 15 files, one run of each project with 4 workers (seconds in that run, load about 5 to 20; project wall times core
188, repo 605, dom 218). The full-run figures are before this change:

| s | file |
| --- | --- |
| 210.7 | `tests/repo/ci-tools-extra-args.test.ts` (failed in that run, time likely inflated by a network drop) |
| 109.0 | `src/game/app/tutorial-finishable-sim.dom.test.ts` |
| 73.9 | `tests/repo/mq-add-subject.test.ts` |
| 72.5 | `tests/repo/ability-usage.test.ts` |
| 66.3 | `tests/repo/fun-gate.test.ts` |
| 50.8 | `src/game/app/online-rollback-truth.dom.test.ts` |
| 44.4 | `tests/repo/mq-add-guard.test.ts` |
| 44.2 | `src/game/scenes/round-end.dom.test.ts` |
| 43.7 | `src/game/scenes/every-move-draws.dom.test.ts` |
| 31.9 | `src/game/app/two-peer-all-heroes.test.ts` |
| 29.8 | `src/core/sim/sim-property-invariants.test.ts` |
| 28.7 | `src/ui/screens/hero-facts.dom.test.ts` |
| 27.9 | `src/game/app/online-random-play.test.ts` |
| 26.5 | `tests/repo/e2e-server.test.ts` |
| 24.3 | `tests/repo/mq-reverted-merge-reenters.test.ts` |

Four repo files failed in that run with no change under `tests/repo` (not investigated): `ci-tools-extra-args`,
`disk-guard-finished-agents`, `e2e-assertion-ledger`, `e2e-raw-waits`.
