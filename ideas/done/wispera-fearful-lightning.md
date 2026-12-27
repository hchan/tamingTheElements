---
status: done
class: art
added: 2026-11-15
priority: medium
---

# Wispera: more fearful, with lightning

Owner, 2026-11-15: "wispera can be modified to be more fearful with lightning".

Wispera's original art (`war/WEB-INF/private/img/map/wisperaLarge.png`, tag `legacy-crafty-1.0`) is a blue light burst. First restore that original in game (see the originals-restore work). Then build this as a modification of the ORIGINAL burst, not a new character: keep the radiating blue core, add crackling storm lightning, a darker menacing glow and a stormier edge.

Gate: show original, restored and modified side by side in chat before shipping. Do not replace the original with a different creature (owner: originals beat my grim redesigns).

Related: [hero-rigs](../done/hero-rigs.md).

Note 2026-11-16: Wispera now uses the Refined 2 redraw (ideas/done/wispera-refined2-swap.md).

## Closed 2026-12-27: overlay rejected and removed

The extra lightning overlay is not shipping. The final art review rejected it (3/5, below the 4/5 bar, the agreed last round):

- The bolts are hard zigzags of one width and do not match the soft, feathered lines of the painted filaments.
- The bolts start outside the ring with a visible gap, so they read as loose pieces.
- Between strikes nothing looks different from the shipped body.
- It does not beat what already ships.

Wispera's shipped body already has branching lightning, a bright core and a dark storm cloud that changes from frame to frame, and it is now drawn at 240 px (after hero-display-scale-ignored-1227), so the request for a more fearful look with lightning is covered by the art in the game.

The coordinator did this review from still pictures, not motion. The owner can reopen it.

The switched-off code (`WISPERA_STORM_ENABLED`, its view and tests) was deleted, which changes nothing on screen. The rejected version is kept on branch `worktree-agent-a9549e3aeb0555f0b` (HEAD bb2b1939b).
