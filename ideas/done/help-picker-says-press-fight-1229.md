---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Help says which button starts the fight

## Goal

Help, "Choosing your heroes", said "Fight starts once every slot holds a hero". Nothing starts by itself on a full team.

## Outcome

The step now reads "Once every slot holds a hero, press Fight! (in World Tour, Start tour)." Test
`src/ui/screens/help-picker-start.dom.test.ts` (failed before the fix).
