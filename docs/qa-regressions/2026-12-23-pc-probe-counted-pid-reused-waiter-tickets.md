---
date: 2026-12-23
report: "pc:probe reported a Mac waiter that had been waiting for 551.6 h"
cause: "a cpu-wait ticket's pid was reused by an unrelated process after a reboot, so pidAlive was true (idea [pc-probe-stale-waiter-pid-reuse-1223](../../ideas/done/pc-probe-stale-waiter-pid-reuse-1223.md))"
test: "`tests/repo/pc-probe-stale-waiter.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
