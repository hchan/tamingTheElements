---
status: done
priority: low
added: 2026-12-08
---

# Freeze rider on an ability (dark)

Slice B of [archon-freeze-heal-remove](../brainstorm/archon-freeze-heal-remove.md), dark. One `CC_RIDERS` row in `src/core/data/arcade.ts`: a landed, unguarded, non-super Kelp Lash hit (water melee whip, not an ice rider, so no overlap with the iced rows) applies `CcKind.frozen` for `CC_FREEZE_TICKS`, only while `withCrowdControl` and the new `FREEZE_RIDER_ENABLED` (default false) are both on. `cc.ts` and `observation.ts` skip the row when the flag is off, so the state hash is unchanged. The second freeze is halved by the existing freeze ward. No SIM_VERSION bump, goldens untouched. Test: `tests/repo/cc-freeze-rider.test.ts` (vi.mock-free module reload; mutation: dropping the gate in cc.ts fails the flag-off test). Parent: [cc-freeze-status-slice](cc-freeze-status-slice.md).
