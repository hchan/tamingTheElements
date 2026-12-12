---
status: idea
added: 2026-12-12
priority: medium
---

# Three unrecorded reds in the full e2e on 188d24d

The full e2e on the PC for main 188d24d (job 20261212-174613-full-5931eb, 1 attempt, no retry) failed three specs that are not in `tools/ci/known-red.json` and have no idea file. Measured, not diagnosed; none was rerun on a later main.

1. `training-panel.spec.ts:89` "Training Ghost row walks the saved replays once a replay is saved": expected `Ghost: Newest (2026-12-01) P1`, received `Ghost: Newest (2026‑12‑01) P1`. The received hyphens look like U+2011 non-breaking hyphens, so the date formatter (or the PC's ICU) differs from the spec's ASCII hyphen. Suspect a locale or formatter difference; compare on the PC and the Mac-free unit path.
2. `trap-art.spec.ts:14` "World Tour fight shows the lead hero traps as ground decals": decal count expected above 0, received 0. Trap rules changed since (Ash Maw go-live, SIM_VERSION 162), so check whether the lead hero in that fight still places a trap, or the decal painter latch.
3. `victory-still.spec.ts:39` "brazgor loses the match: its KO still replaces the portrait on the results screen": expected an empty array, received 7 entries (the spec's own list; read the artifact for which).

Next: rerun each spec 3 times on current main through the e2e router (PC only); fix the ones that fail every time, record flaky ones in known-red.json with the message, and drop the ones that pass. No `waitForTimeout`.
