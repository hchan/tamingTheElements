---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A Versus pick that changes nothing says why on screen

In 1v1, once your hero is picked, clicking another hero or pressing Random did nothing visible: the reason was spoken to
screen readers only.

## Outcome

The reason shows on the line under Fight until the team changes. Test: `src/ui/screens/arcade-versus-refused.dom.test.ts`.

Not checked in a browser. The World Tour and Online pickers are unchanged.
