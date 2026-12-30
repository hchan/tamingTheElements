---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The Tag words promised a strike that some heroes do not make

## Goal
The action-bar tip and the Guide card for Tag said the team-mate strikes on entry. The entrance casts the hero's first move for free; for Fiara (a heal), Pax and Rokcore (buffs) that move does not touch the foe.

## Files
- `src/game/platform/ability-text.ts`
- `src/ui/screens/tag-words.dom.test.ts`

## Outcome
The words now say the team-mate uses their first move as they arrive, free. Test: `src/ui/screens/tag-words.dom.test.ts`. No sim change.
