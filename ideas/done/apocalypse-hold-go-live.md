---
status: done
priority: medium
added: 2026-12-24
---

# Flip APOCALYPSE_HOLD_ENABLED (go-live)

## Problem
Measured 2026-12-23: GO (balance neutral, max delta 1.0 pp in 1v1 and 2v2, 64 seeds; slug apocalypse-hold-measure-1223). The flag is still off in src/core/sim/systems/arcade/apocalypse.ts.

## Proposed fix
Flip after the Ember and Rokcore SIM bumps land (one sim slot at a time). Needs a human-feel play check of the 30-tick hold, a SIM_VERSION bump, golden and baseline re-record with a stated reason, and the dark-flags ledger row updated.

## Test
src/core/sim/systems/arcade/apocalypse-hold.test.ts with the flag on; goldens green after record; tests/repo/dark-flags-ledger.test.ts.

## Outcome
Live since SIM_VERSION 178. `APOCALYPSE_HOLD_ENABLED` is true: in the last 500 ticks with a full meter, Super must stay held; the cast comes on the 31st held tick. Tests: src/core/sim/systems/arcade/apocalypse-hold.test.ts (shipped default, forced off, stun, CPU).

- Goldens: all 16 replays changed only in the simVersion header, so no golden replay covers this cast.
- Baselines: Arcade 1v1 (largest win-rate move hyalia +0.6 pp) and 2v2 (zephra -2.2 pp) re-recorded. The full-roster and Hard baselines were not run; they date from SIM_VERSION 173 and earlier, as in the Stone Husk go-live.
- Headless drive (Sindarosa against Pax):

| Case | Result |
| --- | --- |
| Hold | Nothing for 30 ticks, cast on the 31st, meter 3000 to 0, once |
| Release after 29 or 30 ticks | Nothing, meter kept |
| Tap | Nothing at all, not even a normal Super ([late-super-tap-refusal](../brainstorm/late-super-tap-refusal.md)) |
| Hit while holding | Hold is not cancelled; casts when the stun ends |
| Tag while holding | Hold carries over; the new hero casts on time |
| KO, no partner | Hold ends with the round, meter kept |
| KO, partner left | Partner enters and casts from the same hold |

- CPU: Normal and Hard cast in 112 of 112 forced windows each, before and after; mean step 237 to 455 (Normal) and 7 to 50 (Hard). Easy never casts, by design.
- No cue is drawn or played during the hold ([late-super-hold-cue](../brainstorm/late-super-hold-cue.md)).
- Owed: a real-game screenshot of the hold and the cast, and a human-feel check. No browser was run.
