---
date: 2026-12-29
report: "A fight that opened while the window was out of focus (an online match found, a rematch) played its music and hit sounds in the background"
cause: "The sound is held on the window's blur event, and a battle created after the focus is already gone never gets one; the battle now holds its audio context until the focus comes (idea [fight-sound-unfocused-start-1229](../../ideas/done/fight-sound-unfocused-start-1229.md))"
test: "`src/game/scenes/arena-audio-unfocused.test.ts`"
screenshot: "none"
---

Found by a probe test (not owner-reported).
