---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Stale comment audit, src/game and src/ui (pass 2)

Comment-only fixes; each claim cross-checked with `git grep`.

| file:line | old claim | evidence |
|---|---|---|
| src/game/fx/ko-fallback.ts:5 | all 14 approved heroes have KO stills | `KO_STILL_HEROES` in fx/ko-still.ts has 16 slugs; 16 `_ko.png` files |
| src/game/app/hero-drill-steps.ts:7 | wiring into the tutorial route is a later slice | `src/game/app/tutorial.ts` imports it |
| src/game/app/vs-montage.ts:1-2 | no wiring; a later slice plays them | `vs-montage-play.ts` imports it; `arcade-versus.ts` imports `vs-montage-wire` |
| src/game/app/vs-montage-play.ts:1 | not imported by any screen yet | `vs-montage-wire.ts` imports it, `arcade-versus.ts` imports that |
| src/game/app/vs-montage-play.ts:2 | CSS (a later slice) | wording only, play step is wired |
| src/game/app/vs-montage-play.ts:10 | screen that wires this later | `vs-montage-wire.ts` exists |
| src/game/fx/gnarlroot-paint.ts:127 | for the later hook-up | `trap-paint.ts:297` calls `paintGnarlrootTrap` |
| src/game/hud/ambient-badge.ts:9 | Phaser view and wiring come later | `fx/weather-paint.ts:5` imports it |
| src/game/fx/ambient-overlays-view.ts:11 | the D1 crossfade view will call `set` | `fx/ambient-weather-view.ts:137` calls `setAmbientOverlay` |
| src/game/assets/sheet-spec.ts:2 | (later) the view | `assets/sheet-frames.ts` and `views/pose-layer-consts.ts` import it |

Checked and left: src/ui/screens/arcade-versus-radio-name.dom.test.ts (historical "moved from" path), app/mode-scaling.ts (still test-only, claim true).
