---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Big and ultra-wide desktop screens show the whole game with readable text and weather to the edge

## Goal

Look at every main screen at 2560x1440, 3440x1440, 3840x2160 and 5120x1440 and fix what a player would see as broken: empty strips, overlays that stop short, text too small to read, boxes over each other.

## Files

- `src/game/fx/weather-fx.ts`
- `src/game/fx/weather-paint.ts`
- `src/game/fx/weather-paint.test.ts`
- `public/assets/css/tour-stage-fit.css`
- `src/ui/styles/join-in.css`
- `src/ui/styles/main/15-picker-720p.css`
- `src/ui/styles/tour-pick.css`
- `tests/repo/big-screen-text-css.test.ts`

## Outcome

Rain, leaves and motes now reach the right edge of a wide arena view. On 2560x1440 and larger windows the join-in prompt, the Versus setup, the World Tour pick and the stage card have larger text and hero faces. 1280x720 and 1920x1080 look as before. Tests: `tests/repo/big-screen-text-css.test.ts` and `src/game/fx/weather-paint.test.ts`.
