---
status: done
added: 2026-12-30
priority: medium
class: bug
---
# Board heroes show their element by shape, not colour alone

A board token told its hero's element only by the colour of its ring and backing, so a colour-blind player could not tell which squares heal it.

## Outcome (2026-12-30)

`paintOverlay` draws the hero's element silhouette (the HUD and square shapes) on an ink disc at each token's lower right. Test: `src/game/scenes/board-paint.test.ts`. No screenshot taken (no browser run).
