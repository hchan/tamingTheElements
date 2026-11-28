---
status: done
added: 2026-11-28
---

# Weather D5 wiring: draw the SKY badge and speak the ambient line

Pure model shipped in `src/game/hud/ambient-badge.ts` (`ambientBadge`, `ambientAnnouncer`, tests) plus the Help "Sky" lesson. Still to do, in files other agents held: a Phaser view that draws `ambientBadge(ambientAt(stage, seed, tick), castActive, reduceMotion)` in the Hud (beside the cast badge in `src/game/fx/weather-view.ts`, avoiding the chip rects in `arcade-hud.ts`), feeds `ambientAnnouncer()` into the live region, and a real-game screenshot of the badge. `ambientAt` itself is not mounted by any scene yet (D1 view wiring), so this depends on that.

Sim-blocked: no

Size: S.

Shipped: 2026-11-28. `ambientHud()` (ambient-badge.ts) joins badge and announcer; weather-view.ts draws the SKY plate in the cast badge slot (the two never show together, it slides clear of status chips and publishes its box) and speaks changes through `say`. Probe fields `skyBadge`/`skyAlpha`; spec tests/e2e/weather-d5-badge.spec.ts (long gate, visual). AmbientViewState gained `prev`.
