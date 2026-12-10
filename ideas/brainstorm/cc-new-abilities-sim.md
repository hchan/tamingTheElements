---
status: idea
added: 2026-11-29
priority: medium
---

# New crowd-control abilities (sim, Arcade): daze/gust, freeze/soak, root/entomb, blind

Sim half of [crowd-control-animations](../done/crowd-control-animations.md). Needs `src/core` statuses (ids 21+), duration, cooldown, counter, cleanse interaction and diminishing returns (ccWard) so nobody is chain-locked; coordinate with hot-dot-abilities and backline-support-abilities. Queues behind other sim work (one sim agent at a time; no sim brief while a night is NOT PUSHED). Use the add-ability skill.

## Progress (2026-12-10)

Root built dark ([cc-root-status-slice](../done/cc-root-status-slice.md)): `CcKind.rooted` (5) through `applyCc`, reusing the Snag lock (`rootUntil`, so walk/Dash/Charge are blocked, Cleanse and expiry already work), DR bucket `CcBucket.root`, `CC_ROOT_TICKS` 40, no hero applier, no new status id or event. Remaining: blind, freeze/soak, gust.
