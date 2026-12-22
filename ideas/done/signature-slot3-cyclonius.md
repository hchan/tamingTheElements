---
status: done
added: 2026-11-13
priority: medium
---

# Cyclonius slot 3: Dust Devil (minion, air)

Part of [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A small whirl of grit drifts at the foe on a slight curve, shoving (light knockback every 40 ticks, no damage); pushes foes toward walls and traps.
- **Builds on:** Gust (mobile). Cooldown 650 ticks, duration 200 ticks after arming.
- **Counterplay:** Guard; Dash sideways; 10 hp of damage kills it
- **Sim hook:** Gust with a `chase` flag and a repeating shove instead of a single one; curve from a deterministic offset by tick.
- **View:** reuse the Gust painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- **Remaining (2026-12-10; Help text wiring done (2026-12-12): Guide and HUD read `DUST_DEVIL_ENABLED`):** dark sim done behind `DUST_DEVIL_ENABLED = false` (see [signature-slot3-cyclonius-dark](../done/signature-slot3-cyclonius-dark.md)); still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, melee damage to the devil, AI usage rule, view painter, balance pass.
- **Progress (2026-12-10):** melee damage to the devil done dark (`devilMeleeHit`, once per melee entity; see [signature-slot3-cyclonius-melee-devil](../done/signature-slot3-cyclonius-melee-devil.md)); flag flip, AI rule, painter, Help text, balance pass remain.
- **Progress (2026-12-10):** AI usage rule done dark (`devilPlantWanted`, `ARCADE_AI_DEVIL_ON = false`; see [ai-dust-devil-rule](../done/ai-dust-devil-rule.md)); flag flip, painter, Help text, balance pass remain.
- **Progress (2026-12-10):** balance measured with both flags on (see [cyclonius-dust-devil-balance-measure](../done/cyclonius-dust-devil-balance-measure.md)): 2v2 nykra +5.9pp FAIL (8 seeds, maybe noise), control exact, 1v1 not yet measured; flag flip, painter, Help text remain.
- **Progress (2026-12-11):** view painter done dark (`src/game/fx/dust-devil-paint.ts`, flag DUST_DEVIL_ENABLED; see [cyclonius-dust-devil-painter](../done/cyclonius-dust-devil-painter.md)); flag flip, Help text, balance pass remain.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [dust-devil-paint.ts](../../src/game/fx/dust-devil-paint.ts)), AI rule ([ai-dust-devil-rule](../done/ai-dust-devil-rule.md), match tests [ai-slime-leech-flutter-tusks-devil-match-tests](../done/ai-slime-leech-flutter-tusks-devil-match-tests.md)), melee damage, balance GO at 64 seeds, Cyclonius +4.2pp 2v2 ([dust-devil-balance-measure-followup](../done/dust-devil-balance-measure-followup.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `DUST_DEVIL_ENABLED`. Stale items (painter, AI rule, Help text, balance pass) are done. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).

- Remaining (verified 2026-12-12): flip the flag with a SIM_VERSION bump (src/core/version.ts:477, now 157) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:283 DUST_DEVIL_ENABLED, ARCADE_AI_DEVIL_ON false) is the flag flip, held by the sim hold; nothing else. Done with evidence: melee damage (devilMeleeHit), AI rule, painter hooked at trap-paint.ts:270, Guide text, Help via devil flag (signature-traps.ts:28), balance GO 64 seeds. Truly only the flag flip is left.

- **Result (2026-12-19):** Dust Devil live at SIM_VERSION 169: `DUST_DEVIL_ENABLED` and `ARCADE_AI_DEVIL_ON` on, goldens re-recorded, balance GO at 64 seeds.
