---
status: done
added: 2026-12-02
sim: no
size: S
---

# In-match tutorial hint is nearly invisible on fire and earth arenas

## Problem

A builder reported the bottom tutorial hint text has too little contrast on the fire and earth arena floors. Unverified by this filer (reported from a screenshot, not re-checked).

## Proposed fix

Give the hint a dark backing plate (or outline/shadow) so it reads on every arena. Code lives in `src/game/app/tutorial*.ts` and its CSS.

## Test

An e2e screenshot of the tutorial on the fire and earth arenas, viewed before and after (real-game screenshot, PC router).

## Verdict (2026-12-02): claim false for the tutorial card

The tutorial card (`#tutorialCard`, top of the arena, `src/ui/screens/tutorial-overlay.ts`) has a rgba(10,10,14,.88) plate with a gold border and white text. Real-game shots on the fire arena (`#tutorial`) and the earth arena (`#tutorial?hero=pax`) read clearly, and its contrast over a worst-case white backdrop is far above 4.5. Guard kept: `tests/e2e/tutorial-hint-contrast-shot.spec.ts` (PC run green, 2 passed). No fix made.

The "bottom" hint the reporter saw may be the local two-player keys hint (`#arcadeKeysHint`, bottom-left, white 11px text with only a 2px text-shadow, no plate), not the tutorial; not checked here.
