---
date: 2026-12-29
report: "After starting a new save from the newGame address, the old save's keys, size and high contrast stayed until a reload, and the export note left out some choices that stay on the device"
cause: "Only import and Start a new save applied the save's choices; the note was not kept up with later device-only settings (idea [new-game-applies-its-own-choices-1229](../../ideas/done/new-game-applies-its-own-choices-1229.md))"
test: "`src/game/app/new-game-applies-save.dom.test.ts`, `src/ui/screens/settings-export.dom.test.ts`"
screenshot: "none"
---

Found by probing (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
