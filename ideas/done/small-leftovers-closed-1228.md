---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Six small faults that earlier hunts recorded and left open are now fixed

Earlier hunts wrote these down and moved on. All six turned out to be real.

## Outcome

- A World Tour lost with no continues left shows its summary after one press of "See results" (it took two).
  `src/game/app/tour.dom.test.ts`, `src/game/app/tour-full-run.dom.test.ts`, `src/game/app/tour-losing-1228.dom.test.ts`;
  `tests/e2e/tour.spec.ts` is updated and was not run.
- A watched replay stops the stage music when it ends or stops matching, as a live fight does.
  `src/game/scenes/replay-music-1228.dom.test.ts`, `src/game/scenes/arena-playback.test.ts`.
- A save database whose `open` never answers is given up on after 10 seconds: the page goes on with the localStorage copy, a
  late connection is closed unused, and the database takes the changes on a later visit.
  The player is told to reload, and the replay database has the same time limit.
  With no localStorage copy to build on, the page shows an empty game and what is saved there does not replace the real
  record later (an import or a clear still does).
  `src/game/platform/storage/refused-then-opened.dom.test.ts`, `src/game/platform/storage/replay-store.test.ts`.
- A replay file over 32 MB, or pasted text or a link over the same size, is refused with a sentence before it is read.
  Measured: a 10 minute 3v3 between random bots is 36 KB; the longest the format allows is about 7 MB.
  `src/game/app/replay-too-big-1228.dom.test.ts`.
- A second Super cut-in of the same hero while the picture is still loading is the one shown, and a picture that arrives late
  no longer covers the hero who came after. `src/game/fx/cutin-view.test.ts`.
- The defeat quotes had no way to a player (the results screen the game shows had a line only for a win). A lost or drawn
  fight now shows one, picked by the fight's seed. `src/game/app/flow-results.dom.test.ts`. The fixed quote in
  `src/ui/screens/results.ts` stays on the `#defeat` page, which the game itself never opens.

None of the six was left alone. Not seen in a real browser: the music stopping, the 10 second fallback and the new defeat line.
Progress made on such an empty page is dropped once the database answers again. A database that refuses outright (not one
that stays silent) with no localStorage copy behaves as before: a save made then replaces the record, which is left only in
the backups.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour.dom.test.ts`
- `src/game/app/tour-full-run.dom.test.ts`
- `src/game/app/tour-losing-1228.dom.test.ts`
- `tests/e2e/tour.spec.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/arena-playback.ts`
- `src/game/scenes/arena-playback.test.ts`
- `src/game/scenes/replay-music-1228.dom.test.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/create-save-store.ts`
- `src/game/platform/storage/refused-then-opened.dom.test.ts`
- `src/game/platform/storage/save-store.ts`
- `src/game/platform/storage/replay-store.ts`
- `src/game/platform/storage/replay-store.test.ts`
- `src/game/app/replay-share.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-too-big-1228.dom.test.ts`
- `src/game/fx/cutin-view.ts`
- `src/game/fx/cutin-view.test.ts`
- `src/game/app/flow-ctx.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/flow-results.dom.test.ts`
- `ideas/done/small-leftovers-closed-1228.md`
