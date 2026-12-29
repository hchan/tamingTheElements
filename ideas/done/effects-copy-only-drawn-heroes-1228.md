---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Effects that read a hero's place or picture at an event cope with a hero not drawn yet

## Goal

After the ghost fix (`ghost-sprite-and-worktree-match-1228`), check every other place in `src/game` that reads a drawn hero at
the moment of an event, for a hero that tagged in on the same frame, a KO, a round restart or two events in one slow frame.

## Files

- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-hit-confirm.ts`
- `src/game/views/pose-vfx.ts`
- `src/game/views/pose-layer-effects-unseen.test.ts`

## Outcome

Two faults, both fixed and covered by `src/game/views/pose-layer-effects-unseen.test.ts`, which failed before the fix.

A tag entrance blow lands on the tick of the tag, before the arriving hero is drawn, so the flinch and the strike lean were
read from where that hero was not: the target could flinch toward the attacker. This needs no slow frame. With either hero not
drawn by the last frame, both are now placed by the sim's x.

A Super or charge wind-up glow of a hero that tagged in on that frame was painted for one frame at the arena's corner, or where
the hero last left the stage, before moving to the hero. The glow now ages but is not painted until the hero has been drawn
(this also hides it for a hero that has left the stage).

Checked, sound (by reading): the super cut-in and its picture of the caster (read after the frame is drawn), the hyper cut-in
(own art), the event effects placed from sim positions, the tag and KO ghosts, the dash, echo and run cues (they test
`visible` at draw time), lunge and projectile afterimages (copied from just-drawn pictures).

No screenshot: checked with the real sim and fake images in unit tests only.
