---
date: 2026-12-29
report: "The victory or defeat sound went on playing after the tab was left, or after muting"
cause: "It plays on the page-long audio context, which only dropped new sounds on blur and did not hear the battle's mute (idea [match-end-sound-blur-mute-1229](../../ideas/done/match-end-sound-blur-mute-1229.md))"
test: "`src/game/audio/sound-truth.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported).
