---
status: idea
added: 2026-11-13
priority: medium
sim: yes
---

# Treenoc slot 3: Gnarlroot (minion, earth)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).

Triage 2026-12-23: everything except the flag flip shipped dark (dark sim [signature-slot3-treenoc-dark](../done/signature-slot3-treenoc-dark.md), AI kite [treenoc-gnarl-ai-kite](../done/treenoc-gnarl-ai-kite.md), painter hooked in `paintTrap`, Guide text, balance GO [treenoc-gnarl-balance-measure](../done/treenoc-gnarl-balance-measure.md)). Verified on main: `GNARLROOT_ENABLED = false` (src/core/data/arcade-traps.ts:318), SIM_VERSION 174.

## Remaining (sim yes)

- Flip `GNARLROOT_ENABLED` and `ARCADE_AI_GNARL_ON` with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- The true "lingers" memory (src/core/data/arcade-traps.ts says "Not built").
- Help: no gnarl flag in `enabledSignatureHeroes` (src/ui/screens/signature-traps.ts).
