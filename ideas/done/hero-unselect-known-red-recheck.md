---
status: done
added: 2026-11-29
sim: no
size: S
---

# Recheck the hero-unselect known-red record

Hero-unselect was recorded red at 1280x720 (see `hero-unselect-red` in in-progress and `hero-unselect-1280-clip-red-not-reproduced` in done, which could not reproduce it). Rerun the spec several times on the PC via the router (before-and-after style, 5 or more repeats) against current main. If it stays green, remove its entry from `tools/ci/known-red.json` and close the in-progress idea; if red, record the measured cause. Bundle with any other known-red rechecks (known-red.json is shared).

## Findings (2026-11-29)

5/5 green on the PC (see hero-unselect-red.md). known-red.json never contained a hero-unselect entry; no change to it. Done.
