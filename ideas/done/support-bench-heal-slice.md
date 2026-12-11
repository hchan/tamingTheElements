---
status: done
priority: low
added: 2026-12-08
---

# Support slice B: bench heal, first slice

Elemental press plus `Cmd.down` with a living bench partner heals the partner (250 per mille of max HP, halved above 70% HP, venom-scaled, clamped to `restCap`, mending with withOverTime) on the shared 400-tick support pool with the SUPPORT_CAST_TICKS cast. SIM_VERSION 142. Code: `src/core/sim/systems/arcade/bench-heal.ts`; tests: `bench-heal.test.ts`. Remaining work is listed in [support-bench-heal](../brainstorm/support-bench-heal.md).
