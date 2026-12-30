---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# Replay Viewer: a bad replay is described in parser words, and an early Pause is lost

## Goal

A refused replay is explained in player words. Pause pressed while a replay loads holds it at the start.

## Files

- `src/game/app/replay-share.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-viewer-truth.dom.test.ts`
- `src/game/app/replay-share.test.ts`

## Outcome

Both real. A bad file or pasted text showed the parser's reason ("unknown sim flag: ...", "invalid seed", "not valid JSON"); it
now says the replay is damaged, or is not a replay file. Pause pressed while the file was read or the game loaded was ignored;
the new playback now starts paused. Play, Restart and choosing another replay clear it.

Test: `src/game/app/replay-viewer-truth.dom.test.ts`.

Not checked: no browser run.
