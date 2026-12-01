---
status: done
added: 2026-12-01
---

# pc:probe detail call times out too early under PC load

`pnpm pc:probe` printed "PC busy (detail): detail unavailable (lanes and GPU unknown)" and `pc:gate status` said "PC probe timed out", while
`pnpm gpu:status` answered in about 12 s at PC load about 60. The detail phase (bash start, lane locks, disk read) had a 20 s budget
(`PROBE_DETAIL_MS` in tools/ci/pc-probe.ts), too tight for a loaded PC.

## Findings

Fix: `PROBE_DETAIL_MS` is now 40 s, with env override `TTE_PC_PROBE_DETAIL_MS` (`detailBudgetMs`). The reach phase, the cache TTL and the
down/detail-unavailable short TTL (`DOWN_TTL_SEC`) are unchanged. Not done: reusing the gpu:status reply (a separate call with a different payload;
lanes come from the probe script). Test: tests/repo/pc-probe.test.ts "a slow but answering detail script".
