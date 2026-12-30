---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Full storage and two tabs could hide a read lesson or pay a Bonus Stage medal twice

## Goal

Run saved progress with two tabs over one storage that fills and frees. A hero lesson whose write was refused was held by the page
and hid, then wrote over, a lesson another tab stored later. When storage was full as a Bonus Stage ended, the medal total was
rewritten (same length) but the longer list of finished stages was refused, so a second tab on that stage paid it again.

## Files

- `src/game/platform/hero-lesson-done.ts`
- `src/game/app/bonus-stage-store.ts`
- `src/game/app/progress-two-tabs-quota-1230.test.ts`

## Outcome

Lessons are read as the stored ones plus the page's own. The oldest finished-stage names make room for the newest.
Test: `src/game/app/progress-two-tabs-quota-1230.test.ts` (both cases failed before the fix). No browser run.

Report only, not fixed: `orPageStorage` also lets a device setting refused in one tab hide the value another tab stores later.
