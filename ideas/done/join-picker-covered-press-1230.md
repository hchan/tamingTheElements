---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# join-picker-covered-press-1230

On the second pad's "Pick your hero" box, A or B pressed before or under the pause screen (or the "graphics stopped" notice)
was still waiting when the cover went, and picked a hero or closed the box then.

## Outcome

A press that a cover saw any part of is dropped. Test: `src/game/app/join-in-pad-covered-presses.dom.test.ts` (fixed cases and
seeded random runs; all 9 failed before the fix).
Not checked: a real browser or real gamepad.
