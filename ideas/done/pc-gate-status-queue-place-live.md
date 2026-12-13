---
status: done
added: 2026-12-13
sim: no
size: S
---
# pc:gate status: queue place live, not the stored submit-time value

`queuePlace` was set once at submit and printed as is, so a queued job read "running". Status now asks the queue (`ahead`) at print time: `queued N` or `running`; with no live reading the stored value is printed marked `(stale)`.

## Findings

Added optional `ahead` to GateQueue (pc-gate-real.ts, 2 lines) to get a number; tests in tests/repo/pc-gate-status.test.ts.
