---
status: done
sim: yes
added: 2026-11-28
priority: medium
---

# Element gems g2: fire and water effects

Design: [docs/design/element-gems.md](../../docs/design/element-gems.md). Do not re-decide; tune estimates with `balance:compare`.

Implement homing shot, double missile, Giant (with the 1500 pm hurtbox cap), splitting shards, tidal slow, bubble guard, with the 600-tick timer and expiry. Tests per effect, determinism, balance:compare.

Sim-blocked: yes
Size: M. Depends on: G1

## Progress (design-doc-drift-tests, 2026-12-02)

Doc numbers (600-tick buff, Giant 2000/1500 pm) and power-up names are pinned to gem-powerups.ts by tests/repo/element-gems-doc.test.ts.
