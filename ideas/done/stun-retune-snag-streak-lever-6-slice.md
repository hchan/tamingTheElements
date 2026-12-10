---
status: done
priority: low
added: 2026-12-08
size: S
sim: yes
---
# Stun retune lever 6: Snag root ends on first hit (parked, NO-GO)

Added default-off `SNAG_ROOT_BREAKS_ON_HIT_ENABLED` (src/core/data/arcade-traps.ts), `breakRootOnHit` (arcade/snag.ts) called from the Arcade hit path (arcade/hit.ts) for a non-guarded hit that is not the Snag throw's own hit. Flag off is byte-identical (no SIM_VERSION bump). Tests in stun-hit.test.ts (flag-off pin fails when the default is flipped to true).

Measured with the flag forced on (`tools/sim/control-streaks.mts 24 120 1`): level 3 longest Snag streak 120 game ticks (main 119), level 5 110 (main 110); target about 96 missed. NO-GO: parked, no retune; arcade 1v1/2v2 balance runs skipped since the streak gate failed. The streaks still run long because stun, not the root, carries them.
