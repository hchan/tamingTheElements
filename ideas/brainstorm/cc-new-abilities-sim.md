---
status: idea
added: 2026-11-29
priority: medium
---

# New crowd-control abilities (sim, Arcade): daze/gust, freeze/soak, root/entomb, blind

Sim half of [crowd-control-animations](../done/crowd-control-animations.md). Needs `src/core` statuses (ids 21+), duration, cooldown, counter, cleanse interaction and diminishing returns (ccWard) so nobody is chain-locked; coordinate with hot-dot-abilities and backline-support-abilities. Queues behind other sim work (one sim agent at a time; no sim brief while a night is NOT PUSHED). Use the add-ability skill.

## Progress (2026-12-10)

Root built dark ([cc-root-status-slice](../done/cc-root-status-slice.md)): `CcKind.rooted` (5) through `applyCc`, reusing the Snag lock (`rootUntil`, so walk/Dash/Charge are blocked, Cleanse and expiry already work), DR bucket `CcBucket.root`, `CC_ROOT_TICKS` 40, no hero applier, no new status id or event. Blind built dark ([cc-blind-status-slice](../done/cc-blind-status-slice.md)): `CcKind.blinded` (6), `StatusId.blinded` 23, bucket `CcBucket.blind`, `CC_BLIND_TICKS` 60, a single aimed shot turned `CC_BLIND_DIR_OFFSET` Dir8 step. Freeze built dark ([cc-freeze-status-slice](../done/cc-freeze-status-slice.md)): `CcKind.frozen` (7), `StatusId.frozen` 24, bucket `CcBucket.freeze`, `CC_FREEZE_TICKS` 30, a hard hold the next hit breaks for `CC_FREEZE_BREAK_PM` 1500. Gust built dark ([cc-gust-status-slice](../done/cc-gust-status-slice.md)): `CcKind.gusted` (8), no status (a one-shot push), bucket `CcBucket.gust`, `CC_GUST_TICKS` 10, `CC_GUST_PUSH_PX` 120 along the Dir8 away from the source, clamped to the arena. Remaining: none.
