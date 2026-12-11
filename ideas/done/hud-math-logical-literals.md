---
status: done
added: 2026-12-08
sim: no
size: S
---

# Use LOGICAL_WIDTH/LOGICAL_HEIGHT in hudFramePlace and other HUD logical-size literals

`src/game/hud/hud-math.ts` `hudOnPage` still used literal 1280 and 720 although it imports LOGICAL_WIDTH/LOGICAL_HEIGHT. Replace those and other bare literals in src/game/hud and src/game/app that are unambiguously the logical canvas size. Behaviour identical; hud tests pass unchanged; depcruise clean.

Skipped on purpose: `src/game/hud/arcade-hud.ts` (shared file, one agent at a time), `bars.ts` HUD_WIDTH (own named constant), `action-bar-layout.ts` LOGICAL_HEIGHT (its own export), `tag-fx.ts` (layout expression with 506/60 offsets), app files `tutorial-avoid.ts` and `join-in-screen.ts` (named-constant/aspect maths, not touched to keep the diff small), comments and tests.
