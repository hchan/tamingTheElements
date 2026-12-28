---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Online now says what happened after a reload, a lost link or a left hero pick

## Goal

Left over from online-bad-connection-1227. Reproduce each in a test, then fix it if a player would notice:
a reload mid-fight says nothing; Ready while disconnected talks over the reconnect line; leaving on the hero pick
screen reads as a dropped connection; a line is cut off under the ended arena at 960x540; the standing-fight line may
not fit a match that has not started yet.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-model.ts`
- `src/game/app/online-quick-deps.ts`
- `src/game/app/online-links-kit.ts`
- `src/game/app/online-small-faults.dom.test.ts`
- `src/ui/styles/online-ended.css`
- `docs/ONLINE-CLIENT.md`
- `docs/qa/online-small-faults-ended-1227.png`
- `docs/qa/online-small-faults-reload-1227.png`
- `docs/qa/online-player-left-1227.png`
- `docs/qa/online-waiting-line-1227.png`
- `src/game/app/online-quick-kit.ts`
- `src/game/app/online-quick-view.ts`
- `ideas/done/online-bad-connection-1227.md`

## Progress

- 2026-12-27: claimed.
- 2026-12-27: all five reproduced and fixed with tests.
- 2026-12-27: the browser run showed "Play again" refused as busy after the other player left mid-fight; fixed too.

## Outcome

All five faults were real and are fixed, plus one found on the way (the relay keeps a left fight, so "Play again" on the
same socket was answered busy). Tests: `src/game/app/online-small-faults.dom.test.ts`. No server, protocol or sim change.
The cut-off yellow line was the "Rank: ..." line under the arena.

Unproven or not covered:

- "Play again" after the other player left was then played in the browser on the PC (runs `20261228-051726-short-f36d62` and
  `20261228-052304-short-240836`): a second match started and ran to its end. On its ended screen at 960x540 the status,
  "Play again", "Back", rank line and arena were measured inside the window without overlap. The second run is still
  recorded red: its last step, a screenshot, timed out, so that screen has no picture and the browser console was not
  checked for errors.
- The hero pick notice needs the leaver's link to be up; otherwise the old dropped-connection line appears.
- Leaving while one's own arena is still loading sends nothing the other player reads.
- A tab running an older build ignores the hero pick notice.
- The chat box closing after a hero pick leave has no test.
