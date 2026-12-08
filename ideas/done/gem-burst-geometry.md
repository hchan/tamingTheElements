---
status: done
added: 2026-12-02
---

# Gem pickup and fizzle burst geometry

## Problem

G4 needs per-element pickup and fizzle bursts; no geometry exists yet.

## Proposed fix

`src/game/fx/gem-burst.ts`: pure table plus `hash01` scatter per element, shapes from gem-shapes.ts, one still frame under reduced motion. Not mounted, no manifest entry, no sim change.

## Test

`src/game/fx/gem-burst.test.ts`: counts, shape sets, determinism, reduced-motion still frame.
