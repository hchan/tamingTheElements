---
status: idea
added: 2026-11-15
sim: no
size: big
approved: owner 2026-12-14 ("approve all"); sliced into small briefs
priority: medium
---

Status (2026-12-10 triage): squash/stretch and lunge (`lungeStretch`, `settlePose` in src/game/fx/ability-smooth.ts), the card flip ([turn-flip-squash](../done/turn-flip-squash.md)), the stun orbit (tests/e2e/pseudo3d-orbit.spec.ts) and the Snag rope wraps (tests/e2e/pseudo3d-rope.spec.ts, src/game/fx/rope-arcs.ts) are shipped. Remaining, one item: per-part depth (parallax between limb layers) or a Phaser 4 filter trick (perspective or displacement on a sprite); needs the owner design call.

# Pseudo-3D animations for abilities, specials and status effects

Owner, 2026-11-15: "maybe we can have SOME 3d ... like animations when they do their ability and special and/or stun, rooted, etc".

Goal: heroes feel dimensional when they cast a special or ability and when they are stunned, rooted, snagged or frozen. The game is a 2D rigged-and-baked renderer on Phaser 4, so "3D" most likely means pseudo-3D done in the pose layer, not a 3D engine:

- squash/stretch and anticipation, lunge toward the camera (scale plus shadow), turn-around card flips (X-scale through zero with shading)
- per-part depth (parallax between limb layers, rotating the body layer with a lighting gradient)
- shader/filter tricks from Phaser 4 (see `node_modules/phaser/skills`): lighting, displacement, perspective warp on a sprite
- status looks: stun (dizzy stars orbiting in a tilted ellipse), root (vines climbing with depth), freeze, snag rope wrapping

Open design calls for the planner: which of these stays inside the art budget and Fiara's painterly look, whether any real 3D is worth it, and performance on phones. Presentation only, no `src/core` change. Single-owner shared files: `pose-layer.ts`, `src/game/fx/*`.

Related: [hero-rigs](../done/hero-rigs.md), [move-animation-wings-knees](../done/move-animation-wings-knees.md), [sf-stun-dizzy-bar](../done/sf-stun-dizzy-bar.md).

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress 2026-12-11: Snag rope already had the tilted-ellipse coil, depth split and reduced-motion static pose (P3D-3); added the missing slow tighten pulse (`ropePulse`, triangle wave, static 1 under reduced motion). Per-part depth / filters still need the owner call.

## Progress 2026-12-16

Shipped: squash/stretch and lunge, card flip, stun orbit, Snag rope wraps and the slow tighten pulse (merge subjects carrying this slug are rope e2e and pulse slices).
Open: per-part depth (limb-layer parallax) and Phaser 4 filter tricks (perspective or displacement) still need the owner design call; the idea stays in brainstorm until then.
