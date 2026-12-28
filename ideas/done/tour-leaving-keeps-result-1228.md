---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A World Tour defeat and the last Bonus Stage are kept when the player leaves early

## Goal

Two gaps when a player leaves (Back, Quit to menu, reload or tab close) at an awkward moment:

1. Between the knockout that loses a fight and the result card, the defeat is forgotten, so it can be dodged.
2. The Bonus Stage after the ninth win is lost for good if the player leaves before it ends.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-model.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/tour-leave-decided.dom.test.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`
- `tests/e2e/tour-win.spec.ts`
- `tools/ci/e2e-durations.json`
- `src/ui/pad-nav.ts`
- `src/ui/screens/pick-input.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/platform/input/pad-bindings.ts`
- `src/game/app/tour-bonus.ts`
- `src/ui/pad-nav-deadzone.dom.test.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/app/tour-bonus-settle.dom.test.ts`
- `ideas/done/gamepad-menus-steady-1228.md`

## Progress

- 2026-12-28: filed. Both confirmed by reading the code.
- 2026-12-28: both reproduced with tests (six failed) and fixed.

## Outcome

Test: `src/game/app/tour-leave-decided.dom.test.ts` (real browser store; six cases failed before the fix).

Both gaps were real. Earlier ideas had left them as they were
([tour-leave-anytime-1228](../done/tour-leave-anytime-1228.md), [tour-bonus-story-1228](../done/tour-bonus-story-1228.md)); this
replaces those two choices.

- Defeat: only a win was stored at the knockout. A defeat or draw is now stored there too, as Ladder already does. The result
  screen writes the same value again, so one continue is spent once. A fight left before the knockout still costs nothing.
- Last Bonus Stage: a won run never owed it. It now does until the stage ends, and the ending, which a return still opens, offers
  "Play Bonus Stage" ahead of Play again. Play again forgets the run and the stage with it. If another tab has moved the run on,
  the button shows that run instead.

Saves stay version 2. The version before this one ignores the owed note on a won run (read in its `parseRun`), and a run won
before this change is not offered the stage. One case in `src/game/app/tour-bonus-leave.dom.test.ts` used a won run with the
note as a misfit; it now uses a finished, lost run.

Browser run on the PC (each test twice, passed): `tests/e2e/tour-win.spec.ts` opens the ending with the Bonus Stage still owed; its picture shows "Play Bonus Stage" first and focused. Unproven: a real reload or tab close in the middle of a fight.
