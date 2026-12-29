---
date: 2026-12-29
report: "After a hero facing left was knocked out, a later shot could fade out drawn backwards"
cause: "The KO fall and the shot fade-outs share a pool of images; a shot fade reset texture, origin and visibility but not the mirroring the fall set (idea [hud-pictures-left-between-rounds-1229](../../ideas/done/hud-pictures-left-between-rounds-1229.md))"
test: "`src/game/views/pose-ghosts.test.ts`"
screenshot: "none"
---

One defect found by review of pooled pictures (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
