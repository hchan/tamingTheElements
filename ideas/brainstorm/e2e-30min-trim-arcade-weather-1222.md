---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---
# e2e 30-min trim: tests/e2e/arcade-weather.spec.ts (e2e-30min-trim-arcade-weather-1222)

Cut the wall time of tests/e2e/arcade-weather.spec.ts by 15% or more (175 s test time in the 2026-12-21 full PC run, measurement)
without losing a behavioural assertion. Do not touch arcade-pan.spec.ts or tests/e2e/support/.

## Outcome

Bar (15% less wall time) not met; no spec change landed, only this record. All numbers are measurements on the PC, one run each.
The 175 s in the brief is not what the spec costs now: before, 3 tests 33.5 s of test time, 46.4 s wall (job raw-20261223-000236-short-f9d6cd, PC load1 avg 10.4). The spec already uses `?ff=fastAnnounce` (announcer-min-gap-test-flag-1221).
Tried: merging the reduced-motion test and the Classic check into the Arcade demo test (3 tests to 2; the weather view re-reads prefs only every 50 ticks, so the merge needs a `step(50)` after `emulateMedia`, found by a red first run, raw-20261223-001309-short-ce8879). Green after: 2 tests, 31.3 s test time, 43.3 s wall (job raw-20261223-001557-short-9d7ca6, PC load1 avg 9.9). That is 6.7% wall, 6.6% test time, below the bar, and it dropped one assertion (expects floor 36 to 35), so it was reverted.
Each test costs about 6 to 8 s of fixture and boot overhead plus real-time polls; the remaining time is the sim steps and boots, which merging only trims by one boot. Further cuts need a cheaper arena boot, not spec edits.
e2e ran on: PC (queue job raw-20261223-001557-short-9d7ca6, short lane) -> exit 0.
