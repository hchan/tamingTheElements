---
status: done
added: 2026-12-27
priority: high
class: bug
---

# gpu-lane-stuck-paused-1227

## Problem

Measured 2026-12-27 02:37 on the PC job server: the `gpu` lane showed 0 running and 5 queued with the GPU idle at 26 C, the art window open, 20 GB RAM free and the watchdog alive. `gpu:status --json` showed `paused: {"ram": false}`, so no thermal, RAM or admin hold was recorded. Two of the queued jobs date from 2026-12-10.

## Hypothesis (not confirmed)

The pueue group `gpu` is Paused without a recorded reason. `watchdog_tick` only restarts it when `paused_by_us` is set, and `status` does not show whether a group is paused.

## Plan

1. `status`, `gpu:status` and `pc:probe` say when a lane's group is paused with no recorded reason.
2. The watchdog starts such a gpu group, never undoing a thermal, RAM or admin hold.
3. The watchdog restarts itself when ctl.py changes on disk, so a `gpu:setup` takes effect.

## Outcome

- Tests: `tools/gpu-queue/test_ctl.py` (classes `Status`, `Watchdog`, `SelfReload`), `tests/repo/gpu-jobs-cli.test.ts`, `tests/repo/pc-probe-queue.test.ts`.
- A lane paused with no recorded reason is now named by `status`, `gpu:status` and `pc:probe`.
- The watchdog starts such a gpu group (group only, never a task), not under a recorded thermal, RAM or admin hold, nor while over 80 C or under the RAM floor. A failed start is retried; `pause.lock` keeps a mid-tick admin pause.
- The watchdog execs the new ctl.py between ticks after a later `gpu:setup`.
- The live cause is unconfirmed: nothing was deployed. The watchdog already running on the PC has no reload code, so it needs one restart after this deploy. Follow-up: `ideas/brainstorm/gpu-lane-deploy-check-1227.md`.

A stashed or locked entry, or a group parallel limit of 0, could also leave a lane idle with queued jobs; `gpu:status` cannot rule either out.
