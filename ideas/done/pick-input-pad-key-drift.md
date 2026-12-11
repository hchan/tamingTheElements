---
status: done
sim: no
size: S
added: 2026-12-08
---

# pick-input pad and key copies drift test

`src/ui/screens/pick-input.ts` keeps copies of the standard-mapping pad buttons and the Player 2 IJKL/U/O keys (ui-layering forbids importing src/game/input). Export them and pin them to `PadButton` and `P2_BINDINGS` with `tests/repo/pick-input-drift.test.ts`.

Done: the test reads pick-input.ts as text (it uses DOM globals; the node tsconfig has no DOM lib, and a `/// <reference lib="dom" />` leaks DOM types into src/testing and breaks typecheck), so nothing was exported and pick-input.ts is unchanged.
