---
status: done
added: 2026-12-01
priority: medium
---

# Decor props 1.3x: rebase and re-shoot on the PC

sim: no | size: S

## Problem

Branch worktree-agent-a036e80ed85985067 (decor props 1.3x, outline) needs a rebase onto worktree-agent-a17cdb708cd339463 (conflict in src/game/fx/terrain-tiles.ts), and a real-game screenshot from a PC run that recorded the right sha.

## Shape
- Rebase, resolve terrain-tiles.ts, run the screenshot spec through the router, check the recorded sha matches.

closed 2026-12-10: PROP_SCALE = 1.3 on main (src/game/fx/terrain-tiles.ts:172), spec tests/e2e/arcade-stage-floors.spec.ts exists, reshoot recorded as done by 8239d2ce6 (ideas/done/decor-props-reshoot-after-noise-fix.md).
