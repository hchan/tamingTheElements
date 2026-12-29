---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---

# What a player sees when a picture needed during a fight fails or is very slow

## Goal

Check every picture loaded after a fight has started (pose sheets, cut-ins, status plates, arena art). No fighter may be
invisible, black or frozen. Fix only a fault a player would meet; otherwise pin the fallback with a test.

## Outcome

No fault found by reading the code and running unit tests; nothing changed in the game.

- Pose sheet failed or slow: the fighter stays on the walk-cycle art that Preload requires before a fight starts, and
  changes to the sheet if it arrives. Pinned by `src/game/views/pose-sheets-lost.test.ts` (it fails if the fighter is
  hidden while the sheet is absent).
- Super cut-in: not shown, or shown only if it arrives in time (`src/game/fx/cutin-view.test.ts`). Status ring plate:
  the drawn ring is used (`src/game/fx/status-ring-art.test.ts`). Stage and floor art: drawn only once the texture
  exists (read from the code).
- Not seen in a browser: both runs were cut off by the 5 minute limit, the first and second in the PC queue.
