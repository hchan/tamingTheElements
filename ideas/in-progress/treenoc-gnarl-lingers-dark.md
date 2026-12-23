---
status: in-progress
added: 2026-12-23
priority: medium
sim: dark
parent: signature-slot3-treenoc
---
# Treenoc Gnarlroot: the true "lingers" rule (dark slice)

Design ([docs/design/signature-traps.md](../../docs/design/signature-traps.md) line 35): the sapling "roots a foe that lingers". Today `trap-gnarl.ts` roots on any whip after the first since arming. True rule: a landed whip roots only if the SAME foe was also inside this sapling's reach square at its PREVIOUS whip, GNARL_WHIP_TICKS (50 game ticks) earlier.

Dark storage: a hidden status `StatusId.gnarlMark = 25` on the foe in the existing status block (like `kindled`/`ccWard`), so no trap field or arcade array changes hashes or the snapshot layout. Flag-off (`GNARLROOT_ENABLED` false) is byte-identical: no mark is ever written. No SIM_VERSION bump, no golden or baseline change.

Files: src/core/sim/systems/status.ts, src/core/sim/systems/arcade/trap-gnarl.ts, src/core/sim/view.ts, src/game/hud/status-labels.test.ts, src/core/data/arcade-traps.ts (comment only), trap-gnarl.test.ts.
