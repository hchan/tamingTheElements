---
status: done
priority: medium
added: 2026-12-12
---

# Air divert: tutorial lesson listens for diverted shots

## Problem

The divert gust is drawn (fx/terrain-fx.ts, terrain-view.ts) and sim-event-bridge.ts forwards a `'diverted'` tutorial event, but tutorial.ts drops it (not in `EVENT_KINDS`) and tutorial-steps.ts has no such event, so the air-patch lesson (Lesson 10) can neither complete on it nor mention it. Slice of archon-terrain-rules (that file is claimed elsewhere and not edited here).

## Proposed fix

Add `'diverted'` to `TutorialEvent` and `EVENT_KINDS`; the `patchAir` step also advances on it. A game-side dark flag `AIR_DIVERT_VIEW_ENABLED = false` (tutorial-steps.ts, GNARLROOT_VIEW_ENABLED pattern) makes the pure `patchAirPrompt(true)` add "Shots that cross an air patch bend away." No src/core change; the coordinator flips the constant after the sim flag merge.

## Test

tutorial-steps.test.ts: 'diverted' on patchAir moves to patchEarth (and does nothing on patchWater); with the flag false the prompt has no divert sentence, `patchAirPrompt(true)` has it.
