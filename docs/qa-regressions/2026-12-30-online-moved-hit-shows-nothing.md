---
date: 2026-12-30
report: "Online, a hit or parry a rollback gave to another hero showed no effect on that hero"
cause: "The effect deduper keyed on the event id alone, so the corrected event read as a repeat ([idea](../../ideas/done/online-moved-hit-shows-1230.md))"
test: "src/game/fx/late-events.test.ts"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
