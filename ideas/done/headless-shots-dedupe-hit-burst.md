---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Dedupe headless hit-burst shots spec

`tests/e2e/headless-hit-burst-shots.spec.ts` overlaps the shots in `tests/e2e/headless-fixed-tick-shots.spec.ts`. Compare the two and merge them, or delete the duplicate.

Done 2026-11-29: spec deleted. headless-fixed-tick-shots.spec.ts already covers the super hit (streak fan with pixel counts, hit-stop, shake on/off) with real assertions and a camera settle; the deleted spec only added a light hit (red: gap 140 px too far) and timed frames with no assertions beyond "the blow landed". Light-hit coverage is not carried over.
