---
status: done
added: 2026-12-30
priority: medium
class: bug
sim: no
---
# Gamepad loses the focus ring after Begin next chapter

Pressing Begin next chapter with a gamepad moved focus to Continue to the Garrison with no visible ring: disabling the button
dropped focus to the page first. The "Could not save" hand-back had the same pattern.

## Outcome
The button's `:focus-visible` state is read before it is disabled and passed to the next focus call. Screenshot checked in the
real game on the PC. Test: `src/ui/screens/objectives-pad-ring.dom.test.ts`.
