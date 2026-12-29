---
date: 2026-12-29
report: "The ready-again chime played early, or not at all, once a match had built up hit-stops and super freezes"
cause: "The ready ticks are on the game clock, but the chime compared them with the view tick, which also counts frozen ticks (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/audio/cast-sounds.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); it happens offline too. The table in docs/QA-REGRESSIONS.md is generated from these files.

Since the fix only a cooldown of 2 s or more chimes (`READY_MIN_COOLDOWN_TICKS`): without a limit the chimes came to 2.32 a second over both screens of each measured match, with it 0.54.
