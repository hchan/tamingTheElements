---
status: done
added: 2026-12-17
priority: low
---

# Weak assertions in src/core sim, rules and root tests (1217)

Replaced `toBeGreaterThan(0)` with measured values (two identical runs) in clock, view, view-assist, view-chime, view-trap-moments,
systems/melee, projectile (toBeCloseTo, float 33.44), status, swap-allowed. Mutation proof: each pin was first run as a -999 sentinel and failed
with the received value, so every pin can fail; no per-file production mutation was made (test files only).

Left on purpose: `SIM_VERSION > 0` in index.test.ts (changes every sim bump), data-table size checks in rules/damage, objectives, progression
(content changes them), `GARRISON_COMPARATORS` sign checks (sign is the contract), sim-property-invariants (property tests), arcade-numbers
(data), roster24-* (content), misc-6-mutation-probes.
