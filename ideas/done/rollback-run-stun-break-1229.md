---
status: done
added: 2026-12-29
priority: high
size: M
sim: no
class: bug
---
# Do Run boost and the Run stun break stay in step and cue once under rollback?

SIM 192 turned both on by default. Check two online players under rollback: equal per-tick hashes against a straight run of
the confirmed inputs, and picture and sound cues (BREAK FREE, run trail, dash sound) exactly once, neither doubled nor lost.
Client or net faults are fixed with a failing test; sim-rule faults are only reported.

## Outcome

Hashes stay in step. Cues did not, on the client side; fixed. No sim-rule fault was found.

Measured headlessly in Node (two `LockstepSession`s, random heroes, four link profiles, input delay 0 or 2), against a straight
run of the confirmed inputs:

- Before (300 matches): 1,429,076 tick hashes, no mismatch; 453,225 rollbacks up to 8 ticks deep; 517 stun breaks. Of the
  1,034 BREAK FREE showings owed (two sides) 657 came once, 375 never, 2 twice. The dash sound came twice for 330 run starts
  of 9,220. The run trail was missing on 15 of 421,736 ticks with a matching state.
- BREAK FREE: `runStarted` now carries `broke` (an event field only: no rule, hash, golden or SIM_VERSION change).
- Dash sound: `runStarted` is a one-off in `PlayOnce`; a start restated as a break is marked `heard` and not sounded again.
- Trail: read from the match state (`running`), not from start and end events.

- After (420 matches, the same 300 and 120 more): 2,000,294 tick hashes, no mismatch. BREAK FREE came once for all 1,440
  showings owed. Of 12,904 dash sounds owed none came twice; one start was moved 9 ticks by two corrections and sounded once,
  at the first prediction. The run trail was missing on no tick.

A cue that was only predicted and then rolled back still shows once: it cannot be un-played (after the fix, 438 dash sounds
and 1 BREAK FREE for starts that did not happen).

Tests: `src/game/app/online-run-rollback.test.ts`, `src/game/net/play-once.test.ts`, `src/game/fx/run-cue.test.ts`,
`src/game/audio/arcade-cues.test.ts`.
