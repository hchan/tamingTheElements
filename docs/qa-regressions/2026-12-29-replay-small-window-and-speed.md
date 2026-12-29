---
date: 2026-12-29
report: "In a Replay Viewer window 500 px high or less (200% zoom) the arena shrank to 228x128 at 640x360 and \"Inputs: on\" showed no input lists; a replay speed was lost on Restart and ignored once the replay had finished"
cause: "The scrolling bar could take all but 128 px of a short window and clipped the input lists that hung above it, and each playback started at 1x (idea [replay-viewer-small-window-1229](../../ideas/done/replay-viewer-small-window-1229.md))"
test: "`src/game/app/replay-viewer-fit.dom.test.ts`, `src/game/app/replay-viewer.dom.test.ts`"
screenshot: "none"
---

One defect found by a browser check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
