---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# After a rules version bump an old replay is refused with a clear sentence and records and runs are kept

## Goal

Load everything stored or shared under the previous rules version (saved replays, Training clips, replay links, Daily Challenge
results, Survival bests, World Tour and Board runs, an Online opponent on the old version) and fix what is wrong or unclear.

## Files

- `src/game/app/replay-viewer-after-update.dom.test.ts`
- `ideas/done/old-replays-after-update-1228.md`

## Progress

- DONE slice: read every place that stores or compares the version. No player-visible bug found, no code changed.

## Outcome

Clean result, by reading the code and by tests.

- Saved replays (Recent list): kept, marked "older version", refused on click with "This replay is from a different version of the
  game, so it cannot be played (...)". File, pasted text and results-screen hand-over were already guarded.
- Replay link and replay text: refused with the same sentence; a newer one also says to reload.
- Training ghost picked from a saved replay: offered on purpose with "older version"; only its inputs drive the dummy.
- Training recorded clip: held in memory only, so nothing survives the reload.
- Daily Challenge bests, Survival best, World Tour run, Board run, save: none of them carries or compares the rules version, so a
  bump leaves them as they are.
- Online: an old tab is told to reload (before pairing, on the open games, and on a refusal or mismatched match from the relay);
  already guarded by `online-quick-stale-build.dom.test.ts`, `lobby-state.test.ts` and `online-quick-fail.test.ts`.

Test: `src/game/app/replay-viewer-after-update.dom.test.ts` (real replay store and parser: a saved old replay from Recent, and an
old replay link). Both cases fail with the viewer's version check removed.
