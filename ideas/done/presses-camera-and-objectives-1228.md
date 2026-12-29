---
status: done
added: 2026-12-28
priority: medium
sim: no
class: qa
---

# Every press counts, moves hit where they look, the camera keeps both heroes in view, and objectives tick when earned

Eight finished branches joined, so that they take one full check instead of eight. Each has its own file in this folder:
`recorded-fights-listed-1228`, `gems-and-orbs-shown-true-1228`, `notices-and-questions-1228`, `moves-hit-where-they-look-1228`,
`defending-works-as-shown-1228`, `camera-keeps-the-fight-in-view-1228`, `objectives-tick-when-earned-1228`, `every-press-counts-1228`.

## Outcome

Each joined idea names its own tests. A code review of the joined branch found no Blocker and no Major. Real-game pictures were
taken on the PC and judged: a Bubble popping, a hit at the wall, the K.O. zoom, the first frame of round 2, and heroes at both
walls with Reduce motion, also in a narrow window.

Minor review findings, accepted and left as they are:

- During an Online stall, the release between two quick presses can be lost, so they read as one hold (as before this work).
- A direction already held on another control (stick plus d-pad) is let go for one tick when pressed again.
- If saving the recording threw at the deciding hit, the results would not open; no way to make it throw is known.
- A player who leaves during the K.O. and whose save then fails is not told.
- An Online rollback of a guessed hit could show a Bubble burst that did not happen (not seen, from reading).
- The leech is drawn on the first active foe; this is wrong only if a team could have two (not seen, from reading).

## Files

- `ideas/done/presses-camera-and-objectives-1228.md`
- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-replay-kept.test.ts`
- `ideas/done/recorded-fights-listed-1228.md`
- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/hud-status-chips.test.ts`
- `src/game/fx/gem-view.ts`
- `src/game/fx/gem-view.test.ts`
- `src/game/hud/bench-heal-ready.ts`
- `src/game/hud/bench-heal-ready.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/hud-portraits-support.test.ts`
- `ideas/done/gems-and-orbs-shown-true-1228.md`
- `ideas/done/notices-and-questions-1228.md`
- `src/game/app/board-save.test.ts`
- `src/game/app/board-save.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/new-game-asks.dom.test.ts`
- `src/game/app/notice-banner.dom.test.ts`
- `src/game/app/notice-banner.ts`
- `src/game/app/tour-cards.dom.test.ts`
- `src/game/app/tour-cards.ts`
- `src/ui/in-page-dialog.dom.test.ts`
- `src/ui/in-page-dialog.ts`
- `src/ui/screens/guide-lazy.dom.test.ts`
- `src/ui/screens/guide-lazy.ts`
- `src/ui/screens/settings-import.dom.test.ts`
- `src/ui/screens/settings-start-over.dom.test.ts`
- `src/ui/screens/settings.dom.test.ts`
- `src/ui/screens/settings.ts`
- `src/game/fx/ability-aura.ts`
- `src/game/fx/ability-aura.test.ts`
- `src/game/fx/ability-motion-view.ts`
- `src/game/fx/ability-motion-view.test.ts`
- `src/game/fx/trap-fx.ts`
- `src/game/fx/trap-fx.test.ts`
- `src/game/fx/trap-view.ts`
- `src/game/fx/trap-view.test.ts`
- `src/game/views/projectile-view.ts`
- `src/game/views/projectile-view.test.ts`
- `src/game/views/fx-draw-tweaks.ts`
- `src/game/views/fx-draw-tweaks.test.ts`
- `src/game/views/fx-draw-seam.test.ts`
- `tests/repo/trap-ring-reach-pins-sim.test.ts`
- `ideas/done/moves-hit-where-they-look-1228.md`
- `src/game/fx/defence-fx.ts`
- `src/game/fx/defence-fx.test.ts`
- `src/game/fx/defence-view.ts`
- `src/game/fx/defence-view.test.ts`
- `src/game/fx/defence-view-rig.ts`
- `ideas/done/defending-works-as-shown-1228.md`
- `src/game/fx/arena-camera.ts`
- `src/game/fx/arena-camera.test.ts`
- `src/game/fx/arena-pan.ts`
- `src/game/fx/arena-pan.test.ts`
- `src/game/fx/arena-pan.framing.test.ts`
- `src/game/fx/camera-shake.ts`
- `docs/FUN-DESIGN.md`
- `docs/ARCHITECTURE.md`
- `ideas/done/camera-keeps-the-fight-in-view-1228.md`
- `src/ui/screens/objectives.ts`
- `src/ui/screens/titles.ts`
- `src/game/app/flow-battle.dom.test.ts`
- `src/ui/screens/titles.test.ts`
- `src/ui/screens/titles-audit-1218aa.test.ts`
- `ideas/done/objectives-tick-when-earned-1228.md`
- `src/game/input/press-queue.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/input/every-press.test.ts`
- `ideas/done/every-press-counts-1228.md`
- `tests/repo/no-dom-imports-in-tests.test.ts`
