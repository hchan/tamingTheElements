---
status: done
added: 2026-11-12
sim: no (World Tour overworld layer) | size: big | blocked-by: archon-board-layer design
priority: medium
---

# Power points on the board

Source of the idea: Archon II. Archon II: power points cycle inward and give magic when held; holding all six wins. A World Tour overworld layer where the player holds element nodes between fights and each gives a perk or magic.

## Progress

- 2026-12-10: pure core built as `src/core/board/power-points.ts` (slice H, WP archon-power-points-model; twin ideas/done/archon-power-points-model.md). Board wiring, UI and the perk application stay open here.
- 2026-12-10: pure `applyTurnStartPerks` added (ideas/done/power-points-turn-perks.md). Still open: calling it from the board turn flow, feeding the reach bonus into moves, UI.
Decisions (2026-12-10, the builder's own choices, owner may overrule): 3 point-reflected pairs on rings 1-3; fire and air power points give +1 reach, water and earth give a 10% heal.
- 2026-12-10: perks wired into the board turn change behind an off-by-default hook (`enablePowerPoints`; ideas/done/archon-power-points-turn-wire.md). Still open: enabling it in the real board run, UI.
- 2026-12-10: `tools/sim/board-paper.ts --power-points` enables the perks in the paper run and prints mean points held per side (ideas/done/board-paper-power-points-flag.md). Still open: UI.
- 2026-12-10: announcer line for power-point perks (ideas/done/board-lines-power-point-perk.md). Still open: emitting it from the board UI.
- 2026-12-10: board frame forwards power points to the controller, so the line fires from the frame (ideas/done/board-frame-power-points.md). Still open: UI.
- 2026-12-12: held-points readout built (`heldCounts`/`heldText` in board-draw.ts, `FrameResult.held`, small corner text in the Board scene; slice board-power-points-held-readout). Dark until the scene passes `points`. Remaining: the Board scene does not yet pass `powerPointsFor(seed)` points or call `enablePowerPoints` in the real run (behind `?ff=boardDemo`), drawing a nexus/win banner for holding all six, and a screenshot once enabled.
- 2026-12-12: Board scene now calls `enableDemoPowerPoints(run)` (src/game/app/board-demo-points.ts: `powerPointsFor(run.seed)` + `enablePowerPoints`) on create and passes the points into `frameStep`, so points and the held readout show in `?ff=boardDemo` (scene dom test; core index re-exports the two functions, no sim change). Remaining: nexus/win banner for holding all six, and a screenshot (PC busy at build time, skipped).
- 2026-12-12: win banner built (src/game/app/board-power-banner.ts: pure `powerBannerSide`/`powerBannerFrame`, 3 s, fades, static under reduced motion; Board scene draws it as one Text; no src/core edit). Only the enabled-state screenshot remains (PC busy at build time, skipped).
- 2026-12-12: Enabled-state screenshot taken (tests/e2e/board-power-points-shot.spec.ts, PC green, `__TTE__.board.heldText()`). First shot showed only band colours: the scene filled pieces and points as full-cell rects (points in their own band colour, invisible; no piece labels). Fixed in the view (`itemStyle` in board-draw.ts: inset, outlined points and round pieces; readout 20 px). Shot now shows 16 pieces and six outlined points. The all-six banner is not reachable in the demo without play; covered by the pure banner tests.
