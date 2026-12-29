---
status: done
added: 2026-12-28
priority: low
sim: no
class: bug
---

# A second tab's controls show at once on the open screen, and a Bonus Stage gets one try

## Goal

Two small faults a review found: the open Key Bindings tables kept showing the old key or button after a second tab's rebind,
and a Bonus Stage finished with no medal left a second tab, still holding that stage, another try at it.

## Acceptance

- The key table, gamepad table, pause row and stick deadzone follow the other tab; keyboard focus and a capture in progress stay.
- The screen's storage listeners are removed when it closes.
- The first finish of a Bonus Stage closes it, with or without a medal; older saves still read.

## Files

- `src/ui/screens/binding-table.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/pad-bindings-section.ts`
- `src/ui/screens/bindings-two-tabs.dom.test.ts`
- `src/game/app/bonus-stage-store.ts`
- `src/game/app/bonus-stage-store.test.ts`
- `src/game/app/bonus-stage-view.ts`
- `src/game/app/tour-bonus.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`

## Outcome

The tables are rewritten in place when the other tab's change arrives (`src/ui/screens/bindings-two-tabs.dom.test.ts`).

One tab never offers a finished stage again, whatever the score, so a second try from another tab was a fault. A finish with no
medal is now remembered beside the paid ones, in the same list and shape, and the later tab says the stage was already finished
(`src/game/app/tour-bonus-leave.dom.test.ts`, `src/game/app/bonus-stage-store.test.ts`).

No browser run.
