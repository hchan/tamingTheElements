---
status: done
added: 2026-12-01
sim: no
size: M
blocked-by: pc-gate-priority-lane
---

# PC gate never cancels a running job

blocked-by: pc-gate-priority-lane

## Problem
The cancel path in `tools/ci/pc-gate.ts` (about lines 340-380) and `pc-gate-logic.ts:98` cancel a job 60 min after submit even while it is running, so a slow but healthy gate:commit is thrown away. The owner wants at most one PC gate:commit per clock hour, a missed hour caught up by the next and never two, so killing a running job also wastes the hour.

## Proposed change
- Cancel only a job that is still queued/polling; a running job is left alone until 120 min after submit.
- 60 s timeout per PC call in `tools/ci/pc-gate-real.ts:77-80`.
- Tick lock TTL 30 -> 10 min (`pc-gate.ts:37`).
- ISO timestamps on tick log lines (`pc-gate.ts:473-476`).

## Test
Fake job in state running at 61 min after submit gets no cancel; the same job queued at 61 min is cancelled; at 121 min running is cancelled. A fake call that hangs past 60 s is aborted.
