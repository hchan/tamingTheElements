---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The World Tour title is still there after the victory card

## Goal

A player who wins the World Tour earns "Tour Finisher", shown only on the victory card. Once that card is closed the title is nowhere: Settings shows the chapter title (never earned by a Tour player) and the online rank only.

## Files

`src/ui/screens/settings-title.ts`, `src/ui/screens/settings.ts`.

## Outcome

Settings shows `Tour: <title>` from the saved clear count, worded as on the victory card. Test: `src/ui/screens/settings-title.dom.test.ts`.
