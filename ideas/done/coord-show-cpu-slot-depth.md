---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# coord:show prints cpu-slot queue depth and holders

Problem: refill decisions guess at gate load; the cpu-slot queue is invisible in coord:show.
Change: print queue depth and the holder slugs and ages from the cpu-slot state, so refills cite a measured number.
Files: tools/ci/coord-show.ts, the cpu-slot state reader, their test.
