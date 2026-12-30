---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Help names the Board reach key in the player layout

## Goal
The Board reads the physical R key, but Help printed the letter R on every keyboard layout.

## Outcome
The Board help names the reach key through codeLabel, so it follows the player layout. Test: src/ui/screens/help-board-reach-key.dom.test.ts (failed before the fix). No browser run or screenshot.
