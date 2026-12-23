---
status: idea
added: 2026-12-23
priority: low
---
# Delayed hyper banner minors

Three minors from the TEAM HYPER counter work:

- The counter has no lane-wait for round banners (it can draw while a round banner is up); decide whether it should wait for the banner lane.
- The arena fx probe gained a `banner` field; keep it documented (docs/TESTING.md or the probe's doc comment).
- The counter clock starts only after the cut-in clears, so it shows about 1.4 s after the cut-in ends; decide whether that is the intended feel.

Related: [delayed-hyper-s5-counter-view-1220](../done/delayed-hyper-s5-counter-view-1220.md).
