---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Attacker-displacement assertion in the hit-feel capture

Goal: add an assertion to the hit-feel capture that the attacker is displaced (pushed or lunged) as expected on a landed hit, so the shot proves motion and not only the victim's reaction. Open item (a) in [qa-hit-feel-r34-r40](../in-progress/qa-hit-feel-r34-r40.md).

Already satisfied: commit 689098614 (idea-b85) added the attacker lunge assertion (drawnXs over LUNGE_TICKS, >= 4 px toward the foe, never backwards) to tests/e2e/hit-feel-capture.spec.ts, alongside the defender recoil and attacker-stability checks. No spec change needed; spec re-run green on current main.
