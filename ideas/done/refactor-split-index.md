---
status: done
added: 2026-11-21
epic: [process-and-docs](../epics/process-and-docs.md)
---

# Refactor split backlog: ranked index

Order: render-only files first (cheap, Sonnet, no golden risk), biggest first; src/core files after, each needing an Opus plan. One agent per file; REPO-MAP.md is shared, so serialise the REPO-MAP edits.

## Render-only (src/game, src/ui): Sonnet
1. [src/game/scenes/Hud.ts](../done/refactor-split-Hud.md) (done, now 239 lines)
2. [src/ui/screens/arcade-versus.ts](../done/refactor-split-arcade-versus.md) (done, now 390 lines)
3. [src/game/views/pose-layer.ts](../done/refactor-split-pose-layer.md) (done, now 499 lines)
4. [src/game/scenes/Arena.ts](../done/refactor-split-Arena.md) (open, 824 lines)
5. [src/game/fx/defence-view.ts](../done/refactor-split-defence-view.md) (done, now 484 lines)
6. [src/game/hud/action-bar.ts](../done/refactor-split-action-bar.md) (done, now 496 lines)
7. [src/game/fx/terrain-view.ts](../done/refactor-split-terrain-view.md) (done, now 487 lines, with terrain-view-consts.ts, terrain-chip-icons.ts, terrain-particle-paint.ts and terrain-view-util.ts)
8. [src/game/fx/super-view.ts](../done/refactor-split-super-view.md) (done, now 419 lines, with super-band.ts, super-layout.ts and super-slot.ts)
9. [src/ui/screens/tour.ts](../done/refactor-split-tour.md) (done, now 318 lines, with tour-map.ts and tour-select.ts)

## Deterministic core (src/core): Opus plan first, golden risk
10. [src/core/relay/core.ts](../done/refactor-split-relay-core.md) (done, now 102 lines; base-class chain `core-base.ts` 160, `core-pairing.ts` 273, `core-match.ts` 145, `core-session.ts` 212, `core-types.ts` 94)
11. [src/core/agents/scripted-ai/arcade.ts](../done/refactor-split-scripted-ai-arcade.md) (done, now 375 lines; `arcade-steer.ts` 194, `arcade-movement.ts` 194, `arcade-kit.ts` 65, `arcade-memory.ts` 38)
12. [src/core/net/session.ts](../done/refactor-split-net-session.md) (done, now 497 lines; `session-types.ts`, `tick-buf.ts`, `hash-log.ts`, `event-surface.ts`, `advantage.ts`, `command-log.ts`, `batch-check.ts`)
13. [src/core/agents/scripted-ai/arcade-ai.ts](../done/refactor-split-scripted-ai-arcade-ai.md) (done, now 197 lines; `arcade-ai-knobs.ts` 125, `arcade-ai-trap.ts` 163, `arcade-ai-wall.ts` 100, `arcade-ai-cc.ts` 50)
14. [src/core/data/arcade.ts](../done/refactor-split-data-arcade.md) (done, now 476 lines; `arcade-traps.ts` 107)
15. [tools/sim/run-match.ts](../done/refactor-split-tools-run-match.md) (done, now 160 lines; `run-match-types.ts` 109, `run-match-agents.ts` 230, `run-match-sim.ts` 153, `run-match-tournament.ts` 227)
16. [tools/assets/bake-rig.ts](../done/refactor-split-tools-bake-rig.md) (done, now 218 lines; `bake-rig-types.ts` 128, `bake-rig-math.ts` 46, `bake-rig-schema.ts` 155, `bake-rig-resolve.ts` 168, `bake-rig-render.ts` 59, `bake-rig-sub.ts` 66, `bake-rig-smooth.ts` 368)
17. [tools/ci/e2e-route.ts](../done/refactor-split-tools-e2e-route.md) (done, now 269 lines; `e2e-route-args.ts` 82, `e2e-route-lanes.ts` 53, `e2e-route-remote.ts` 317)
18. [tools/ci/gate.ts](../done/refactor-split-tools-gate.md) (done, now 276 lines; `gate-pure.ts` 154, `gate-git.ts` 89, `gate-steps.ts` 91)
19. [tools/ci/nightly-fix.ts](../done/refactor-split-tools-nightly-fix.md) (done, now 175 lines; `nightly-fix-types.ts`, `nightly-fix-state.ts`, `nightly-fix-loop.ts`)
20. [tools/ci/nightly-fix-logic.ts](../done/refactor-split-tools-nightly-fix-logic.md) (done, now 10 lines; `nightly-fix-logic-types.ts`, `-paths.ts`, `-schedule.ts`, `-judge.ts`, `-claude.ts`, `-land.ts`, `-report.ts`)

Progress (2026-11-28, ideas hygiene): a7a70c146 refreshed the index. Remains: Arena.ts (item 4; audit says only the arena-sim-feed step is left, see solid-audit-remaining) and any src/core files.
