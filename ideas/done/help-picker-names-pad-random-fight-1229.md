---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Help names the picker's gamepad Y and Start

## Goal

"Choosing your heroes" named gamepad B only, though the picker also reads Y (random) and Start (fight).

## Outcome

A step now says Y picks a random hero and Start presses Fight! (in World Tour, Start tour).

Test, seen failing first: `src/ui/screens/help-picker-pad.dom.test.ts`.

No browser run.
