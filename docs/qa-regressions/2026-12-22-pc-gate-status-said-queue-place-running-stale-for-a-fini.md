---
date: 2026-12-22
report: "`pc:gate status` said \"queue place running (stale)\" for a job that finished red hours earlier"
cause: "The stored queue place was printed for any status; a final red or pass status now prints `done (<state>, collected <time>)` (idea [pc-gate-status-stale-place-1222](../../ideas/done/pc-gate-status-stale-place-1222.md))"
test: "`tests/repo/pc-gate-status.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
