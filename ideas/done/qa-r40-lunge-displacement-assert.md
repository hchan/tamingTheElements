---
status: done
added: 2026-11-27
---

# QA r40 leftover: assert the attacker's lunge over frames

Split from `ideas/done/qa-r40-hit-feel-and-stages.md`. The lunge curve is unit tested (`lungeOffset` in `src/game/fx/hit-feel.test.ts`). `tests/e2e/hit-feel-capture.spec.ts` already checks that the defender recoils at least 10 px over 16 ticks and that the attacker is not dragged more than 40 px. It does not check the attacker's own forward lunge frame by frame.

- Add an assertion to `hit-feel-capture.spec.ts`: the attacker moves toward the foe during the first LUNGE_TICKS of the hit, and its x never moves back the other way in that window.
- Acceptance: the spec fails if `lungePx` is zeroed in the attacker's ability data, and passes on main (repeat runs before and after).
- Browser run goes through `pnpm e2e -- tests/e2e/hit-feel-capture.spec.ts` (router picks the PC).

## Shipped

Added the attacker lunge assertion (drawn x, first LUNGE_TICKS) to tests/e2e/hit-feel-capture.spec.ts; green on PC.
