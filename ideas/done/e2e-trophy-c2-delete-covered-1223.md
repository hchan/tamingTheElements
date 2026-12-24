---
status: done
priority: low
added: 2026-12-23
---

# Delete e2e specs now covered by unit tests, batch 2

## Problem

The e2e-trophy-move-*-1223 ideas moved the assertions of 19 specs into unit tests (mappings in each idea's Outcome). Specs whose only remaining content is page-level smoke (console errors, optional screenshots) are redundant with the journey specs and cost recorded nightly seconds.

## Proposed fix

Delete the specs with nothing but smoke left; keep the ones whose Outcome names a substantive page-level item (pixels, layout, live camera, sim integration) that no surviving spec covers. Apply the batch 1 mechanics (ledger, expect baseline, tiers, durations, touched-specs, raw-waits fixture, raf-guard allowlist).

## Test

`tests/repo` guards; no e2e run (deletions only).

## Outcome

Deleted 9 specs, 1616 recorded seconds removed (combo-anchor 396, move-backward 199, victory-still 239, stage-hazards 274, super-band 139, weather-d5-badge 129, weather-particles 94, hazard-foe-overlap 119, stage-ambient 27). Ledger entries point at the unit-test homes; expect baseline 216 files (9 fewer, 98 expects fewer).

Kept (page-level item with no unit equivalent and no surviving journey spec): idle-aura (pixel diff of the aura), pseudo3d-hero-effects (drawn lunge x, Cyclonius freeze integration), min-text-shots (layout fit, hint overlap, badge fit), hit-mark-element (hit lowers hp, saturated mark pixels), hero-portrait-shot (live fight draws sheets, World Tour team uses sheets), status-ring and status-ring-water-slow (ring pixel diffs and tick pixel counts), terrain-chips-water (chip vs drawn head overlap, park spots), hero-scale (live camera zoom above 0.9), trap-art (World Tour fight lays traps: only this spec drives the tour screen).

Not done (not merged to main at start): ambient-weather, ambient-overlays(-stages), combo-super-cutin, ko-fx-shot, manual-fx-age, fx-map-sprites, damage-numbers-setting, cc-fx, ability-fx, cc-fx-shot, callout-pop-lanes, cast-tint.

tests/repo/victory-still-rotation.test.ts read the deleted spec; it now uses a literal id list (rotation helper still serves arcade-trap). The e2e-no-screenshot-in-poll allowlist row for move-backward was removed. Batch 1 nit fixed: comments in terrain-tiles.ts and ability-fx.spec.ts no longer name deleted specs.
