---
status: done
added: 2026-11-28
---

# arena-ts-over-size-cap

On main f46cfc783, `tests/repo/file-size.test.ts` fails: `src/game/scenes/Arena.ts` is 503 lines (cap 500). Found while running tests/repo for docs-parity-hud-row. Split a few lines out of Arena.ts. Size S, non-sim.

## Progress

Already fixed on main by eed820c3d (Arena.ts trimmed to exactly 500 lines); tests/repo/file-size.test.ts passes. No further extraction needed (2026-11-29).
