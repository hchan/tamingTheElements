---
status: done
added: 2026-11-12
priority: medium
---

Status (2026-11-27 triage): dummy and trainingLaunch wiring merged (train-a2, 0c2a284c); remaining: input display, frame data, hitbox viewer, combo trainer.
Status (2026-11-27 train-a3): pure panel model (reset, infinite meter, dummy behaviour rows) in src/game/app/training-panel-model.ts; menu wiring shipped (training-panel-view.ts is mounted).
Shipped (2026-11-28 input-display): the replay viewer's input display (input-display.ts, new live `sample()`) is mounted on the #training page showing your recent commands at 50 Hz; frame data, hitbox viewer and combo trainer remain.

# Training mode

Status: A1 dummy merged (src/game/app/training-dummy.ts); A2 wiring (trainingLaunch in training-setup.ts) in progress.

Source of the idea: Street Fighter II / Marvel vs Capcom. Dummy that can be set to stand, guard, jump, counter; input display, frame data, reset position, infinite meter. Pairs with replays-and-training.

## Follow-up (2026-11-16)

Add: hitbox viewer, frame data display and a combo trainer. Hitbox viewer and frame data are render-only reads of sim state; a combo trainer may need new sim-side dummy options (SIM_VERSION bump if so). Size L. GPU-suitable: no. Owner-gated: no.

## Remaining (2026-11-27)
Goal: A4 wiring (the A4 brief is only in the coordinator's notes).
Next step: wire the already-built training pieces into the training scene; confirm scope against the A4 brief before building.
Files: training scene and HUD under src/game. Size M. Sim-blocked: no unless dummy options are added. Shared files: none known.

## Progress

- 2026-11-29 (sf-training-combo): combo readout in the Training panel. Done: view-only `ComboTracker` and `comboText` (src/game/app/training-combo.ts) show the live or last finished combo (hits, damage) from the render view; panel line `Combo: N hits, D damage`. Left: frame-data accuracy (own idea), combo trainer drills with sim-side dummy options (SIM_VERSION bump).

Progress (2026-11-29): slice B done, see [training-frame-data-dash-guard](../done/training-frame-data-dash-guard.md).

- 2026-11-29 (training-clip-wire): panel clip rows now drive a ClipRecorder in src/game/app/training.ts (record/stop/clear, slot via setClipSlot, clip loaded into the dummy through TrainingSession.setClip; Playback falls back to Stand with no clip). Left: recording samples held keys on the 20 ms page timer, not exact sim ticks (a sim-tick tap would be tick-exact); a clip recorded before the session loads is not yet handed over; no e2e for the clip rows.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: combo trainer drills only (needs sim-side dummy options, SIM_VERSION bump); input display, frame data and hitbox viewer shipped.

- 2026-12-01 (sf-training-mode): Reset position row already existed in training-panel-model.ts; added a keyboard-shortcut reset test (onReset once, focus kept on the Reset row) in training-panel-view.dom.test.ts.

## Closed 2026-12-10

Every slice but one is on main (each verified by `git grep` of the path):

- Dummy: src/game/app/training-dummy.ts (stand, guard, jump, counter, clip playback).
- Input display: [training-live-input-display](../done/training-live-input-display.md).
- Frame data: src/game/app/training-frame-data.ts, [training-frame-data-readout](../done/training-frame-data-readout.md), [training-frame-data-dash-guard](../done/training-frame-data-dash-guard.md). Accuracy of the cast-phase trace stays its own idea, [training-frame-data-accuracy](../brainstorm/training-frame-data-accuracy.md).
- Hitbox viewer: src/game/fx/hitbox-overlay.ts, [training-hitbox-viewer](../done/training-hitbox-viewer.md).
- Reset and infinite meter rows: src/game/app/training-panel-model.ts.
- Combo readout: `ComboTracker` in src/game/app/training-combo.ts.
- Clip record and playback: `ClipRecorder` in src/game/app/training-dummy.ts, tests/e2e/training-clip.spec.ts.
- Late-session clip handover: [training-clip-handover](../done/training-clip-handover.md), [training-late-session-handover](../done/training-late-session-handover.md).

Open slice, filed separately: [training-combo-trainer-drills](../brainstorm/training-combo-trainer-drills.md).
