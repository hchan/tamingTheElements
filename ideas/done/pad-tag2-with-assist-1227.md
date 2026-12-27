---
status: done
class: bug
added: 2026-12-27
priority: medium
---

# A gamepad can bring in the second partner again in 3v3 fights against the computer

Since the partner assist went live (assist-golive-1227), the right stick is the assist flick in team fights against the computer, so holding it
while pressing Tag no longer asks for Tag 2. A pad player in 3v3 cannot choose the second benched hero.

Goal: in 3v3 with assists on, right stick held + Tag brings in the second partner and spends no assist; a flick on its own still calls the assist.
2v2 and fights without assists stay as they are.

## Outcome

Fixed (2026-12-27). With assists on and both benched heroes up (3v3), right stick held plus Tag brings in the second partner and calls
nobody. A flick on its own calls the assist when the stick comes back to the centre within 12 sim ticks with no Tag press; a longer hold
calls nobody. With no second benched hero the assist still goes on the push; fights without assists are unchanged. The waiting push lives
in `src/game/input/assist-flick.ts`. The Help gamepad row and the docs no longer say "not against the computer".

Not tried on a real gamepad.

Tests: `src/game/input/pad-tag2.test.ts`.
