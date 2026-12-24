---
date: 2026-12-23
report: "PC gate red: tests/repo/pool-claim-launched.test.ts expected exit 19 but got 0"
cause: "The test relied on the host's live load1 and wall-clock time inside the 30 s low-load pacing gap; a slow PC run outlasted it (idea [pool-claim-launched-pacing-red-1223](../../ideas/done/pool-claim-launched-pacing-red-1223.md))"
test: "`tests/repo/pool-claim-launched.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
