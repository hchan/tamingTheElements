---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Stronger foe cue in mirror matches

Goal: in a same-hero mirror (`?hero=treenoc&foe=treenoc&seed=7`) the foe cue (FOE_AURA_TINT/FOE_AURA_BOOST/FOE_SHADOW_TINT) was nearly invisible (see earth-mirror-readability.md). Add a clearly visible, element-neutral, cheap, view-only foe cue: a normal-blend crimson rim glow behind the body plus a crimson pip above the head. No src/core.

Files: src/game/views/character-view-parts.ts (FOE_RIM_*, FOE_PIP_* constants), src/game/views/character-view.ts (`placeFoeCue`), src/game/views/character-view-parts.test.ts, src/game/views/character-view.test.ts.

Acceptance: `vitest run src/game/views`, eslint, typecheck green; before/after headless screenshots in .scratch/mirror-foe-cue/ show the foe tree with a red halo and head pip.

## Progress 2026-11-28

Built on branch worktree-agent-a35ca59e2db6e64cb (not merged). Open question: pip is a round dot, not a chevron (the glow texture is the only cheap texture); an owner pick on shape and on whether the cue should show in non-mirror matches (it does today: any team != 0).

## Done 2026-11-29

Rim alpha 0.95, pip 76 px / alpha 1 (landed on main as ea6d3fdd3; tests pin the floors). Treenoc mirror shot (seed 7, tick 140) shows a clear red halo and head pip.
