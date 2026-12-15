---
slug: character-view-placement-split
status: done
added: 2026-12-15
priority: low
---
# Split placement helpers out of character-view

character-view.ts was 453 lines. placeGlow, placeStorm, placeAura, placeFoeCue, placeShadow and shadowPose moved to character-view-parts.ts as functions over a shared `PlaceParts` record; no behaviour change.
