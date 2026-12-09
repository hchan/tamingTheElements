---
status: done
added: 2026-12-01
---
# gate:fast priority lane on the PC

## Problem
A builder's `gate:fast` (job raw-20261201-175441-unit-98201e) shared the `cpu-short` lane (concurrency 1) with pc-gate `gate:commit` runs, short e2e and other builders' unit jobs, sat 60 min and was cancelled with exit 94. The owner wants unit gates on the PC, not the Mac (battery), so the fix is a lane, not a Mac fallback.

## Proposed fix (implemented)
- Server (`tools/gpu-queue/ctl.py`): new pueue group `cpu-unit` (parallel 1, created by `init` when missing), part of `LANES`, `CPU_GROUPS` (thermal and RAM holds still apply) and accepted by `submit-raw`; `version` advertises cap `raw-lane-unit`. The server on the PC needs `pnpm gpu:setup` (or a ctl restart) once to pick it up.
- Client (`tools/gpu-queue/client.ts`): `effectiveLane` sends `cpu-unit` only when the server has `raw-lane-unit`, else `cpu-short` (old server, old behaviour).
- `tools/ci/gate-pc.ts` builds its queue with `UNIT_LANE` (`realQueue(env, repo, lane)` in pc-gate-real.ts). pc-gate, check:pc and every e2e route are unchanged.
- `offload-routes.json` unit-gate note corrected: 93/94/97 after submit never fall back to the Mac.

## Not done / follow-up
The unit lane still shares the PC's cores with a running e2e (1 browser worker); no CPU limit was added.

## Test
`tests/repo/gpu-queue-lane.test.ts` (cap fallback; e2e lanes untouched), `tests/repo/gate-pc.test.ts` and `tests/repo/pc-gate-real.test.ts` (unit queue submits to `cpu-unit`, default stays `cpu-short`), `tools/gpu-queue/test_ctl.py` (lane accepted, bogus lane exit 2, cap advertised).
