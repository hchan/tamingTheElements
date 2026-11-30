---
status: done
size: S
added: 2026-11-30
sim: no
---

# terrain-chips-water screenshot cost

The water spec failed once in 3 repeats on the PC with a 60 s timeout stuck in `page.screenshot` inside `wall()` (spec line ~75). Take artifact screenshots only when `SHOT_DIR` is set, keep every assertion. See `terrain-chips-water-spec-red-recheck.md` and its note on branch `terrain-chips-water-recheck-2`.

Closed 2026-11-30: merged as 8e2fcdd99 (Merge terrain chips water screenshot helper); the spec change landed. The spec stays red from rAF starvation, tracked in terrain-chips-water-raf-starve.md.
