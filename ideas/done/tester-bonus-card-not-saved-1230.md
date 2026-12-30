---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# The Bonus result card claims a medal a cheated run does not store

## Goal

A run barred from the records must not be told its Bonus Stage medal was earned and kept.

## Outcome

The card says "Not saved: cheats were used." and shows the stored totals. The bar is now decided when the stage ends, so
turning tester mode off during the stage stores no medal either. Survival, Ladder and Daily notes already said so. Test:
`src/game/app/tester-cheated-runs.dom.test.ts`.
