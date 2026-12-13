---
status: done
added: 2026-12-12
priority: medium
---

# Three unrecorded reds in the full e2e on 188d24d

The full e2e on the PC for main 188d24d (job 20261212-174613-full-5931eb, 1 attempt, no retry) failed three specs that are not in `tools/ci/known-red.json` and have no idea file. Measured, not diagnosed; none was rerun on a later main.

1. `training-panel.spec.ts:89` "Training Ghost row walks the saved replays once a replay is saved": expected `Ghost: Newest (2026-12-01) P1`, received `Ghost: Newest (2026‑12‑01) P1`. The received hyphens look like U+2011 non-breaking hyphens, so the date formatter (or the PC's ICU) differs from the spec's ASCII hyphen. Suspect a locale or formatter difference; compare on the PC and the Mac-free unit path.
2. `trap-art.spec.ts:14` "World Tour fight shows the lead hero traps as ground decals": decal count expected above 0, received 0. Trap rules changed since (Ash Maw go-live, SIM_VERSION 162), so check whether the lead hero in that fight still places a trap, or the decal painter latch.
3. `victory-still.spec.ts:39` "brazgor loses the match: its KO still replaces the portrait on the results screen": expected an empty array, received 7 entries (the spec's own list; read the artifact for which).

Next: rerun each spec 3 times on current main through the e2e router (PC only); fix the ones that fail every time, record flaky ones in known-red.json with the message, and drop the ones that pass. No `waitForTimeout`.

## Outcome (full-e2e-reds-1212, 2026-12-12, PC, 3 runs each on main 85afd61)

1. `training-panel.spec.ts:89`: failed 3 of 3. Cause: the Ghost label uses U+2011 hyphens since 00c5bfef0; the spec still had ASCII. Fixed in the spec (also added the `drillCycle|Next drill` row to the row-list spec at line 10). After fix 3 of 3 green.
2. `trap-art.spec.ts:14`: failed 3 of 3. Cause: Ember Moth go-live (SIM_VERSION 156) made Fiara's slot-3 a flutter, not a trap, so the lead hero laid no trap. Spec now leads with Curomo (Fiara hero 3). After fix 3 of 3 green. Same file: the sindarosa kind row expected 1 but the Ash Maw is a Spike variant (kind 3); fixed, 3 of 3 green.
3. `victory-still.spec.ts:39` brazgor: passed 3 of 3, nothing to change (the 7 entries were network noise like the quarrak ERR_NETWORK_CHANGED seen once).

Follow-up: training-panel-keys-display-below-first-screen.
