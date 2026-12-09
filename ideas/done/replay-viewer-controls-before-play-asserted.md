---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Replay viewer: all six controls inert before a replay plays, asserted

The test "control buttons do nothing before a replay plays" clicks only `#replayPause` and asserts `.not.toThrow()`. Click all six controls,
check no `#game` host, the progress and status texts are unchanged, and a later file choice still starts playback.

Shipped: test strengthened in src/game/app/replay-viewer.dom.test.ts; fails without the `controls.current` guard.
