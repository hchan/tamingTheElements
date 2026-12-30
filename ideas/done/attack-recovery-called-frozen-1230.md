---
status: done
priority: medium
added: 2026-12-30
sim: no
class: bug
size: S
---

# attack-recovery-called-frozen-1230

Goal: Tag or Charge pressed during the recovery after your own attack said "Can't swap: frozen" / "Can't charge: frozen".
In Arcade fights `EntityFlag.frozen` is only that recovery; nobody is frozen. Charge also said "stunned", "rooted" or
"Charge ready in 0.1s" for a press the sim holds (8 ticks, plus the online input delay) and then runs.

Test: `src/game/scenes/charge-tag-refusal-truth.dom.test.ts` (real sim, fails without the fix).

## Outcome

- A Tag refused only by the attack's recovery now says "Can't tag right now", and only if no tag-in follows. A Charge
  press says nothing for the recovery, and nothing when the charge still starts. Test:
  `src/game/scenes/charge-tag-refusal-truth.dom.test.ts`.
