---
status: done
sim: no
size: S
added: 2026-12-08
---

# Registry keys use banner-lanes constants

banner-lanes.ts exports CUT_KEY, BANNER_KEY and cutUp(), but shock-view.ts, cut-numbers.ts and round-view.ts typed the raw
'tte.cut' / 'tte.banner' strings (shock-view had a private copy of cutUp). Switch them to the shared constants and helper.
Acceptance: grep for the raw strings in those 3 files finds only comments; existing tests pass.
