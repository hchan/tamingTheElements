---
status: idea
added: 2026-11-13
priority: medium
sim: yes
---

# Rokcore slot 3: Stone Husk (minion, earth)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).

Triage 2026-12-23: everything except the flag flip shipped dark (dark sim [signature-slot3-rokcore-dark](../done/signature-slot3-rokcore-dark.md), AI plant [rokcore-shell-ai-plant](../done/rokcore-shell-ai-plant.md), painter hooked in `paintTrap`, Guide text, balance GO in 1v1 and 2v2 64 seeds [rokcore-stone-shell-2v2-64seed](../done/rokcore-stone-shell-2v2-64seed.md)). Verified on main: `STONE_SHELL_ENABLED = false` (src/core/data/arcade-traps.ts:267), SIM_VERSION 174.

## Remaining (sim yes)

- Flip `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- Help: `enabledSignatureHeroes` (src/ui/screens/signature-traps.ts) has no shell flag, so rokcore is left out until the flag is read there.
