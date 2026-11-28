---
status: idea
added: 2026-11-28
---

# Umbrel spike trap deals 13% of its damage (outlier)

Measurement (2026-11-28, main 3c008f1, SIM_VERSION 122, Normal AI, 1104 matches, see `ideas/in-progress/trap-balance-findings.md`): Umbrel's spike trap hit 299 times for 39.4 damage per hit, 13.2% of all damage Umbrel dealt and 8 of the 31 trap KOs. Other damage traps give 2.3 to 5.7% and 20 to 36 per hit; the base is 18 and the hit floor 20.

Do next: find why (Umbrel's `damagePm`, element chart vs the roster, combo scaling), then check with 8+ seeds at Hard whether it repeats; if so cap per-hit scaling for traps. Sim change: needs a SIM_VERSION bump and golden re-record, so batch it. Win-rate effect alone (+8.7 vs traps off, noise +-10) is not proof.
