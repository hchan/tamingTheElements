---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Key Bindings said Escape works only in the pause dialog

The Fixed keys row "Toggle Pause" listed "ESCAPE (in the pause dialog)", but Escape also opens the pause in a local
fight, as Help says.

## Outcome

The row now lists ESCAPE plain. Test: src/game/app/key-bindings-pause-keys.dom.test.ts.
