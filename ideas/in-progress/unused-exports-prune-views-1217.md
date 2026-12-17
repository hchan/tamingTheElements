---
status: in-progress
added: 2026-12-17
sim: no
priority: low
size: S
---
# Prune unused exports in game views

Follow-up of [unused-exports-prune-1216](../done/unused-exports-prune-1216.md). Re-checked with `git grep -w` (zero references outside the file, still used inside); dropped `export` from:
GLOW_KEY, LAVAX_GLOW_ALPHA, LAVAX_HALO_ALPHA, GLOW_TINT, FOE_PIP_GAP, softGlowTexture (src/game/views/character-view-parts.ts), GHOST_END_SCALE (src/game/views/pose-vfx-math.ts), SURVIVAL_LIFE_MIN_PM (src/game/app/survival-run.ts). No behaviour change.
