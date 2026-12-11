---
status: done
added: 2026-12-10
---

# Slime guard test bite

In `arcade-trap-flag-matrix-match.test.ts` the slime "foe guarding" case passed even with `foeGuarding ||` removed from `slimePlantWanted`.
Cause: the range gate, not the guard clause. With the foe 80 px away and guarding, the rule sees a centre distance of about 120 on the
AI's first look (the guard steps separate the fighters), above `ARCADE_AI_SLIME_RANGE_PX` (112), so it answered false for the wrong reason.
The clause is not dead code (arcade.ts passes `a.oppGuarding`; no earlier rule or cooldown held the plant).

Fix (test only): hero field `guardDx` (slime 40) places the foe closer for the guard case, plus a control run at the same distance with no
guard that must plant. With the guard clause removed the case now fails: `AssertionError: expected 1 to be +0`.

Case (b) for slime: the cast equals the generic Puddle (life 250, cooldown 500), so the matrix cannot tell the sim flag apart by those
numbers. The flag-dependent effect (sticky floor in `stepTraps`) is covered in `src/core/sim/systems/arcade/trap-slime.test.ts`; the
matrix comment now says so. Gap left: the matrix itself asserts nothing flag-dependent for slime beyond the plant landing.
