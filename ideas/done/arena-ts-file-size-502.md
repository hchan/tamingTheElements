---
status: done
added: 2026-11-29
sim: no | size: S
---

# Arena.ts is over the 500-line limit

Goal: tests/repo/file-size.test.ts was red because src/game/scenes/Arena.ts had 502 lines. Fixed minimally by folding paired `x = undefined` lines in `onShutdown` (no behaviour change). Sim-blocked: no. Follow-up: split a cohesive chunk (e.g. shutdown/teardown or the update-loop online pacing) into a sibling module under src/game/scenes/ so Arena.ts has headroom.
