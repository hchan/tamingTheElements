---
status: idea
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

## Next step
All 5: merge via merge:queue.
