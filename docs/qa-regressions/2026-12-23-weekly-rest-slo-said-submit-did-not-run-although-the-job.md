---
date: 2026-12-23
report: "Weekly rest SLO showed \"submit did not run: router exit 124\" although the job was submitted"
cause: "The 7 h cap killed a submitted job and the collector recorded not-run with its rawId; restFinding worded every rest not-run as submit did not run (idea [weekly-rest-slo-misrecord-1223](../../ideas/done/weekly-rest-slo-misrecord-1223.md))"
test: "`tests/repo/slo-logic.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
