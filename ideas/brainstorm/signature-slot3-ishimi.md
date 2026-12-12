---
status: idea
added: 2026-11-13
priority: medium
---

# Ishimi slot 3: Bloat Slime (trap, water)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A slime sac swells during arming, bursts on touch into three globs: foe slowed 50% for 120 ticks and the floor stays sticky for 60 ticks.
- **Builds on:** Puddle. Cooldown 500 ticks, duration 250 ticks after arming.
- **Counterplay:** Dash through; Cleanse; burning the sac early (it pops for no damage)
- **Sim hook:** Puddle with a longer linger and a splash radius; no new state.
- **View:** reuse the Puddle painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- Progress: dark slice done, see [ishimi-bloat-slime-dark-slice](../done/ishimi-bloat-slime-dark-slice.md) (flag off, no SIM_VERSION bump).
- 2026-12-10 closing check: built dark in src/core/data/arcade-traps.ts (`BLOAT_SLIME_ENABLED = false`, default OFF), stepped in src/core/sim/systems/arcade/trap.ts. Still open: flag flip with SIM_VERSION bump and golden re-record, dedicated painter, Help text, balance pass. Stays in brainstorm until the flip.
- Progress: AI usage rule built dark, see [ai-bloat-slime-rule](../done/ai-bloat-slime-rule.md) (ARCADE_AI_SLIME_ON = false).
- Progress: balance measured with both flags on, GO vs 5pp (ishimi 1v1 -3.5pp, none over 5pp, control exact), see [ishimi-bloat-slime-balance-measure](../done/ishimi-bloat-slime-balance-measure.md).
- Progress (2026-12-11): 2v2 re-checked at 64 seeds, GO vs 5pp (largest on-off move ishimi -1.1pp, stalemates 0, timeouts 0), see [ishimi-bloat-slime-2v2-64seed](../done/ishimi-bloat-slime-2v2-64seed.md).
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](trap-flags-core-export.md)) remain.
- 2026-12-11 progress: standalone painter built, unhooked (src/game/fx/bloat-slime-paint.ts, ishimi-bloat-slime-painter); the paintTrap hook-up is held, and a real-game screenshot is owed at hook-up.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [bloat-slime-paint.ts](../../src/game/fx/bloat-slime-paint.ts); the hook-up is no longer held), AI rule ([ai-bloat-slime-rule](../done/ai-bloat-slime-rule.md), match tests [ai-slime-leech-flutter-tusks-devil-match-tests](../done/ai-slime-leech-flutter-tusks-devil-match-tests.md)), balance GO ([ishimi-bloat-slime-2v2-64seed](../done/ishimi-bloat-slime-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `BLOAT_SLIME_ENABLED`. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); a real-game screenshot of the slime.

- Remaining (verified 2026-12-12): flip the flag with a SIM_VERSION bump (src/core/version.ts:477, now 157) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:156 BLOAT_SLIME_ENABLED, ARCADE_AI_SLIME_ON false) is the flag flip, held by the sim hold; plus a real-game screenshot of the slime owed at hook-up (none found in git log). Done with evidence: painter hooked in paintTrap (slime branch, bloat-slime-paint.ts), AI rule, balance GO 64 seeds, Guide text, Help via slime flag (signature-traps.ts:25).
- Progress (2026-12-12, go-live): `BLOAT_SLIME_ENABLED` and `ARCADE_AI_SLIME_ON` flipped to true, SIM_VERSION 157 -> 158, Arcade only; Arcade goldens and Arcade baselines re-recorded (Classic goldens header only). Painter, Guide and HUD already mirror the flag. Balance compare before record: Classic +0.0pp; Arcade 1v1 ishimi 51.1 -> 48.9 (-2.2pp), max move nykra +1.6pp, stalemates 1 -> 1 (2v2/full/hard compares not run before record; the 64-seed 2v2 GO is in ishimi-bloat-slime-2v2-64seed). Still open: a real-game screenshot of the slime.
- Progress (2026-12-12, screenshot): real-game shots taken by tests/e2e/trap-slime-shot.spec.ts (PC short lane, 1 passed): arming ("Puddle (arming)" small blue sac, faint), armed (small blue blob, label gone), burst (foe gets the MIRED 1s chip, slot 3 shows "Bloat Slime 9s" cooldown, so the sim burst works). Looks weak: the armed sac is tiny, and at burst and 20 ticks later no glob or sticky-floor painting is visible under the foe (traps() still lists one Puddle entry at x 804, drawn 780..884). Needs a look at whether the burst/sticky painter branch in src/game/fx/bloat-slime-paint.ts draws for the sticky entry (armAt -1). Stays in brainstorm.
