---
date: 2026-12-31
report: "A fight that opened in a window out of focus (online match found, rematch) played its sound anyway"
cause: "Phaser resumes a suspended context on every game step unless it saw a blur, undoing the fight's hold ([idea](../../ideas/done/fight-sound-unfocused-steps-1231.md))"
test: "src/game/scenes/arena-audio-unfocused-steps.dom.test.ts"
screenshot: "none"
---
Found by a probe (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
