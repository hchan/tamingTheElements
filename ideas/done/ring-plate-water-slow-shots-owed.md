---
status: done
added: 2026-11-30
---

# Water-slow ring: light and dark water screenshots plus art-director review owed

sim: no. size: S. Related: ring-plate-water-slow-revise.md (the restyle itself).

## Goal
The ring restyle has merged (src/game/fx/status-ring.ts). The real-game screenshots on light and dark water and the art-director review are still owed; take them when the PC is back (`pnpm pc:probe` healthy).

## Command
`SHOT_DIR=.scratch/ring-plates corepack pnpm e2e -- tests/e2e/status-ring.spec.ts tests/e2e/status-ring-water-slow.spec.ts`

The dark-water shot needs a stage override (pick the dark water arena in the spec or via the stage flag).

## Acceptance
- Both screenshots exist under .scratch/ring-plates and are sent to the art-director; the verdict is recorded in the idea; the `e2e ran on:` line is copied.

Closed 2026-11-30: rim ticks, brass 0xa89c70, shots in .scratch/ring-plates, e2e green on PC.
