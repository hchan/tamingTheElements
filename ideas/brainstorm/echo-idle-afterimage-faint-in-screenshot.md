---
status: idea
added: 2026-11-29
sim: no
---

# Echo idle afterimage: faint in a real-game screenshot, needs a control shot

Owed visual check of `echoGhostDue` / `vfx.afterimage` (src/game/views/pose-layer.ts). Throwaway spec: Arcade, Echo vs Rokcore, Echo placed standing at (600, 360), stepped one tick at a time, screenshot one tick after `echoGhostDue(tick, id)` first held (tick 161). Ran on the PC (job 20261129-220158-short-fecc10); image in the run's `.scratch/remote-e2e/.../shots-named/` (not committed).

Result: a soft pale haze sits just left of the tornado (the ghost's offset side), not clipped by the canvas or HUD, but it is a diffuse glow with no readable second silhouette. It could equally be Echo's own idle aura, so the ghost is not proven visible.

Do next: take a control shot of the same frame with `echoGhostDue` suppressed (or one tick before the window) and diff the two crops; if the haze is identical, raise the ghost alpha or offset (view only, no sim change).
