---
status: done
class: bug
priority: medium
sim: no
size: S
added: 2026-12-30
---

# A screen reader never heard the "Snag unlocked!" notice

Begin chapter 2 redraws Current Objectives with the notice (a status region that arrives already filled, so it is not
announced) and moves focus to "Continue to the Garrison". Only the link was read.

## Outcome

The link is described by the notice (`aria-describedby`). Test: `src/ui/screens/objectives.dom.test.ts`.
