---
status: in-progress
added: 2026-11-27
---

# Merge backlog: tools function splits (5 branches)

Finished one-commit refactor branches under tools/ (asset bake and sim tools), not yet on main. All queued. None touch src/core, goldens or shared files; none are duplicates. Bake-rig splits (misc12, tools12, tools13) touch sibling bake-rig-*.ts files, so merge them in sequence and re-run the bake tests.

| Branch | Commit | What | Queued | Shared/core | Dup |
|---|---|---|---|---|---|
| wt-long-misc12 | 22e7c8b3 | bake-rig-smooth renderSmooth helpers | queued | no | no |
| wt-long-tools12 | dc71f2b1 | bake-rig-resolve: mergeChain, checkSkin | queued | no | no |
| wt-long-tools13 | bffc1c2c | bake-rig-schema parseRig helpers | queued | no | no |
| wt-long-simtools | 18e41618 | sim/fun-metrics tallyCount, damageShares | queued | no | no |
| wt-long-simtools2 | daa29bb1 | sim/run-match-sim buildSetup, tallyEvents | queued | no | no |

## Findings (2026-11-28)

Checked each branch against main. None of the 5 commits is an ancestor of main, but cherry-picking `22e7c8b3` (smooth), `18e41618` (fun-metrics) and `daa29bb1` (run-match-sim) each conflicts: main already carries a different split of the same functions (merge-backlog-sweep, long-tools5, idea-b10).

- tools12 (`bake-rig-resolve`): `mergeChain` and `checkSkin` already exist on main. Superseded.
- tools13 (`bake-rig-schema`): `parseRig` split landed via "Merge wt-long-tools13 (merge-backlog-sweep)". Superseded.
- simtools2 (`run-match-sim`): `buildSetup` already on main (runMatch split, long-tools5). `tallyEvents` not checked; conflicts.
- simtools (`fun-metrics`): main has `countTrapTrigger` and `summariseDamage` instead of `tallyCount`/`damageShares`. Conflicts.
- misc12 (`bake-rig-smooth`): conflicts; main's `renderSmooth` is still 130+ lines, so this split may still be worth redoing by hand.

## Next step

Do not merge the 5 branches. Re-do the `renderSmooth` split (makeMatrices, partVerts, boxFilter) on current main as a fresh slice, then delete the stale `wt-long-*` branches for this idea.
