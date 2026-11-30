---
status: done
added: 2026-11-29
---

# Split four long-function files

Split every function over the 120-line limit in `src/game/hud/tag-view.ts`, `src/game/fx/ability-aura-view.ts`,
`src/game/fx/defence-view.ts` and `src/game/app/online-quick.ts` into helpers, with no behaviour change, and removed their
entries from `tools/ci/size-grandfather.json` (one commit each).

- tag-view: draw helpers moved to `tag-view-draw.ts`; team HUD, call tracking and tag-in gathering are module functions.
- ability-aura-view: cast fx painters moved to `cast-fx-paint.ts` (dispatch table); detection, lashes and pops are module functions
  over an `AuraState`. `ability-telegraph-coverage.test.ts` now reads both files for the cue wiring check.
- defence-view: pools, locator, dash afterimages and guard painters moved to `defence-draw.ts`.
- online-quick: the closure became a `QuickScreen` class (same fields and arrow handlers); the file stays under 500 lines.

Remaining grandfathered long-function files: `src/game/fx/weather-view.ts`, `src/ui/tester/panel.ts`.
