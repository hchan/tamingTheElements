---
status: done
added: 2026-11-28
---

# Super cut-in portrait: feather or mask the edge (unverified on desktop)

Split from qa-r26-super-banner-portrait-box. The portrait is now a cut-out with an additive element glow and no backing box (qa-r27, super-view.ts), and fitInBox keeps its aspect (cfa86983). Not yet checked on a real-game screenshot: whether the cut-out edge reads as a hard matte line on the banner. Check with `hero=fiara&foe=rokcore`, `step(1,[1<<13,0])`, stepLive 6 and 20 at desktop size. If the edge is hard, feather it (soft alpha falloff or a mask) in super-view.ts. Art-side matte issues are tracked in qa-r48-findings.

Damage payoff (28 of 321 HP in 30 ticks) is covered by super-damage-share (sim balance), not here.

## Findings (2026-11-28, WP super-portrait-edge-feather)

Tried a Phaser 4 mask filter (feathered frame edge) on the portrait and compared before/after at the same stepped tick (manual=1, seed 7, fiara-less default cast, 20x3 zoom crops in .scratch/spef/crop3x-*.png, builder worktree). The portrait is a faint dark silhouette on the banner; no frame edge is visible before the change and the mask made no visibly softer edge. Mask reverted. Any remaining hard line is the art matte (see qa-r48-findings), not the frame: see super-portrait-matte-art. No renderer fix needed.

Shipped: a3a81fa41 Merge Record portrait feather finding, no mask (super-portrait-edge-feather)
