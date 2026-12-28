---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Tab and the attack keys never press a button by accident during a fight

## Findings

From reading the fight input, the Tab wrap and the pause dialog (to be proven by dom tests):

- A bare Tab in a live fight is Run, but the Tab wrap also moves focus to the first button, so the next Space or Enter attack
  presses it (full screen, a Training row, Skip practice, the Online match menu).
- With any button focused in a fight, Space and Enter press it and also make the hero act.
- After pause and resume in a local fight, focus went back to the button that had it, so the next attack paused again.
- Online: the match menu icon kept focus when closed with a key, so the next attack press opened the menu again.

## Files

- src/game/input/keyboard-agent.ts
- src/ui/tab-wrap.ts
- src/game/a11y/pause-dialog.ts
- src/game/app/online-quick-view.ts
- src/game/app/fight-keyboard-focus.dom.test.ts
- docs/ACCESSIBILITY.md

## Outcome

A bare Tab that runs no longer moves focus. Space and Enter on a focused fight control press it and do not attack. Resume in
a local fight leaves the keys with the fight, and so does closing the Online match menu. Test:
`src/game/app/fight-keyboard-focus.dom.test.ts` (seen failing without each fix). Not run in a real browser. Follow-up:
`fight-focus-join-in-and-training-tab-1228`.
