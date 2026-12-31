---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A gamepad button or deadzone change that storage refuses says "Not saved"

## Goal

With storage full or blocked, a gamepad rebind or stick deadzone change is lost on reload with no note, while a keyboard
rebind on the same screen says "Not saved".

## Outcome

Button changes, both resets and the deadzone slider now add "Not saved: it applies this session only." when the write fails.
Test: `src/ui/screens/pad-bindings-unsaved.dom.test.ts` (4 of 5 cases failed on the old code). No browser run.
