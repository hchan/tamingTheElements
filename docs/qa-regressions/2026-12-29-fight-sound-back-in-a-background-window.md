---
date: 2026-12-29
report: "A fight's sound came back when its tab was shown again while another app had the focus"
cause: "Phaser resumes the sound of a tab shown again whether or not the window has the focus (idea [fight-sound-shown-unfocused-1229](../../ideas/done/fight-sound-shown-unfocused-1229.md))"
test: "`src/game/scenes/arena-audio-shown-unfocused.dom.test.ts`"
screenshot: "none"
---

Found by a focus-loss hunt (not owner-reported).
