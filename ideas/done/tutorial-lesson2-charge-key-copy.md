---
status: done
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

## Progress

2026-12-17: verified on main. `abilityPrompt(b)` is live and `tutorialSteps(getBindings())` is used by the tutorial; no "Melee (H)" prompt text remains (only a code comment in tutorial-steps.ts about reach); the test covers default (Charge (8)) and rebound (Charge (J)). No code change needed.

2026-12-24 correction: the lesson 2 hero is ranged, so Charge did nothing there; lesson 2 now teaches Ember Flutter, not Charge.
