---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---
# Playing many Online fights in a row in one page stays healthy

## Goal

A player who rematches again and again in one page (about 6 fights) sees every fight start and end as the first one did: nothing
grows with each fight (listeners, timers, sockets, games, graphics contexts, sound nodes, page nodes), nothing from the last
fight shows in the next, and no rematch hangs. Count these per fight and fix what a player would notice. A clean result is valid.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-ladder.ts`
- `src/game/app/online-many-rematches.dom.test.ts`

## Outcome

Two faults, both from the wire match number being one byte counted over every match the service starts, so a later fight in one
page can carry an earlier fight's number. Both fixed, each with a test in `src/game/app/online-many-rematches.dom.test.ts` that
failed before the fix:

- The repeated number was taken as already counted: the rating did not change and the old rank was shown. The ladder now counts
  each match object once.
- After a fight that lockstep had stopped, a new fight with the same number ignored the opponent dropping. The stopped-match
  number is now cleared when a new match starts.

Everything else was clean. Dom test, 8 fights with the same opponent and 8 requeued: timers, sockets (2), clients (2), games,
page nodes and window/document listeners are equal for every same-parity fight, chat is empty at each new pick, and all is
released on unmount.

Browser (PC, SwiftShader, 7 fights with a rematch relay and 7 without, first screen, after a forced GC):

| At the hero pick after fight | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| DOM elements | 236 | 236 | 236 | 236 | 236 | 236 |
| DOM nodes | 867 | 869 | 870 | 875 | 876 | 878 |
| JS listeners | 162 | 163 | 164 | 165 | 166 | 167 |
| Heap MB | 14 | 14 | 15 | 15 | 15 | 15 |
| Live WebGL contexts | 1 | 1 | 1 | 1 | 1 | 1 |
| Live audio nodes | 16 | 16 | 16 | 16 | 16 | 16 |

Page sockets stayed 2, no hang, no page error, no warning, no desync. The second browser test ran past its own 220 s limit
after all 7 fights and counts were logged (the temporary spec is removed; it was long gate).

The one thing that grows without end is one page-wide `visibilitychange` listener per fight (about 2 page nodes with it, heap
flat). The diagnostic run named it: Phaser adds it when a game starts and never removes it
(`node_modules/phaser/src/core/VisibilityHandler.js`), so it is the engine's, not the Online screen's. Left alone, as no player
would notice it. Live canvas objects rise from 90 and level off near 103 (engine text canvases kept for reuse).

Not changed: the rank row of a won fight stays on the next hero pick until the next arena starts.

Unproven: a repeated match number was only simulated, never seen on the real relay; a new fight whose number equals the one just
finished (exactly 255 other matches started in between) would still be taken as the same match; the browser fights all ended
as draws; no real GPU.
