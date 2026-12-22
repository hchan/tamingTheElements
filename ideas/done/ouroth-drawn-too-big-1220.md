---
status: done
added: 2026-12-20
priority: high
size: S
class: bug
---

# Ouroth is drawn too big

Owner report 2026-12-20 (live screenshot): "ouroth looks too big". Cause (measured): the sim box is `CHARACTER_BOX` ouroth [200, 90] (2.5 Treenoc widths) and the 2x Arcade hero scale (`arcadeHeroScale(90)`) drew a 400 x 180 px visual box, with the 170 x 160 art box stretched 2.35 x 1.125 (2.1x wider than tall). Opaque coil about 362 px wide against 153 px for Treenoc.

Fix (draw side only, no src/core, no art): `DISPLAY_SCALE.ouroth = 0.55` in `src/game/views/display-scale.ts`, so the visual box is 220 x 99 (coil about 199 x 100 px, matching the 200 x 90 sim box). Stretch (aspect) of the art is an open art item in `ouroth-art-fix-for-art-server.md`.

Test: `src/game/views/ouroth-drawn-size.test.ts` (fails on the old main: drawn 400 against a 220 cap).

## Outcome

Fixed draw-side; test src/game/views/ouroth-drawn-size.test.ts; row in docs/QA-REGRESSIONS.md.
