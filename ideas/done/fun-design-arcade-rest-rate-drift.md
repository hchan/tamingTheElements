---
status: done
added: 2026-12-13
priority: low
---

# FUN-DESIGN Arcade rest rate drift

docs/FUN-DESIGN.md said Arcade bench recovery is 1% max HP every 10 ticks (5% per second); the sim (REST_HEAL_PM = 3, REST_HEAL_EVERY = 10 in src/core/data/arcade.ts) heals 0.3% every 10 ticks, 1.5% per second at 50 Hz. The Classic half was right. The constants sentence further down also said REST_HEAL_PM = 10.

What shipped: both doc lines corrected, pinned by tests/repo/fun-design-rest-rate.test.ts (red before the doc fix, green after). No src change.
