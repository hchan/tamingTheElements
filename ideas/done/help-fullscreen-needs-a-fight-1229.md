---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Help says where F goes fullscreen

## Goal
Help Shortcuts listed F as Fullscreen with no limit, but only the Phaser game listens for it, so F does nothing in the menus.

## Outcome
The Fullscreen row in Help Shortcuts now says it works in a fight or on the Board. Test: src/ui/screens/help-fullscreen-row.test.ts (failed before the fix). No browser run or screenshot.
