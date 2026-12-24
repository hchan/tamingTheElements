---
status: done
priority: low
added: 2026-12-23
---

# Move status-ring and super-band e2e checks to unit tests

## Problem

Testing Trophy: tests/e2e/status-ring.spec.ts (150 s), status-ring-water-slow.spec.ts (60 s) and super-band.spec.ts (139 s) assert render-model logic that unit/dom tests can pin, so the specs can be deleted later.

## Progress

Builder e2e-trophy-move-status-ring-super-band-1223: read all three specs, mapped every assertion, added the missing unit tests (below).

## Proposed fix

Add vitest coverage for the assertions with no unit equivalent; change no source and no e2e spec.

## Test

New: src/game/fx/super-band-sweep.test.ts; added cases in src/game/fx/status-ring-view.dom.test.ts and src/game/fx/status-ring-art.test.ts.

## Outcome

Mapping (spec assertion -> test):

status-ring.spec.ts
- 'draws, stacks and clears': left [10,5] and right [7,9] rings, every ring status in {5,6,7,9,10}, rings empty after expiry -> status-ring-view.dom.test.ts "lists the rings of both heroes together, then clears them" (new); layering and ring-status filter -> status-ring-view.dom.test.ts "layers back under the hero..."; slow+tide stack [6,9] -> status-ring-view.dom.test.ts "stacks slow and tide on one hero" (new) and status-ring.test.ts "stacks at most two rings, hostile first, inner smaller".
- tiles left/right/tide (the ring changes the crop vs no status): the five shapes differ from each other -> status-ring.test.ts "covers freeze, slow, speed, tide, daze with five distinct shapes"; far half above and near half below, segment caps -> status-ring.test.ts "puts the far half above..."; the actual pixel diff against a no-status crop is page-level, no unit equivalent (every ring status yields a non-empty frame: status-ring.test.ts "reduced motion is static but not empty").
- tile 'tide-motion' (reduced motion holds still, motion draws something that changes): status-ring.test.ts "is deterministic, phase differs by hero, reduced motion is static but not empty" and "moves between ticks when motion is on"; the pixel-count bounds (600 px, > 0) are page-level, no unit equivalent.
- 'plates-lazy' (no plate fetched before a ring needs it; freeze and daze fetched once each; no console errors): status-ring-art.test.ts "freeze and daze plates are fetched only when their ring first draws, each once" (new) plus "loads lazily once..." and "stays procedural after a load error". Console-error clean is page-level smoke.
- 'water-slow' (slow ring changes the crop on water): status-ring-art.test.ts "slow plate on water" (teal/amber edge, underlay, ripples, 12 ticks) and "plate style"; view wiring of the water stage to the plate tint -> status-ring-view.dom.test.ts "tints the slow plate amber only on the water floor" (new).
- Run-day rotation (runsOnDay): tests/repo/status-ring-rotation.test.ts.

status-ring-water-slow.spec.ts
- stage 2 water after the weather call: core arcade-stage behaviour, covered by the arcade stage tests (page-level terrain() probe, no new unit).
- slow crop differs from none on water, ring listed for status 6: status-ring-art.test.ts "slow plate on water" and status-ring-view.dom.test.ts (water tint, ring state).
- light brass tick pixels > 60 at 1x and > 200 at 2x (also reduced motion): pixel counts are page-level, no unit equivalent; the lit tick geometry (12 equal ticks in reduced motion, scaling above 6 px) is status-ring-slow-more.test.ts "water plate ticks..." and "water tick length scales with the ring above 6 px".
- fire and earth slow plate shots: status-ring-art.test.ts "plate style" (pale frosted teal on stages 1 and 3). Shots only, no assertion otherwise.
- statusFx() probe mounted: status-fx-view.test.ts "is undefined before mount and after shutdown".

super-band.spec.ts
- band top >= 117, bottom <= 603 on every tick of each cast: super-band-sweep.test.ts "the band stays in the landscape window..." (five placements), "every pair on a grid..." and "fighters filling the top push the band down but never below row 603" (all new).
- cost 0 means no fighter box (swept span) meets the band; blocked case spares the caster: super-band-sweep.test.ts (same tests, spans computed by hand) and super-band.test.ts "when no row clears everyone it crosses the lighter foe, not the caster".
- clear slot exists for default, close, caster-right: super-band-sweep.test.ts placements.
- portrait and title off the touch controls: super-band-sweep.test.ts "with touch controls the portrait and the title stay off every control rect" and "a control in the band rows narrows the title..." (new); super-layout.test.ts nameHalfWidth/portraitSide.
- no touch controls on desktop (avoid = []): page-level (the arena's control list), no unit equivalent.
- reduced motion: zoom stays 1, band still clears: super-cinematic.test.ts "reduced motion drops the motion..." (zoom) and super-band-sweep.test.ts (zPeak only widens spans; cost 0 for 'close').
- nameAlpha/subAlpha are 0 or 1; Air title holds while the band fades (bandAlpha 0.4..1) and is hidden below 0.4: super-cinematic.test.ts "the title is fully opaque or gone, never half faded" and "keeps the name at full opacity until the last two ticks". The Air rim (cut-out outline) -> super-view-parts.test.ts nameStrokePx and super-view.test.ts "super name outline".
- sweptSpan geometry vs the live fighter boxes: super-band.test.ts "sweptSpan" and the hand-written cross-check in super-band-sweep.test.ts; the live camera read of fighter boxes (describeFighters) -> super-view-parts.test.ts.
- console errors empty: page-level smoke, no unit equivalent.

Proven to fail when the logic breaks (temporary mutations, reverted): the water-stage wiring in status-ring-view.ts (1 fail), the ring PRIORITY order (3 fail), always requesting a plate in status-ring-art.ts (3 fail), BAND_BOTTOM 603 -> 640, FEET_PAD 24 -> 0 and the 12 px title margin in super-layout.ts (1 fail each in super-band-sweep.test.ts).
