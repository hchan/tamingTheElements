---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A double press on an outdated Challenges card started the fight before the new day or season could be read

## Goal

A Challenges card left up past midnight or a season change redraws on the first press and says so. A double click, or a held or
mashed Enter on the Ladder button, pressed the redrawn button at once and started the fight.

## Files

- `src/game/app/tour-challenges.ts`
- `src/game/app/challenges-redraw-press-1229.dom.test.ts`

## Outcome

The second half of a double click is ignored on a redrawn card, and its button waits for Enter, Space and the pad to rest, as on
the other cards that take the focus by themselves. Test: `src/game/app/challenges-redraw-press-1229.dom.test.ts` (failed before
the fix). No real-browser run.
