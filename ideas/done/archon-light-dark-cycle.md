---
status: done
added: 2026-11-12
priority: medium
---

# Fights now have a day and night cycle that favours one element at a time, shown by the hour chip and sky tint

## Files

- `src/core/sim/systems/arcade/light-cycle.ts`
- `src/core/sim/systems/arcade/light-cycle.test.ts`
- `src/core/sim/systems/arcade/hit.ts`
- `tests/repo/help-arena-hazards.test.ts`
- `docs/design/dark-flags.md`
- `docs/FUN-DESIGN.md`
- `docs/qa/light-cycle-night-chip-1227.png`

## Outcome

The idea is met by the hour-of-day rule of [archon-luminance-sim-slot](../done/archon-luminance-sim-slot.md), live at SIM_VERSION 186; its numbers and balance measurement are there. The older +10% day and night swing (`LIGHT_CYCLE_ENABLED`, measured NO-GO on 2026-12-10) is removed. The sky tint from the first slice stays. Picture: docs/qa/light-cycle-night-chip-1227.png.

Unproven: nothing beyond what the other idea lists.

## History

Source of the idea: Archon II. Original Archon: pieces are stronger on their own side of a light/dark cycle. A day/night timer over a World Tour run or a match that buffs Fire and Light by day, Water and Void by night; view tint plus small stat change.

## Progress

Audit 2026-11-29 (read-only, non-sim slice; sim hold on). No light/dark or day/night concept exists anywhere: `git grep -niE "day.?night|daylight|dusk|dawn|light.?dark|timeOfDay" -- src docs/FUN-DESIGN.md` finds nothing relevant. The nearest systems are the cast weather (sim) and the ambient sky weather (view), which this cycle should reuse, not duplicate.

| Piece | Exists? | Evidence | Kind of gap |
| --- | --- | --- | --- |
| Element-favouring buff over time | Yes, as player-cast weather (Sun favours fire, Rain water, Eclipse void; x1.2 / /1.2, 500 ticks) | `src/core/data/arcade.ts:305-309` (`WEATHER_ELEMENTS`, `WEATHER_PM`, `WEATHER_TICKS`); `src/core/sim/systems/arcade/hit.ts:117` (`weatherDamage`); `docs/FUN-DESIGN.md` 2.14 | Reusable model; the cycle is a second, automatic source |
| Automatic time-based schedule (seed, tick) | Yes, view only, per stage weather states | `src/game/fx/ambient-weather.ts:60` (`ambientAt`), header says phase 2 moves it to src/core | A day/night schedule can follow the same pure-function pattern |
| Sky tint plumbing | Yes | `src/game/fx/ambient-weather-view.ts:160` (`SKY_TINTS`, tint alpha per state), `mountAmbientWeatherView` | A cycle tint can reuse it; presentation only |
| HUD badge and announcer line for sky state | Model exists | `src/game/hud/ambient-badge.ts` (`AMBIENT_WORDS`, `AMBIENT_LINES`) | Needs a DAY / NIGHT word; presentation only |
| Light/dark phase value | Missing | none | Pure view schedule: presentation only, doable now |
| Stat change by phase (fire/light by day, water/void by night) | Missing | no phase field in `SimState.arcade` (`docs/FUN-DESIGN.md` 2.14 state list) | Sim (hold: new state or hit modifier, SIM_VERSION bump, golden and baseline re-record) |
| World Tour run-length cycle | Missing | none | Sim-adjacent, later; needs the match-length cycle first |

Decision for slices: a match is about 60-120 s, so use a match-length cycle (one full day/night per about 60 s, starting at day) rather than a World Tour clock. Never use the words Arcade or Classic in player-facing text.

- DONE slice A (2026-11-29): `src/game/fx/light-cycle.ts` (`lightPhaseAt`), second sky tint in `ambient-weather-view.ts`, DAY / NIGHT badge and announcer line (`ambient-badge.ts`, drawn in the sky badge slot by `weather-paint.ts` when no weather word is showing), tests `light-cycle.test.ts`, `tests/e2e/light-cycle.spec.ts`.
- DONE slice B (2026-12-08, shipped dark): pure `lightPhaseAt(gameTick)` and a +10% (estimate) fire/air-by-day, water/void-by-night modifier in `src/core/sim/systems/arcade/light-cycle.ts` (`LIGHT_CYCLE_ENABLED = false` at line 7), applied in `hit.ts` after `weatherDamage`; see [light-cycle-damage-dark](../done/light-cycle-damage-dark.md). The sim hold was removed 2026-12-17.
- DONE slice C (replaced by the hour-of-day rule, 2026-12-27; old text follows): switch the cycle on (`LIGHT_CYCLE_ENABLED = true`) with a SIM_VERSION bump, golden and baseline re-record and `balance:compare`. MEASURED 2026-12-10 (dark-flags-light-terrain-measure): flag ON gives NO-GO (1v1 pax 39.4% and treenoc 37.5% under 40%; 2v2 seven heroes beyond 5.0pp, worst treenoc and vortigal -8.2pp); a retune must pass a fresh measurement first.

### Brief for slice A (ready, sim no)

- Goal: a deterministic day/night phase shown as a soft sky tint plus a "DAY" / "NIGHT" badge with an announcer line when it flips; no gameplay effect.
- Files: new `src/game/fx/light-cycle.ts` (pure: `lightPhaseAt(seed, tick) -> { phase: 'day' | 'night', blend }`, integer maths, 50 Hz ticks, 1500 ticks per half cycle, 150 tick crossfade, start at day, no Math.random/Date); new `src/game/fx/light-cycle.test.ts`; wiring in `src/game/fx/ambient-weather-view.ts` (add a second, lighter tint layer, reduced motion shows a still tint); badge word in `src/game/hud/ambient-badge.ts`. Check `docs/REPO-MAP.md` (append-only entry if the repo-map test requires it).
- Tests: phase at tick 0 is day; flips at the half-cycle tick; blend is 0..1000 monotone through the crossfade; same inputs give the same output (determinism); reduced motion gives no animation; badge and announcer line for both phases.
- Acceptance: `gate:fast` green; `pnpm e2e:smoke` unaffected; one real-game screenshot of day and night tint (visual work rule). Do not touch `src/core`, goldens or baselines.


## Shipped (2026-12-10)

Slice A done (view cycle); slice B shipped dark as [light-cycle-damage-dark](../done/light-cycle-damage-dark.md). The flag flip with a SIM_VERSION bump remains.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Checked against main (185b3c666): slices A and B are on main (see above), `LIGHT_CYCLE_ENABLED = false` (`src/core/sim/systems/arcade/light-cycle.ts:7`); no retune or re-measure has landed since the 2026-12-10 NO-GO (git log since 2026-12-20 has no light-cycle commit). Note the separate Archon luminance work (`archon-luminance-sim-slot.md`) is a different system. Real next slice C: retune the +10% pm (e.g. smaller, or exclude pax/treenoc/vortigal) and re-measure 1v1 and 2v2 before any flag flip; sim yes.

## Progress 2026-12-27 (luminance-seeded-exact-1227)

Slice C's +10% retune is replaced by luminance ([archon-luminance-sim-slot](../done/archon-luminance-sim-slot.md)): do not retune or re-measure this cycle; this supersedes the "next slice C" lines above. `LIGHT_CYCLE_ENABLED` stays false and is to be retired after luminance goes live (the two would stack).
