---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Wall-bounce dust sits on the wall that was hit

The dust puff of a wall bounce (`latchCues` in `src/game/fx/cc-view-painters.ts`) is drawn on the hero's edge facing away from
or towards the foe, not on the edge touching the wall. Read the wall from the hero's position and movement instead. Also check
the other one-shot cues for the same "away from the foe means the way it moved" assumption. Drawing only: no `src/core` change.

## Outcome

- The old side had no recorded reason: it came in with the first wall-bounce cue and a later characterization test pinned it.
- The puff now sits on the edge of the drawn hero that touches the wall the sim clamped it to: left, right, top, bottom or a
  corner, wherever the foe stands (`src/game/fx/cc-wall-contact.ts`). The sim carries no wall or direction, only the
  `wallBounced` flag, so the wall is read from the hero's box, the arcade playfield and the last tick's movement.
- A lunge raises the same flag without touching a wall and used to draw a puff in mid arena; it no longer does.
- A release beat (getting up, settling after a throw) took its side from where the foe stood when the hold ended, so it could
  mirror the hold pose. It now keeps the hold's side.
- Landing, stagger, guard break, the ring and the crack are centred or symmetric, and the knocked-back lines already follow
  movement, so none changed. A stunned hero still leans away from its attacker on purpose (hit reaction).
- Tests, positions from real sim bounces: `src/game/fx/cc-wall-puff.test.ts`; release side: `src/game/views/pose-cc.test.ts`.
  No browser picture was taken (busy Mac); the batch gets its full check on the PC.
