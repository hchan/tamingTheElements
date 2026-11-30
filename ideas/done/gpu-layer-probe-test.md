---
status: done
added: 2026-11-29
---

# Unit-test gpu-layer-probe

sim: no | size: small | blocked-by: none

New src/game/scenes/gpu-layer-probe.test.ts (or .dom.test.ts) for src/game/scenes/gpu-layer-probe.ts (54 lines, no test). Read the module first, test its exported functions (fake scene helper src/game/fx/terrain-view-testkit.ts; stub what it lacks locally; vi.mock phaser or use .dom.test.ts only if a runtime Phaser import forces it). Mutation-check two assertions. New test file only, no source change.
