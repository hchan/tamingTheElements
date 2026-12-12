---
status: done
added: 2026-12-12
priority: medium
sim: yes
size: S
---

# Burning go-live: 1 dmg per pulse, stack cap 2 (SIM_VERSION 159)

Flips `withOverTime` on for Arcade matches (arcadeSetup, demoMatch, sim tools, Arcade goldens) and sets burning to 1 damage, cap 2. Measured GO in [hot-dot-burning-cap2-64-seeds-2026-12-12](hot-dot-burning-cap2-64-seeds-2026-12-12.md) (2v2 64 seeds max 3.4 pp, 1v1 16 seeds max 4.1 pp). Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Venom, mending, bleed and static riders stay dark.

Findings: live since commit 0b8202b44 (SIM_VERSION 159, burning 1 dmg cap 2, withOverTime set for Arcade).
