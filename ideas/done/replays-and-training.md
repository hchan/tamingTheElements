---
status: done
priority: medium
added: 2026-11-12
---

# Replays and training mode

Save, watch and share replays (the replay format and hash checks exist); a training dummy with frame data and input display; ghost opponents from recorded replays.


## Progress (2026-11-12)

Already there: save (local store), download, viewer with hash verification, pause/step/1x/2x. Shipped now: 0.5x slow motion in the viewer. Shipped now: input display in the viewer (`src/game/app/input-display.ts`): both fighters' last six command runs as direction plus button chips with hold ticks, an "Inputs: on/off" toggle (aria-pressed), labelled lists, no sim change. Still open: training dummy with frame data, a live input display in training/online, ghost opponents, sharing.

Progress (2026-11-28, ideas hygiene): 3d19b8c3a shipped the replay input display. Remains: training dummy with frame data, live input display, ghosts, sharing.

Progress (2026-11-29, replay sharing): the viewer has a "Copy replay text" button and a paste box with "Load pasted text" (`src/game/app/replay-share.ts`: `TTE-REPLAY1:` plus base64 of the same JSON as the file; raw JSON also accepted). Pasted text goes through parseReplayChecked and the playback hash verification. Remains: training dummy with frame data, live input display, ghosts, share link/URL.

Progress (2026-11-29, ghost source): `src/game/app/replay-ghost.ts` turns a saved replay's P1 or P2 stream into a per-tick command source (`ghostSource`) or a `ReplayAgent` (`ghostAgent`); exact replay, idle after the end, unit-tested, no src/core change. Remains: wiring a ghost into a training/versus setup and UI picker, training dummy frame data.

Shipped 2026-11-29: elapsed / total clock (m:ss at 50 Hz) next to the tick counter in the viewer's visible progress text (`formatReplayClock`, `src/game/app/replay-viewer.ts`); not in the screen-reader announcement. Still open: ghost opponents, sharing (replay export/import and training assists are with other agents).

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Closed slice (2026-12-20 verified): ghost picker in Training, training dummy frame data, live input display and share link all exist on main (see Closed 2026-12-08).

Progress (2026-12-01, ghost pick model): `src/game/app/training-ghost-pick.ts` (pure model: `listGhostChoices`, `pickGhostAgent(entries, id, side)` returning the replay's `ghostAgent` or a stand-mode `TrainingDummy` when the list is empty or the id unknown); unit-tested, no UI wiring, no src/core change. Remains: UI picker wiring in Training, live input display, share link/URL.

Progress (2026-12-01, training-ghost-picker-row): the Training panel has a "Ghost replay" row that cycles the saved replays (newest first) and drives the dummy through `pickGhostAgent`; disabled with a note when none are saved. Remains: live input display, share link/URL.

Closed 2026-12-08: ghost picker (training-ghost-pick.ts, cycleGhost in training-panel-view.ts), frame data (training-frame-data.ts), live input display on #training, share link (readShareLink in replay-viewer.ts) and the showHitboxes toggle all exist on main.

## Outcome

Verified on main 2026-12-20: ghost picker (`src/game/app/training-ghost-pick.ts`, `cycleGhost` in `training-panel-view.ts` and `training-panel-model.ts`), frame data (`src/game/app/training-frame-data.ts`, used by `training.ts`), live input display (`showInputs` row, `input-display.ts`), share link (`readShareLink` in `replay-viewer.ts`, `replay-share.ts`) and the `showHitboxes` toggle. Tests: `training-panel-model.test.ts`, `replay-share.test.ts`, `training-frame-data.test.ts`, `training-history.dom.test.ts`. Nothing left over.
