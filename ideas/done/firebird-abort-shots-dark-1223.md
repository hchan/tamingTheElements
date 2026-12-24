---
status: done
priority: low
added: 2026-12-23
---

# Firebird abort for projectiles (dark)

## Problem

The Firebird abort (archon-special-piece-behaviours) only covered melee wind-ups; an in-flight shot could not be cancelled.

## Proposed fix

`abortShots` in `src/core/sim/systems/arcade/cast-abort.ts`, called next to `abortSwings` in `melee.ts`: behind `CAST_ABORT_ENABLED` (false), a Guard press within `CAST_ABORT_SHOT_WINDOW_TICKS` (6, estimate) of spawn removes the caster's own live shot and releases its active count. Super bullets (no count) are left alone. No SIM_VERSION bump; goldens unchanged.

## Test

`src/core/sim/systems/arcade/cast-abort.test.ts` ("cast abort for shots (dark)").

## Outcome

Built dark; tested in `src/core/sim/systems/arcade/cast-abort.test.ts`.
