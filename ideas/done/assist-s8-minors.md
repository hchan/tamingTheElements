---
status: done
added: 2026-12-16
priority: medium
sim: yes
size: S
---

# Assist S8 minors (see [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md))

Files: `src/core/sim/systems/arcade/assist.ts`, `assist-cast.test.ts`.

- (a) The phase machine is not gated on `inFight`, so an assistant still entering when a round-ending KO happens still casts during the round-end hold. Gate or cancel on round end.
- (b) Add a test for a 3v3 call where the first bench hero is dead (tag target and assistant are not the first bench slot).
- (c) The browser determinism project (`tests/browser/determinism.browser.test.ts`) was not run on the S8 branch locally; confirm on the PC router.
