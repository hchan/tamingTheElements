---
date: 2026-12-29
report: "The ready-again chime was sometimes silent, mostly online"
cause: "A ready tick that shifted and was already over when first seen was taken as already chimed (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/audio/cast-sounds.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.

Since the fix only a cooldown of 2 s or more chimes (`READY_MIN_COOLDOWN_TICKS`): without a limit the chimes came to 2.32 a second over both screens of each measured match, with it 0.54.
