---
date: 2026-12-29
report: "Online, the Fire Heal, Snag and other cast effects and words were sometimes shown twice"
cause: "Each view read a rise of the ready tick as a cast, and a rollback that moves a cast by a few ticks raises it again (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/fx/ability-aura-view.cast.test.ts`, `src/game/fx/sting-fx-mount.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
