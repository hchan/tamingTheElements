---
status: done
added: 2026-12-12
priority: medium
sim: yes
size: S
---

# Partner mending go-live: arm C (SIM_VERSION 160)

Sets `HOT_ENABLED` and `HOT_PARTNER_ENABLED` true (they only act in Arcade matches with `withOverTime`, already set since 159), mending period 75 / duration 225, `PARTNER_MEND_PM` 500. Measured GO in [hot-dot-partner-mending-retune-2026-12-12](../done/hot-dot-partner-mending-retune-2026-12-12.md) (arm C, 2v2 64 seeds, max 2.1 pp). Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Venom, bleed and static stay dark.

Evidence (2026-12-12): `HOT_ENABLED` and `HOT_PARTNER_ENABLED` are true in src/core/data/arcade.ts:523-525, `SIM_VERSION` is 160 (src/core/version.ts:485); merged as hot-dot-partner-mending-golive (commit 9c38cd45f).
