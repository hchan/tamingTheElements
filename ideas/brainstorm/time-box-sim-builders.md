---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: S
---

# time-box-sim-builders

**Goal:** Time-box sim builders (src/core, goldens, baselines): a wall-clock limit after which the claim is flagged and reported.

**Why:** The single sim claim blocks every other sim brief; a slow builder holds it for hours.

**Acceptance:** The limit is a named constant imported by tests; coord:show flags a sim claim past the limit; exit 12 message shows the holder age.
