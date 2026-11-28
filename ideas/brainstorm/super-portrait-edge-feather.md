---
status: idea
added: 2026-11-28
---

# Super cut-in portrait: feather or mask the edge (unverified on desktop)

Split from qa-r26-super-banner-portrait-box. The portrait is now a cut-out with an additive element glow and no backing box (qa-r27, super-view.ts), and fitInBox keeps its aspect (cfa86983). Not yet checked on a real-game screenshot: whether the cut-out edge reads as a hard matte line on the banner. Check with `hero=fiara&foe=rokcore`, `step(1,[1<<13,0])`, stepLive 6 and 20 at desktop size. If the edge is hard, feather it (soft alpha falloff or a mask) in super-view.ts. Art-side matte issues are tracked in qa-r48-findings.

Damage payoff (28 of 321 HP in 30 ticks) is covered by super-damage-share (sim balance), not here.
