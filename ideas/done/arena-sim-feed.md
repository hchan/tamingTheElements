---
status: done
added: 2026-12-01
---

# arena-sim-feed

## Problem

`Arena.advance()` and the replay feed each held a copy of the per-tick event fan-out.

## Proposed fix

`TickPipeline.consume(events, LIVE_TICK | REPLAY_TICK)` in `src/game/scenes/arena-tick-pipeline.ts`, a getter-only host, one fixed order; the end check, online step and lingerSession stay in Arena.

## Test

`arena-tick-pipeline.test.ts`: live and replay order, `[]` still fans out, same array, fresh getters, replaced `audio.consume`.
