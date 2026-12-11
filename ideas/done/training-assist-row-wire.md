---
status: done
added: 2026-12-10
sim: no | size: small
priority: medium
---

# Wire the Assist row into the training panel

`assistRowFor(pick, rules?)` in `src/game/app/training.ts` returns `assistFrameData(pick.partner)` (undefined without a partner) and the page calls `panel.setAssistFrameData` once after the session starts, using `DEFAULT_PICK`. Tests in `src/game/app/training.dom.test.ts`: real rules hide the row; assists on with a partner show "Assist: ...". Parent: mvc-training-mode-assists (team hyper row still open).
