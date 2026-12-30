---
date: 2026-12-30
report: "Found by a bug hunt: on a slow line the round result could be shown and spoken as \"round 0\""
cause: "The lazy round views took the round number only when they loaded during the intro ([idea](../../ideas/done/late-round-views-round-number-1230.md))"
test: "src/game/hud/round-announcer-late-load.test.ts"
screenshot: "none"
---

One defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
