---
status: idea
added: 2026-11-12
sim: no (training UI and replay tooling) | size: medium | blocked-by: mvc-variable-assist
priority: medium
---

# Assist and team training

Source of the idea: Marvel vs Capcom 2. Training mode records and replays a dummy assist; shows frame data for assists and team hyper. Ties to the sf-training-mode idea.

## Progress

- 2026-11-29: model slice done in `src/game/app/training-panel-model.ts` (clip slot: record, stop, clear, text, playback fallback). Open: panel rows and wiring to `ClipRecorder`, assist frame data, team hyper readout.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: assist frame data and team hyper readout (blocked-by mvc-variable-assist).
