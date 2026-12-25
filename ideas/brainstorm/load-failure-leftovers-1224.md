---
status: idea
added: 2026-12-24
priority: low
---
# Load failures still without a clear way on

Left over from [load-failure-truth-check-1224](../in-progress/load-failure-truth-check-1224.md). All from reading the code.

- A picture that fails during arena start shows as Phaser's missing-texture box and nothing is said (`scenes/Preload.ts` has no
  `loaderror` handler).
- If the entry script fails to load or throws early, the static "Loading..." in `index.html` stays for good.
- Before `createGame` runs (the "Loading..." heading while the battle code downloads), Versus, World Tour and the intro have no
  Escape or on-screen way back; browser Back works.
- Arena views that carry game information (traps, hazards, round view) fail silently like the decorative ones.
- The "could not load. Reload the page." notices have no reload button. The notice code sits next to the save warnings.
- "Reload the page" is wrong advice while offline; the game has no offline support.
