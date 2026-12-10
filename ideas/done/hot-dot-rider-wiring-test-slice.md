---
status: done
priority: low
added: 2026-12-08
---

# Hot-dot rider wiring test slice (hot-dot-rider-wiring-test-slice)

Test-only. `src/core/sim/systems/arcade/ot-rider-wiring.test.ts` mocks BLEED_ENABLED and STATIC_ENABLED to true for that file (vi.mock of data/arcade, so RIDER_TABLE resolves with both rows), spawns a real rock-pellet / static-mote projectile on the victim and steps once: projectileSystem -> applyArcadeHit -> otRiders applies bleed / static. Mutation proof: commenting out the otRiders call in hit.ts fails the bleed and static tests (restored). No sim change, no SIM bump, goldens and baselines unchanged. Parent: hot-dot-abilities.
