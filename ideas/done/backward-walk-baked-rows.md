---
status: done
sim: no (rig/bake, atlas manifest) | size: large | blocked-by: none (Phase 1 shipped)
added: 2026-11-15
---
# Baked backward-walk rows (Phase 2 of backward-walk-animation)

Phase 1 plays the existing walk row reversed plus a per-hero procedural gait. Phase 2: bake a dedicated "walk-back" row per hero in the rigs (retreating guard posture, no mirrored stride) and select it in the pose layer when `back > 0.5`. Needs the rig/bake pipeline, atlas manifest and size-budget changes, so it is a separate work package.

## Progress 2026-11-28 (non-sim slice)

- Already landed earlier (WP1, 79d8c893c): `walkBack` in `sheet-spec.ts` ACTIONS (last row block, E only), `FRAME_TIMING` loop, pose-layer selection with Phase 1 fallback.
- Done now: `tools/assets/bake-rig-sub.ts` LOOPING now includes `walkBack` (the rig baker would have held the last key instead of looping the row); `tests/repo/bake-rig-looping.test.ts` pins LOOPING to the runtime loop flags.
- Remaining (art, needs art-director approval): author `walkBack` curves per hero rig (rig JSON `actions.walkBack`, E dir only), bake, regenerate sheets/atlas manifest. The python portrait-rig body plans (`body_plans/common.py` FRAMES/LOOPING) have no walkBack yet; adding it there needs the tests in `test_plan_*` extended.
