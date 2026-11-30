---
status: done
added: 2026-11-27
---

# Merge backlog: tools refactors (long-tools4/7/14)

Finished, unmerged one-commit pure refactors under tools/.

None touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md) unless noted. None are duplicates unless noted.

## Branches (branch, sha, chain, what)
- wt-long-tools14 d02e2418, queued: split runCommit in tools/ci/gate.ts into step runner and report helpers.
- wt-long-tools4 612bef2c, queued: split reduceFunMetrics in tools/sim/fun-metrics.ts (countTrapTriggered, damageSpread).
- wt-long-tools7 a65e2353, UNQUEUED: split packSheets in tools/assets/pack-sheets.ts (groupSources, decodeRows).

## Flags
- src/core/goldens/shared files: no. Duplicate: no.

## Next step
- tools14, tools4: merge via merge:queue (already queued; gate.ts is a risk-adjacent CI file, run gate:commit first).
- tools7: enqueue, then merge via merge:queue.

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-tools4(1) wt-long-tools7(1).

Done (2026-11-30): both refactors were already on main (2b8ed644a long-tools2; 826f8c991 collectSources/decodeRows). Added tests/repo/pack-sheets-helpers.test.ts and exported the helpers. wt-long-tools4/7 are obsolete.
