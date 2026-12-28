---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Leaving an Online fight now tells the other player at once, and a fight that stands still says it is waiting

Two players against a local server only: high and uneven delay with short stalls, a dropped link mid-fight, a closed or
reloaded page mid-fight, and a drop in the lobby, while waiting, or on the result or rematch screen. For each, the fight
must end in agreement, say plainly what happened, and leave both players able to get back to the menu.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-model.ts`
- `src/game/app/online-quick-view.ts`
- `src/game/app/online-quick-kit.ts`
- `src/game/app/online-bad-link.dom.test.ts`
- `docs/ONLINE-CLIENT.md`
- `docs/qa/online-waiting-line-1227.png`
- `docs/qa/online-player-left-1227.png`
- `ideas/done/online-bad-connection-1227.md`

## Outcome

Test: `src/game/app/online-bad-link.dom.test.ts`. Real-game shots: docs/qa/online-waiting-line-1227.png and
docs/qa/online-player-left-1227.png (PC run over a real local socket, one temporary spec, removed afterwards).

Fixed:

- Leave, browser Back, and closing or reloading the page mid-fight left the other player reading that the connection had
  dropped. They now read "The match ended: a player left." and can play again or go back.
- A fight that stood still had no words apart from the link line. After about a second it now says
  "Waiting for the connection...", and takes the line down when the fight moves.

Looked at and left as they are: delay and stalls slow or freeze the fight but every run agreed on both sides; a drop on
the pick, waiting or result screen ends in a plain message with a way back; there is no rejoin after a reload, and a link
that is gone for longer than about seven seconds ends the match with no winner.

Not proven: no live or hosted relay was used; no real network faults in a real browser; only Chromium; the reload case
was seen once in a real browser.
