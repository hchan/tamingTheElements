---
status: done
priority: medium
added: 2026-12-30
sim: no
class: bug
size: S
---

# ability-ready-in-called-refused-1230

Goal: Element, Cleanse, Partner Cleanse and Bench Heal pressed on the last wait ticks said "ready in 0.1s" for a press the
sim holds (8 ticks, plus the online input delay) and then runs. Online, Tag said "Swap ready in" for a cooldown that
ends before the press arrives.

Test: `src/game/scenes/ability-ready-refusal-truth.dom.test.ts` (real sim, fails without the fix).

## Outcome

- No wait line when the press still runs; one is still said when a stun outlasts the press. A ready ability pressed
  during the hero's own attack recovery casts with no line (nothing to fix there). Test:
  `src/game/scenes/ability-ready-refusal-truth.dom.test.ts`.
- Charge has the same fault on this base; commit dd04f043c7 fixes it on its own branch.
