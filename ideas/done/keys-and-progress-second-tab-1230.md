---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Open menu screens follow a second tab's rebind and saved progress

## Goal

After a second tab rebinds keys or plays, screens left open here keep the old text: the Versus two-player key list and Board
line, Help, the Guide, the hero panel, the first World Tour stage card, the Snag key on Objectives, and a hero's level and XP.

## Outcome

Each is rewritten when the other tab's write arrives; open sections and keyboard focus stay. Test:
`src/game/app/keys-two-tabs-1230.dom.test.ts` (all 8 cases failed on the old code). No browser run, not tried in two real tabs.
Settings form values were not checked.
