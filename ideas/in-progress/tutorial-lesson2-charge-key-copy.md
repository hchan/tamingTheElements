---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Tutorial Lesson 2 names a Melee key that does not exist

Lesson 2 said "use Melee (H)", but there is no Melee action: H is the Charge binding (`charge: ['KeyH','Digit8']`). The prompt is now
built from the live bindings (`abilityPrompt(b)` in `src/game/app/tutorial-steps.ts`, `tutorialSteps(getBindings())` in `tutorial.ts`),
naming "Charge" and the key as the action bar shows it (`actionKeyOrUnbound`: the box number 8 on the default layout, the rebound key
otherwise). Charge is usable in the tutorial: it launches through `arcadeLaunch`. `reachRing: { kind: 'melee' }` is unchanged.

Tests: `tutorial-steps.test.ts` "Lesson 2 prompt keys" (default text; Charge rebound to J).
