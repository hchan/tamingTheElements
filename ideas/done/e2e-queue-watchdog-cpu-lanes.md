---
status: done
added: 2026-11-28
---

# e2e via the job server: watchdog holds cpu lanes on thermal or RAM

Slice 2 of [e2e-on-the-job-server](../brainstorm/e2e-on-the-job-server.md) (Option B there). `watchdog_tick` in `tools/gpu-queue/ctl.py` pauses and
kills only group `gpu` (over 83 C, RAM under 4 GB for 30 s). The `cpu-short` and `cpu-full` groups (`LANES`, 1 slot each) have no
guard, so a full e2e can start while the GPU is hot or RAM is low, and the gpu lane and a cpu lane run side by side.

## Goal

Extend the existing pause state: when `thermal` or `ram` is set, also `pueue pause --group cpu-short|cpu-full --wait` (running jobs
finish, nothing new starts; never kill an e2e for heat, the GPU job is the heat source) and resume them with the gpu group when every
reason has cleared. Also hold a cpu lane start while the GPU is above 80 C (start gate, not a kill). Night art never preempts e2e:
no priority change, only the start hold.

## Files (2)

- `tools/gpu-queue/ctl.py` (`watchdog_tick`, `pause_state`; the `admin` pause stays gpu-only).
- `tools/gpu-queue/test_ctl.py` (fake pueue: thermal and RAM pause and resume the cpu groups; admin pause leaves them alone).

## Acceptance

`python3 -m unittest` for `test_ctl.py` (via the existing repo test that runs it) is green; `pnpm gpu:status` output shape unchanged.
Needs `pnpm gpu:setup` to deploy; the coordinator does that, not the builder.

## DO NOT

No change to `e2e-route.ts`. No PC access from the builder. Do not hold the `cpu-short` lane used by `pc:gate` longer than the gpu pause.

## Shipped

2026-11-28: `watchdog_tick` pauses cpu-short and cpu-full (`--wait`) on thermal, RAM or GPU above 80 C and starts them when clear; admin pause stays gpu-only; 4 tests in `test_ctl.py`. Needs `pnpm gpu:setup`.
