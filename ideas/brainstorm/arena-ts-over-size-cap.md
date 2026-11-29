---
status: idea
added: 2026-11-28
---

# arena-ts-over-size-cap

On main f46cfc783, `tests/repo/file-size.test.ts` fails: `src/game/scenes/Arena.ts` is 503 lines (cap 500). Found while running tests/repo for docs-parity-hud-row. Split a few lines out of Arena.ts. Size S, non-sim.
