---
status: idea
added: 2026-12-02
sim: no | size: S | blocked-by: merge of aea6326
---

# Two shadow alpha caps disagree: 0.7 pose cap vs 0.9 boost

## Problem

`shadowPose` caps player shadow alpha at 0.7 (`SHADOW_ALPHA_CAP`), while the new water/air boost clamps at 0.9 (`GROUND_SHADOW_MAX_ALPHA` in `src/game/views/character-view-parts.ts`, branch aea6326). While a character is posing, the boost above 0.7 is hidden.

## Proposed fix

Decide one cap: either raise `SHADOW_ALPHA_CAP` to `GROUND_SHADOW_MAX_ALPHA` or lower the boost clamp to 0.7. Keep one exported constant used by both.

## Test

A unit test that a boosted shadow alpha passed through `shadowPose` is not reduced below the shared cap (fails while the two constants differ).
