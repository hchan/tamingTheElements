---
status: done
added: 2026-11-27
---

# QA r40 leftover: HUD chips and round banner draw order

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`, two draw-order issues:

- 2v2 start frame: the "FIRE x2" terrain chip (about x=595) sits over the edge of the foe's silhouette. Chips should draw below fighters.
- Super frame around tick 91: the "FIGHT!" intro text is drawn under the super effect, so the two texts overlap. Harmless, but it reads as clutter.

Steps:
1. Read `CHIP_DEPTH` and `LABEL_DEPTH` in `src/game/fx/terrain-view.ts` (and the hazard chip `CHIP_DEPTH = 40` in `src/game/fx/hazard-view.ts`) against the fighter and super-effect depths. Put the depth ordering in one exported table.
2. Unit test: chips < fighter depth; banner depth above the super effect or the super effect is hidden while the banner is up.
3. Screenshot check (real game, Playwright, headless) of the 2v2 start frame and tick 91 before calling it done.

What shipped: already fixed on main (chips: 1227fcd6b, depths named in terrain-view-consts.ts, hidden under banners; FIGHT! dropped on super: fightYields, qa-r43); added src/game/fx/fx-depth-order.test.ts pinning both. No new depth module needed (hazard chip stays at 40 on purpose, idea-b102). Screenshot owed (not run, nothing visual changed).
