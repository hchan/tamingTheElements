---
date: 2026-12-29
report: "Online, the game often said Healed, chimed and pulsed green when nobody had healed"
cause: "The heal watch compares health with the last frame, and a rollback that takes back a predicted hit gives the health back (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/fx/heal-fx.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
