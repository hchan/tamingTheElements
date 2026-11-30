---
status: done
priority: high
sim: no
size: S
added: 2026-11-30
---

# Nightly NOT PUSHED auto-diagnose

## Problem

The 02:00 push failed on 2026-11-30 (precheck red from git env pollution) and nothing acted until the owner asked. Rule 8 of the coordinator loop says to diagnose, but the tick only reported.

## Fix

`pnpm nightly:diagnose` (tools/ci/nightly-diagnose.ts, pure core plus thin CLI): reads the newest `tte-gate/nightly-{fix,push}-status.json`; when `pushed:false`, or past 05:00 local (`MISSED_PUSH_CHECK_HOUR`) with origin/main unchanged since the 02:00 slot while main is ahead, prints a builder brief (cause, failing tests with file:line, log tail path, constraints) and exits 20; 0 when fine. A once-per-night marker (`--mark`) stops later ticks relaunching. Rule 1 of coordinator-loop.md tells the tick to run it and launch a builder in the same tick.

## Test

tests/repo/nightly-diagnose.test.ts: pushed:false gives exit-20 brief with file:line, 04:59 vs 05:00 boundary, marker suppresses relaunch, pushed night is fine.
