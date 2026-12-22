---
status: done
class: bug
added: 2026-12-21
priority: high
size: S
sim: no
---

# nightly:diagnose says "fine" for a new-red night that was not pushed while main is 211 ahead

Seen two nights running (dev.tte.nightly-diagnose.log): the 05:00 push slot wrote a `pushed:false` status ("no fresh target: tonight's full run had new reds and the last green full run is already contained in origin/main"), main was 211 commits ahead of origin/main, yet `nightly:diagnose` exited 0 "night is fine".

## Cause

The 02:00 slot pushed an older green sha, so origin/main's reflog moved at 02:23. `diagnose` treats "origin/main moved at or after the 02:00 slot" as proof the night pushed (`originMovedTonight`), which masked the later 05:00 `pushed:false` status even though main (the tip) was still ahead.

## Fix

`originMovedTonight` no longer counts when a `pushed:false` status with blockers or untested local commits finished after the origin move and main is still ahead (`nothingToPush` unset). Main not ahead stays fine; a push after the refusal stays fine. tools/ci/nightly-diagnose.ts.

## Outcome

Pinned by `tests/repo/nightly-diagnose-new-red-not-pushed.test.ts` (failed on the old code: needsFix false). The older test in `tests/repo/nightly-diagnose.test.ts` now states its "pushed" case with nothing left ahead.
