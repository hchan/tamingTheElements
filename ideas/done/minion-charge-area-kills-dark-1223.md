---
status: done
priority: low
added: 2026-12-23
---

# Charge shove and area attacks hit minions (dark)

## Problem

Minions (`TrapKind.minion` 6) were only hurt by direct shots and swings; an armoured Charge arrival and area attacks (super pulses, Fire Bomb / Ember Moth blasts) passed through them.

## Proposed fix

`minionAreaHit` (`src/core/sim/systems/arcade/trap-minion-area.ts`): every armed foe-team minion overlapping a rectangle loses `damage` hp (integer, at least 1) and ends `broken` at 0. Wired into `chargeSystem` (charger's box on a foe minion hurts it for CHARGE_DAMAGE and ends the charge `arrived`, no meter), `runSuper` pulses (beam, vortex, quake; `spec.damage`) and the Fire Bomb / Moth blast in `fireTrap`. Dark: with `MINIONS_ENABLED` false no minion is ever planted, so every call is a no-op; no SIM_VERSION bump. Not covered: the Tidal Wave (sweeps many ticks; needs a per-minion once mark) and the Ember Flutter burst.

## Test

`src/core/sim/systems/arcade/trap-minion-area.test.ts`.

## Outcome

Built dark; tests above pass.
