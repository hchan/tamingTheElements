---
status: done
added: 2026-12-21
priority: medium
class: test
---

# Check snag-echo fx is still covered after the ability-fx CASES conflict

A stale-branch refresh resolved a conflict in `tests/e2e/ability-fx.spec.ts` by keeping main's CASES list and dropping the branch's `snag-echo` case. On 2026-12-21 `snag-echo` appears only in `tests/visual/ability-audit.spec.ts:64` (a visual audit, not an fx assertion), and ability-fx.spec.ts has the generic `snag` test but no echo case.

Check whether the echo snag fx is asserted anywhere (a unit test of the fx event, or another e2e spec). If not, add the `snag-echo` case back to the CASES list (mind the 2026-12-20 trim: one cast per distinct code path) or add a unit test.

## Outcome

Already covered, no new test. `src/core/sim/systems/arcade/snag.test.ts`, describe "Snag per hero (Arcade probe)", `echo roots with slot 0` casts the Echo Snag and asserts the `snag` sim event (`SnagEvent.rooted`), the event the renderer turns into the rope fx; the loop runs over `ARCADE_SNAG_SLOT`, so dropping `echo` also fails the "Snag data" slot-table test. Fast (unit, about 1 s), so no e2e case is added.
