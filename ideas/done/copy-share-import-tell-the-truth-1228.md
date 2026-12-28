---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A pasted replay code loads with chat text around it, and the replay viewer says what a wrong file or a refused copy is

## Goal

Check every Copy, Share, Download and file-import button: it does what it says or tells the player why not.

## Files

- `src/game/app/replay-share.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-share.test.ts`
- `src/game/app/replay-viewer-recent.dom.test.ts`
- `ideas/done/copy-share-import-tell-the-truth-1228.md`

## Outcome

Three faults fixed, all in the replay viewer.

- A pasted replay code or link was refused with chat around it: backticks, quotes, a few words, a full stop or bracket after
  a link ("Not replay text." or "Replay text is damaged."). It now loads; a code with its end missing is still called damaged.
- Picking a save export or another JSON file said "The replay has no header."; it now says it is a save file (use Import save
  in Settings) or that it is not a replay file.
- "Copy replay link" on a long replay with the clipboard refused gave replay text without saying why; it now says the replay is
  too long for a link.

Tests: `src/game/app/replay-share.test.ts` and `src/game/app/replay-viewer-recent.dom.test.ts` (15 new cases failed before the
change).

Read and left as they are: the Daily, Survival and Ladder "Copy result" button, Download replay on both result screens, the
Online desync report, and Settings export and import. The game has no share sheet, and no screen where a game code is typed.
No browser run was made.
