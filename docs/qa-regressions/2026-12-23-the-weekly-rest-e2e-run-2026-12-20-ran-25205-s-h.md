---
date: 2026-12-23
report: "The weekly rest e2e run (2026-12-20) ran 25205 s, hit the 7 h wall-clock cap and the whole week counted as not-run"
cause: "timeout(1) killed the job before Playwright wrote results.json; nothing stopped the run gracefully below the cap (idea [weekly-rest-tier-exceeds-7h-cap-1223](../../ideas/done/weekly-rest-tier-exceeds-7h-cap-1223.md))"
test: "`tests/repo/weekly-rest-soft-deadline.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
