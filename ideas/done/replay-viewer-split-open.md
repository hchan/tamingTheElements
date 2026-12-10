---
status: done
sim: no
size: S
added: 2026-12-08
---

# Replay viewer: split the open closure

`open` in src/game/app/replay-viewer.ts is over the 80-line function limit. Extract cohesive pieces into top-level helpers in the same file, behaviour-preserving.
