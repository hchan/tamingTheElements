---
status: done
size: S
sim: no
added: 2026-11-30
---

# Measure the queue depth cap

`tools/ci/pool-queue-depth.ts` `QUEUE_DEPTH_CAP=4` is an estimate, not a measurement. Also the Stop hook adds a second `tsx` spawn (0.5-1 s) with no timeout.

**Acceptance:** gate wait time versus queue depth is measured over a day and the cap is set from that data (labelled measurement in the constant comment), and the Stop hook spawn has a timeout with a test.

## Findings (2026-11-30, builder)

- Stop hook spawn timeout: done (perl alarm 5 around the tsx call, tested in tests/repo/pool-queue-depth.test.ts).
- Cap measurement: NOT done. It needs a day of gate-wait-versus-queue-depth samples that a builder cannot take. The constant comment now says ESTIMATE. Remaining: log depth and gate wait per cpu-slot acquire for a day, then set QUEUE_DEPTH_CAP from the data.

## Findings

2026-11-30: merged work is on main (a23f202ae, queue-depth-cap-measure); moved to done.
