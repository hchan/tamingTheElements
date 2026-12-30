---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Replay Viewer: a file still being read replaces a replay chosen after it

## Goal

The replay the player chose last is the one that opens.

## Files

- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-viewer-recent.dom.test.ts`

## Outcome

Real: a file that was slow to read opened over the Recent replay picked while it was loading. A file, pasted text or link now
opens only when nothing was chosen after it, and says nothing when it was passed over.

Test: `src/game/app/replay-viewer-recent.dom.test.ts`.

Not checked: no browser run.
