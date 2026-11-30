---
status: done
added: 2026-11-29
---

# Unit-test terrain-view-draw

sim: no | size: small | blocked-by: none

New src/game/fx/terrain-view-draw.test.ts for src/game/fx/terrain-view-draw.ts (80 lines, no test). Read the module first, test its exported functions (fake scene helper src/game/fx/terrain-view-testkit.ts; stub what it lacks locally; vi.mock phaser or use .dom.test.ts only if a runtime Phaser import forces it). Mutation-check two assertions. New test file only, no source change.
