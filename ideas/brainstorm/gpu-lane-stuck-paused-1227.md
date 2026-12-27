---
status: idea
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
