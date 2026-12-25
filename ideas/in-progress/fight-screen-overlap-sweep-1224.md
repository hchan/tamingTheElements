---
status: in-progress
added: 2026-12-24
priority: medium
size: M
sim: no
class: bug
---
# Fight and result screens: nothing covers anything else

No text, icon or box on the fight or result screens may cover another one, at 1280x720, 1366x768 and 1920x1080.
Seen so far: on the Versus results page the "Press to join in (J)" box covers part of the winner's portrait; in the older story
fight HUD the "HP 100% OK" text runs under the bench hero icon.

## Plan

Read the layout code, take one PC browser run of every fight and result state, list each overlap worst first, fix with a
failing test per fix, confirm with one more PC run.
