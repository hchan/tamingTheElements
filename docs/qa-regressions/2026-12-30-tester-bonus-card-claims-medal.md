---
date: 2026-12-30
report: "The Bonus result card of a cheated run showed a medal as earned though it was not stored"
cause: "The store was swapped for a no-op writer, so the grant still reported success; the bar was also decided when the stage opened ([idea](../../ideas/done/tester-bonus-card-not-saved-1230.md))"
test: "src/game/app/tester-cheated-runs.dom.test.ts"
screenshot: "none"
---
One defect found by review (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
