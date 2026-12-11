---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Unit test for the high-contrast part cap in idleParts

Nothing unit-tests the `highContrast` cap in `idleParts` (idle-aura.ts about line 183); HIGH_CONTRAST_PARTS only appears in a re-export test. Add a test in `src/game/fx/idle-aura.test.ts`: with `highContrast: true` every element and tier writes at most HIGH_CONTRAST_PARTS parts, and the full tier writes more without it.
