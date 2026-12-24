---
date: 2026-12-23
report: "PC gate red: pool-claim-launched expected exit 19, got 0, with 'clock stepped back 7 s during test'"
cause: "pacingVerdict dropped claims with a negative age, so a wall clock stepping back after the first claim disabled pacing (idea [pool-pacing-clock-skew-red-1223](../../ideas/done/pool-pacing-clock-skew-red-1223.md))"
test: "`tests/repo/pool-pacing-future-claim.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
