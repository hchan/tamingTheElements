---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: the Recent list names no heroes, and Play and Step are silent after the end

## Goal

Make each Recent entry tell fights apart, and make Play and Step answer after "Replay finished".

## Files

- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-share.ts`
- `src/ui/styles/replay-share.css`
- `src/game/app/replay-viewer-recent.dom.test.ts`
- `src/game/app/replay-viewer.dom.test.ts`
- `src/game/app/replay-viewer-after-update.dom.test.ts`

## Outcome

Fixed: each Recent entry names the fighters on both sides ("#1 Fiara vs Pax (0:24)", with ", older version" as before).
The names come from the header every saved replay already has, so earlier saves list the same way; a damaged header falls
back to number and length. The list is a labelled group with spaced buttons on its own rows. Test:
`src/game/app/replay-viewer-recent.dom.test.ts`.

Fixed: after the end, Play starts the replay again from the beginning. Step, Pause and the speed buttons say "Replay
finished. Press Restart or Play to watch it again." (a replay that stopped matching says that instead of "finished"). Test:
`src/game/app/replay-viewer.dom.test.ts`.

Looked at on the PC at 1280x720 and 1920x1080 with five saved replays, three of them 3v3: two rows at both sizes.

Seen, not changed:

- A speed chosen before pressing Play after the end is not kept: the replay starts again at 1x, as Restart does.
- Before a replay is open, the paste box touches "Load pasted text".
- Training's "Race my ghost" list was not looked at.
