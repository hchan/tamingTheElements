---
date: 2026-12-23
report: "Nightly e2e online-result 'Opponent gone after the stall timeout' failed 3 of the last 4 runs: relay peer-gone expected 1, received 0"
cause: "both pages stalled and sent a no-winner RESULT before page a closed, so the relay finished the match and sweep() emits nothing for a non-live record; the spec expected peer-gone anyway (idea [online-peer-gone-sweep-race-1223](../../ideas/done/online-peer-gone-sweep-race-1223.md))"
test: "`tests/repo/online-peer-gone-sweep.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
