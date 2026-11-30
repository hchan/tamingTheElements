---
status: idea
size: S
sim: no
added: 2026-11-30
---

# Measure the queue depth cap

`tools/ci/pool-queue-depth.ts` `QUEUE_DEPTH_CAP=4` is an estimate, not a measurement. Also the Stop hook adds a second `tsx` spawn (0.5-1 s) with no timeout.

**Acceptance:** gate wait time versus queue depth is measured over a day and the cap is set from that data (labelled measurement in the constant comment), and the Stop hook spawn has a timeout with a test.
