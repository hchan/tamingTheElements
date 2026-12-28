---
status: idea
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
- A predicted weather call taken back in Online made the continuing weather's tint fade in again.

## Files

- `src/game/fx/weather-view.ts`

## Outcome

(to be filled)
