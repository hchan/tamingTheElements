---
date: 2026-12-29
report: "Online, the cast sound of a move sometimes played twice"
cause: "The cast was remembered by its exact ready tick, which a rollback moves by a few ticks (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/audio/cast-sounds.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
