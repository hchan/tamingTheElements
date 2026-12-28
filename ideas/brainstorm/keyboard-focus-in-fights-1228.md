---
status: idea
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
