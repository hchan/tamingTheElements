---
date: 2026-12-23
report: "`balance.ts --record --out <path>` overwrote the committed baselines in tests/fixtures/balance/"
cause: "The record branch wrote to the baseline path and ignored `--out`, honoured only by compare (idea [balance-record-out-flag-1223](../../ideas/done/balance-record-out-flag-1223.md))"
test: "`tests/repo/balance-record-out-flag.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
