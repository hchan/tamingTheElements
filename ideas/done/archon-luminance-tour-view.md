---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Luminance on the World Tour (view only)

Split from archon-bits. Give each tour stop a time-of-day tint and a one-line hint naming the element the hour favours, using the
existing stage backdrop and sky tint hooks (weather view, WP 30). No sim numbers change. Acceptance: tour stops show distinct
tints, reduced motion respected, real-game screenshots of two stops. Decide from the screenshots whether the sim slot is worth it.

## Findings (2026-11-28)

Shipped the view: `src/game/app/tour-hour.ts` (eight hours three apart, the Void is an Eclipse), an Hour fact on the stage card, a static
`--hourTint` inset glow on `#tourStage` (no motion, so reduced motion needs nothing), `tests/e2e/tour-hour.spec.ts` (long gate: visual).
Screenshots of stage 1 (Dawn) and stage 7 (Midnight): `.scratch/tour-hour/stage-1.png`, `stage-7.png` in the build worktree.
The glow is subtle: the opaque stage panel hides most of it; mainly the title bar and card edge shift hue. The hint line carries it.
Sim slot: not justified by this view alone; only if the owner wants the hour to change numbers (see archon-luminance-sim-slot).
Not done: the tint is on the card, not the in-arena backdrop (the arena sky hook is weather-only, driven by Arcade sim state).

Shipped: view work item complete (see Findings). The arena-backdrop tint and any sim slot are separate follow-ups, not part of this idea. Closed 2026-11-28.
