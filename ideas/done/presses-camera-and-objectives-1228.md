---
status: done
added: 2026-12-28
priority: medium
sim: no
class: qa
---

# Every press counts, moves hit where they look, the camera keeps both heroes in view, and objectives tick when earned

Eight finished branches joined, so that they take one full check instead of eight. Each has its own file in this folder:
`recorded-fights-listed-1228`, `gems-and-orbs-shown-true-1228`, `notices-and-questions-1228`, `moves-hit-where-they-look-1228`,
`defending-works-as-shown-1228`, `camera-keeps-the-fight-in-view-1228`, `objectives-tick-when-earned-1228`, `every-press-counts-1228`.

## Outcome

Each joined idea names its own tests. A code review of the joined branch found no Blocker and no Major. Real-game pictures were
taken on the PC and judged: a Bubble popping, a hit at the wall, the K.O. zoom, the first frame of round 2, and heroes at both
walls with Reduce motion, also in a narrow window.

Minor review findings, accepted and left as they are:

- During an Online stall, the release between two quick presses can be lost, so they read as one hold (as before this work).
- A direction already held on another control (stick plus d-pad) is let go for one tick when pressed again.
- If saving the recording threw at the deciding hit, the results would not open; no way to make it throw is known.
- A player who leaves during the K.O. and whose save then fails is not told.
- An Online rollback of a guessed hit could show a Bubble burst that did not happen (not seen, from reading).
- The leech is drawn on the first active foe; this is wrong only if a team could have two (not seen, from reading).

## Files

- `ideas/done/presses-camera-and-objectives-1228.md`
