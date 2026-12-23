---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Cut the per-call rAF cost of the arcade-tag e2e helper

Owner goal: full e2e at most 30 min. `tag()` in tests/e2e/support/arcade-tag.ts waits two animation frames (about 0.5-1 s under SwiftShader) before every read. It is the main remaining cost of arcade-tag.spec.ts and arcade-tag-rest.spec.ts. Only the helper changes; the specs are owned by queued branches.

## Outcome

`tag()` now does one rAF and one page round trip (was `frames()` = two rAFs, then a second evaluate). Only tests/e2e/support/arcade-tag.ts changed; `liveLog` keeps its frame wait (the announcer releases lines on a rendered frame) and `step`/`live`/`focusedId` never waited. Both importers (arcade-tag.spec.ts, arcade-tag-rest.spec.ts) read the rendered tag view, so one frame stays.

Measured on the PC, same 8 tests: before job `20261223-091444-short-13fdb8` 1m41s (test sum 92.7 s); after job `20261223-091744-short-454d8b` 1m30s (test sum 82.5 s), 8 passed both. Per-test noise is about 2-3 s (the 2v2 two-rounds test went 17.7 s to 21.0 s, the others fell 1-3 s).
