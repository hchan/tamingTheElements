---
status: done
priority: low
added: 2026-12-10
---

# Training assist frame row

Done 2026-12-10: `setAssistFrameData` on the training panel (`src/game/app/training-panel-view.ts`) renders a labelled "Assist" frame-data row (`data-row=frameDataAssist`), hidden while the data is undefined (ASSIST_ENABLED false). Parent: [mvc-training-mode-assists](../in-progress/mvc-training-mode-assists.md). Open: wiring the live hero into `attachViewProbes` (needs the player's hero id from the view), team hyper readout. No sim change.
