---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min trim: weather-d5-badge spec

Goal: tests/e2e/weather-d5-badge.spec.ts took 129 s in the last recorded full run (tools/ci/e2e-durations.json, stale Dec 2 numbers). Cut its wall time by at least 40 % without losing coverage of any product behaviour that has no unit test: drop per-iteration frame waits in the search loops, share boot work, and keep every badge assertion. Part of the owner's top goal of a full e2e run of 30 minutes or less.

## Outcome

Before (PC short lane, same PC load): 3 passed, 4m25s wall, tests 54.2 s + 84 s + 108 s = 246 s (job 20261221-135845-short-0c0947). After: 3 passed with no retries, 2m22s wall, tests 18.1 s + 50.5 s + 60 s = 129 s (job 20261221-145558-short-f14ec8), a 48 % cut (46 % wall). Changes: the first-change search jumps straight to tick 1800 (the schedule is a pure function of stage, seed and tick, unit-tested in src/core/sim/systems/arcade/ambient-weather tests, first change by 1500, crossfade done by 1650), the crossfade search starts at tick 750 (AMBIENT_FIRST_MIN_TICKS) and waits one frame per probe instead of three. All badge assertions kept. A first attempt that dropped the frames entirely failed: the ambientWeather probe reads the view, which only updates on a rendered frame.
