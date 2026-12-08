# Stun meter (dizzy bar): sim brief

Status: brief only, no sim change yet (sim hold). Idea: `ideas/brainstorm/sf-stun-dizzy-bar.md`. The view-model already exists
in `src/game/app/stun-bar-model.ts` and reads a `StunMeterReading`; this brief says what the sim must expose so that
interface is filled without changing it.

## Goal

A hidden per-fighter meter fills from hits taken and breaks into a short dizzy state (Street Fighter II / Marvel vs Capcom).
Pressure then has a payoff. Arcade ruleset only; Classic hashes must not move (`SimState.arcade` is empty in Classic).

## Interface to satisfy (do not change)

| `StunMeterReading` field | Sim source |
| --- | --- |
| `value` | new `ArcadeE.stunMeter`, integer, 0..`STUN_METER_MAX` |
| `max` | constant `STUN_METER_MAX` (data, per-character override optional later) |
| `dizzyTicks` | `max(0, ArcadeE.dizzyUntil - gameTick)` |
| `dizzyTotalTicks` | constant `DIZZY_TICKS` |

The reader is a pure function in `src/core/sim/` (for example `stunMeterReading(state, id, gameTick)`), exported through
`src/core/index.ts`, and surfaced in `RenderView` so the HUD never reads `SimState` directly.

## State (per entity, `ArcadeE` in `src/core/sim/state.ts`)

- `stunMeter`: current value.
- `stunMeterHitAt`: game tick of the last fill (drives the decay delay).
- `dizzyUntil`: game tick the dizzy state ends (0 = not dizzy).

Add three ints at the end of `ArcadeE` and bump `ARCADE_E` from 27 to 30. Time is `ArcadeW.gameTick`; no `Date`, no
`Math.random`, integers only.

## Rules

1. Fill: every confirmed hit adds `STUN_FILL_BY_STRENGTH[strength]` (light, medium, heavy, super; reuse `HitStrength` and
   `hitStrengthFor` in `src/core/data/arcade.ts`). Guarded chip adds a small fixed share; a parry adds none to the parrier.
2. Decay: after `STUN_DECAY_DELAY_TICKS` without a fill, drain `STUN_DECAY_PER_TICK` per game tick down to 0.
3. Break: when `stunMeter >= STUN_METER_MAX` the fighter goes dizzy: `dizzyUntil = gameTick + DIZZY_TICKS`, meter reset to 0,
   a `dizzy` event is emitted (tick, victim id), and the existing stun path applies (`stunUntil` raised to `dizzyUntil`, so
   `canAct` already blocks casts and movement).
4. Dizzy is a stun for cap purposes but is its own budget: it ignores `JUGGLE_LIMIT` and `COMBO_STUN_CAP_TICKS`, and the
   existing stun immunity (`STUN_IMMUNE_TICKS`, 30 ticks after a stun ends) starts when dizzy ends, so dizzy cannot chain.
5. Hits during dizzy deal damage and knockback but add no meter. A KO, a round reset and a tag swap clear the meter.
6. Super hits and guard break keep their own stun and add fill like any hit.
7. Snag root and dizzy do not overlap: a dizzy victim lands no new Snag root (same rule shape as the `comboStunTotal`
   check in `src/core/data/arcade-traps.ts`).

## Starting numbers (estimates, not measured; tune with `pnpm sim:match --tournament --json`)

- `STUN_METER_MAX` 1000, fills light 60, medium 90, heavy 140, super 250.
- `STUN_DECAY_DELAY_TICKS` 100 (2 s at 50 Hz), decay 5 per tick.
- `DIZZY_TICKS` 60 (1.2 s), short because stuns were nerfed on purpose (SIM_VERSION 117: owner 2026-11-25 "stuns are overpowered").
- Target: a clean 3-hit light string does not break; a full combo plus a heavy does. Dizzy must not push Arcade win rates
  outside the standard bands (1v1 and 2v2, see `docs/BALANCE.md`).

Constants live in one module (`src/core/data/arcade.ts`, next to `HIT_STUN_TICKS`); tests import them.

## Files for the sim builder

- `src/core/data/arcade.ts`: constants above.
- `src/core/sim/state.ts`: three `ArcadeE` fields, `ARCADE_E`.
- the Arcade hit system (where `stunUntil` and `comboStunTotal` are written): fill, decay and break.
- `src/core/index.ts`: export the reader.
- `src/core/version.ts`: bump `SIM_VERSION` with a stated re-record reason (Arcade goldens and Arcade baselines change on
  purpose; Classic hashes unchanged). Shared files: goldens, baselines.
- Then the HUD step (separate WP): draw the bar from `stunBarView` under the health bar, no Classic, no player-facing
  words beyond `Shaken`, `Rattled`, `Dizzy`.

## Tests the sim builder owes

- Unit: fill by strength, decay after the delay, break at max, no fill during dizzy, immunity after dizzy, reset on KO.
- Determinism: golden replays match in Node, Chromium, Firefox and WebKit.
- Reader maps to `StunMeterReading` (`value`, `max`, `dizzyTicks`, `dizzyTotalTicks`) and feeds `stunBarView` states
  hidden, building, warning, dizzy.
- Balance: `pnpm balance:compare` before `pnpm balance:record`.

## Open

- Per-character meter size (heavy heroes sturdier)? Default no.
- Overlap with the AI step-apart work in `ideas/brainstorm/ai-stunned-overlap-open-field.md`, which is blocked on the same
  sim slot: schedule the two together or in order, never in parallel.
