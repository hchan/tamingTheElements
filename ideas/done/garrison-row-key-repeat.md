---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Garrison row ignores key auto-repeat

A garrison row is a role=button toggle; holding Enter/Space flipped the selection on every repeat. Ignore `e.repeat` (still preventDefault so Space does not scroll). Same rule as pause-escape-repeat-keeps-paused.

Files: src/ui/screens/garrison.ts, src/ui/screens/garrison.dom.test.ts.
