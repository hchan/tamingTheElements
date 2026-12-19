---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests in tests/repo, batch A

Pinned exact values (measured twice) in:
- tests/repo/arcade-moves-coverage.test.ts (first super tick 11784, 7 meter-build events, Morblass trap plant/placed/armed = 1/1/1; mutation: trap.ts armed emit off by one)
- tests/repo/fun-metrics.test.ts (hits 120, supers 7, super damage 980.87, 2v2 ticks 6378; mutation: supers counted twice)
- tests/repo/run-match-sim.test.ts (damageBySide.a 110, ability total 1127.679; mutation: side damage off by one)
- tests/repo/slo-logic.test.ts (16 gate misses, rest missed 1; mutation: slot first hour shifted)

Skipped on purpose: nightly-e2e-helpers (counts of e2e specs, free RAM/disk are environment values), touched-specs (counts depend on touched-specs.json and e2e-durations.json content), the 53-row mechanics `toBeGreaterThan(0)` table in arcade-moves-coverage (sim-balance sensitive), slo-logic `fx.queued.length` (self-set fixture).

Still-weak files:
- tests/repo/nightly-e2e-helpers.test.ts
- tests/repo/touched-specs.test.ts
