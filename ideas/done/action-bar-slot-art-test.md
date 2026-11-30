---
status: done
added: 2026-11-30
sim: no
size: S
---

# Direct test for action-bar-slot-art.ts

`src/game/hud/action-bar-slot-art.ts` has no test of its own. `action-bar-view.test.ts` reaches it only through `ActionBarView`; `drawHeaders` (group titles and rules), `IDENTITY`, the `wx`/`wy` screen-box mapping, the `dressed()` predicate and the dressed text fit/colour are never asserted.

Add `src/game/hud/action-bar-slot-art.test.ts` with a minimal subclass and recording fakes, asserting exact outputs and checked by mutation (no behaviour change).
