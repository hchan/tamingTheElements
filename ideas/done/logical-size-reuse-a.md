---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse LOGICAL_WIDTH/HEIGHT in four files

`src/game/cinematics/scripts.ts`, `src/game/cinematics/chain.ts`, `src/game/scenes/gpu-layer-probe.ts` and `src/game/views/backdrop.ts` each define `const W = 1280; const H = 720;`. Alias `W`/`H` to `LOGICAL_WIDTH`/`LOGICAL_HEIGHT` from `src/game/boot/viewport.ts`. Behaviour identical; no hard-coded 1280/720 const left in those files.
