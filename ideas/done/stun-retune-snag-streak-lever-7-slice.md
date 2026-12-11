---
status: done
priority: low
added: 2026-12-08
---
# Stun retune lever 7: shorter super stun (NO-GO, parked)

Goal: scale the stun a super hit applies by SHORT_SUPER_STUN_PM (700 per mille) behind SHORT_SUPER_STUN_ENABLED (default false), via `superStunTicks` next to `hitStunTicks` in src/core/sim/systems/arcade/stun.ts. Flag off is byte-identical (no SIM_VERSION bump). Pin and scaling tests in stun-hit.test.ts; pin fails when the default is flipped.

Measured with the flag forced on (`tools/sim/control-streaks.mts 24 120 1`): longest game streak with a Snag root 124 at level 3 (main 119) and 118 at level 5 (main 110); target about 96. Both worse, so NO-GO and the balance runs were skipped. Parked, no retune.
