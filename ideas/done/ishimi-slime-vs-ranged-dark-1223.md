---
status: done
priority: low
added: 2026-12-23
---

# Ishimi's AI plants 0 slime traps against a zoning foe because the slime rule needs the foe within 112 px

## Problem

Ishimi's AI plants 0 slime traps against a zoning foe because the slime rule needs the foe within 112 px

## Proposed fix

Dark knob `ARCADE_AI_SLIME_RANGED_ON = false` (arcade-ai-knobs.ts): when on, `slimePlantWanted` also accepts a foe up to `ARCADE_AI_SLIME_RANGED_PX` (300) away. Off is byte-identical.

## Test

`src/core/agents/scripted-ai/arcade-slime.test.ts` ("ranged knob (dark)"): knob injected as a parameter; at 250 px it plants only when on. Flip needs a balance measure, SIM bump and goldens.

## Outcome

Built dark; test `src/core/agents/scripted-ai/arcade-slime.test.ts`. Row added to docs/design/dark-flags.md.
