---
status: done
added: 2026-11-29
sim: no
---

# Echo idle afterimage: faint in a real-game screenshot, needs a control shot

Owed visual check of `echoGhostDue` / `vfx.afterimage` (src/game/views/pose-layer.ts). Throwaway spec: Arcade, Echo vs Rokcore, Echo placed standing at (600, 360), stepped one tick at a time, screenshot one tick after `echoGhostDue(tick, id)` first held (tick 161). Ran on the PC (job 20261129-220158-short-fecc10); image in the run's `.scratch/remote-e2e/.../shots-named/` (not committed).

Result: a soft pale haze sits just left of the tornado (the ghost's offset side), not clipped by the canvas or HUD, but it is a diffuse glow with no readable second silhouette. It could equally be Echo's own idle aura, so the ghost is not proven visible.

Do next: take a control shot of the same frame with `echoGhostDue` suppressed (or one tick before the window) and diff the two crops; if the haze is identical, raise the ghost alpha or offset (view only, no sim change).

## Done 2026-11-29 (echo-ghost-visible)

Round 1 (alpha 0.34, offset 6 px, drift x4): control tick vs throw tick on the PC (job 20261129-233506-short-f23d87) differed only by idle-aura noise (tornado-crop pixel diff 73k vs 81k for a no-ghost neighbour); no second silhouette. Round 2 (alpha 0.6, offset 14 px, drift x3 = 56 px at end of life), Mac fallback (PC busy): control frame is a single tight tornado; later frames show a distinct pale second silhouette trailing to the left, gap widening each tick. Shots came from a throwaway spec (stepped one tick at a time from tick 158 in Arcade, Echo at 600,360 vs Rokcore, canvas screenshot per tick); not kept (a kept spec needs a test-tiers entry).
