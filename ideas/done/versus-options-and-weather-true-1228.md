---
status: done
added: 2026-12-28
priority: high
sim: no
class: bug
---
# The SKY badge names rain and wind while they act, and the Sun and Rain cards say when they act

## Goal

Check that every option on the Versus form (Handicap, Arena, AI level), and every weather or stage effect in a fight, does
what the game's words say. Drive real fights in node, for all 24 heroes where cheap. Fix wrong texts, HUD and menus with a
test seen failing first. Rules faults (`src/core`) are reported with file, line, fix and reproduction, not changed here.

## Outcome

Two faults fixed, each with a test seen failing on the old code:

- Sky rain and wind acted for 1.5 s before the SKY badge named them, and the badge stayed 1.5 s after they stopped. The
  badge now changes at once for those two (`src/game/hud/ambient-badge-effect.test.ts`, `src/game/hud/ambient-badge.test.ts`).
- The Guide cards read as if the Sun and Rain kept acting while up. Ropes and burning can start again under them; the
  cards now say "as it is called" (`src/ui/screens/guide-weather-when.test.ts`).

One rules fault found and not changed (needs a sim change): sky rain and wind keep acting while a called weather is up and
the SKY badge is hidden, against the note in `src/core/data/ambient-effects.ts`. The two sites are
`src/core/sim/systems/arcade/over-time.ts` line 123 and `src/core/sim/systems/arcade/ambient-weather-step.ts` line 29.
Fix: apply the sky effect only when `s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather]` is 0. Reproduction: with a called
Sandstorm in that slot and the sky kind set to wind, one `stepAmbientWeather` on a drift tick still moves a shot 1 px.

Checked with throwaway runs and found true: the chosen arena is the one fought, Random reaches all four, and the picker's
life equals the fight's for every released hero, team size and handicap. AI levels carry no text beyond their names. Not
checked in a browser: the badge timing and the card text.

## Files

- `ideas/done/versus-options-and-weather-true-1228.md`
- `src/game/hud/ambient-badge-effect.test.ts`
- `src/game/hud/ambient-badge.test.ts`
- `src/game/hud/ambient-badge.ts`
- `src/ui/screens/guide-data.test.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/guide-weather-when.test.ts`
