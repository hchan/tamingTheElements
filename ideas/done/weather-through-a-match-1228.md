---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Weather calls, sky particles and tints stay true through a whole match

Stability hunt: drive real matches through the weather, sky and hour views and check every change-over (replaced call,
round reset, pause, a new fight, an Online correction, reduced motion).

## Findings (read 2026-12-28)

- A weather called during a knockout is ended by the round reset, but its called line ("Rain!") waits behind the round
  banners and shows again after FIGHT! with no weather up.
- The sky view ran the stage's called-weather particles whenever the sky overlay was clear: rain on the water stage while
  fog rolled in, after SKY RAIN had left, and while a called Sun took the sky.
- The overlay changed to and from sky rain and wind at the middle of the crossfade, while the badge and the sim change at
  its start, and it lagged a called weather by 1.5 s.
- Another element's call turns the arena half a second later, and the new stage's sky layers (ash, heat haze) started
  under the called weather before it had ducked the sky.
- A predicted weather call taken back in Online made the continuing weather's tint fade in again.

## Files

- `src/game/fx/weather-view.ts`
- `src/game/fx/weather-fx.ts`
- `src/game/fx/ambient-weather.ts`
- `src/game/fx/ambient-overlays.ts`
- `src/game/fx/ambient-weather-view.ts`
- `src/game/hud/ambient-badge.ts`
- `src/game/fx/weather-through-a-match.test.ts`
- `src/game/fx/weather-view.test.ts`
- `src/game/fx/ambient-overlays.test.ts`
- `src/game/fx/ambient-weather-view.test.ts`
- `src/game/fx/ambient-weather-view-state.test.ts`
- `src/game/fx/ambient-weather-wiring.test.ts`

## Outcome

All five are fixed. The called line comes down when its weather ends; under a call the sky only lets go of its layers; only the overlay draws sky particles, and it runs
the coming state from the start of a fade from clear; sky rain and wind follow the badge and leave and return with a
called weather; a taken-back call leaves the continuing tint full. Tests: `src/game/fx/weather-through-a-match.test.ts`
(real sim matches into the three views), `src/game/fx/weather-view.test.ts` (rollback tint) and
`src/game/fx/ambient-overlays.test.ts`. Not checked in a browser. Left alone: the sky and called badge plates keep their
old contrast if High contrast changes while the same label is up.
