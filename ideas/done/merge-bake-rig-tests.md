---
status: done
added: 2026-11-27
---

# Merge: bake-rig test branches

Four finished test-only branches for tools/ bake-rig helpers; overlap partially, all additive.

All branches are 1 commit ahead of main, test-only, none touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md).

| Branch | Sha | Queued | What | Duplicate |
|---|---|---|---|---|
| wt-gap-tools5 | ceb15fbb | no (unqueued) | bake-rig affine math and sub sampling tests | no |
| wt-gap-tools7 | 80554979 | yes | parseRig and resolveRig error-path tests | partial: parseRig invalid JSON/unknown keys also in tools14, extends cycle also in tools16 |
| wt-gap-tools14 | 22165173 | yes | parseRig schema tests | partial with tools7 |
| wt-gap-tools16 | 0324778a | yes | expandAction and resolveRig tests | partial with tools7 |

Next step: merge via merge:queue (tools7, 14, 16 already in a chain; tools5 needs queueing). Overlapping cases are cheap; if the owner wants less redundancy, trim tools14's duplicated cases after merge, no drop needed.

Shipped: cherry-picked gap-tools5, 7, 14, 16 bake-rig test files into tests/repo (4 files, all cases kept, overlap not trimmed).
