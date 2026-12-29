---
date: 2026-12-29
report: "A hero bouncing off a wall kicked up dust on the edge facing the foe instead of the wall; lunges kicked up dust in mid arena"
cause: "The dust puff took its side from where the foe stood, and it fired on the sim's no-second-bounce flag, which a lunge also raises; it now reads the wall from the hero's position and movement. The release beat of a crowd-control look took its side from the foe too, so it could mirror the hold pose (idea [wall-bounce-puff-side-1229](../../ideas/done/wall-bounce-puff-side-1229.md))"
test: "`src/game/fx/cc-wall-puff.test.ts`, `src/game/views/pose-cc.test.ts`"
screenshot: "none"
---

Found by looking at the game (not owner-reported).
