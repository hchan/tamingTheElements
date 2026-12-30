---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The Chat choice and On-screen buttons survive refused storage, and Save keeps a second tab's buttons

## Goal

Two faults in saved device settings: with storage full or blocked, turning Online chat off (or to emotes only) was forgotten on
the next Online screen; and Settings Save rewrote the whole On-screen buttons choice from the form as first drawn, undoing a
second tab's change (and, with refused storage, a choice made earlier on the same page).

## Outcome

Both settings are now held by the page while storage refuses, and Save writes only the On-screen buttons choices changed on
this screen. Tests (all 4 cases failed on the old code): `src/game/app/online-chat-refused-storage-1230.dom.test.ts`,
`src/ui/screens/settings-touch-keep-1230.dom.test.ts`. No browser run; no screen says these two were not saved across a reload.
