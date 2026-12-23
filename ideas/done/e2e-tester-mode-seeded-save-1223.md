---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# tester-mode first test: seeded level-4 save instead of four stepped wins

Owner goal: full e2e at most 30 min. The first test of tests/e2e/tester-mode.spec.ts played five battles (about 20 s).
Play one real win, seed a 4 XP save through the game master route, play the final win; same end-state assertions.

## Outcome

First test: 20.1 s -> 12.9 s. It now plays one real win (asserts "gained 1 XP", 2 XP saved), seeds a 4 XP save through the game master route (`seedViaGameMaster`, existing helper, no src change), then plays the final real win to level 5 and keeps every later assertion (objectivesMet, chapter 2, Snag unlock, capture, garrison of 2). Changed assertions: per-win "gained 1 XP" now runs for 2 wins instead of 4; added experience == 2 and == 4 checks.
Spec summed 45.3 s (job raw-20261223-090726-short-6a57d7, before the previous trim) and 49.3 s (raw-20261223-091005-short-3fedd8, after it) -> 33.0 s (12.9+5.3+8.5+6.3), job raw-20261223-091759-short-f2636d, 37 s wall, 4 passed.
