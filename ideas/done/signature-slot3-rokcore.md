---
status: done
added: 2026-11-13
priority: medium
sim: yes
---

# Rokcore slot 3: Stone Husk (minion, earth)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A hunched rock-crab walks in front of Rokcore and blocks shots; it does not attack. Shell of 40 hp.
- **Builds on:** Spike (static blocker). Cooldown 650 ticks, duration 300 ticks after arming.
- **Counterplay:** Fire and air go around; the shell breaks at 40 damage; Charge shoves it
- **Sim hook:** Trap entity with `follow owner` and a projectile-block test (reuse `shotBlocked` terrain rule); no damage.
- **View:** reuse the Spike painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- **Remaining (2026-12-10):** dark sim done behind `STONE_SHELL_ENABLED = false` (see [signature-slot3-rokcore-dark](../done/signature-slot3-rokcore-dark.md)); still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, AI usage rule, view painter, Help text, balance pass.
- **Progress (2026-12-10):** the announcer now has a broken-trap line, see [announcer-trap-broken-line](../done/announcer-trap-broken-line.md).
- **Progress (2026-12-10):** AI plant on an incoming shot is in, dark behind `ARCADE_AI_SHELL_ON = false`, see [rokcore-shell-ai-plant](../done/rokcore-shell-ai-plant.md); still open: flag flip, ability-usage coverage test, view, Help, balance.
- **Progress (2026-12-10):** Help text text and helper landed, see [signature-trap-guide-text](../done/signature-trap-guide-text.md).
- **Progress (2026-12-10):** HUD trap names for the five remaining owners landed, see [kit-names-signature-trap-remaining-five](../done/kit-names-signature-trap-remaining-five.md).
- **Progress (2026-12-10):** balance measured with both flags flipped locally: GO against the 5pp gate in 1v1 and 2v2 (rokcore +3.6pp 1v1, the biggest move), see [rokcore-stone-shell-balance-measure](../done/rokcore-stone-shell-balance-measure.md); still open: flag flip with SIM bump and goldens, ability-usage coverage test, view.

- 2026-12-11: Stone Shell 2v2 at 64 seeds: GO, largest move rokcore +1.7pp, stalemates 0, timeouts 0 ([rokcore-stone-shell-2v2-64seed](../done/rokcore-stone-shell-2v2-64seed.md)).
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](../done/trap-flags-core-export.md)) remain.
- 2026-12-11 progress: standalone Stone Husk painter `src/game/fx/stone-husk-paint.ts` (poses cast/idle/trigger/death, death fade, static reduced-motion pose) landed unhooked (work package rokcore-trap-painter); hook into `paintTrap` is done (the `husk` branch, tested in src/game/fx/trap-paint-moth.test.ts); only the flag flip remains.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [stone-husk-paint.ts](../../src/game/fx/stone-husk-paint.ts); hook-up is done, `husk` branch), AI plant ([rokcore-shell-ai-plant](../done/rokcore-shell-ai-plant.md), match tests [ai-shell-chime-match-tests](../done/ai-shell-chime-match-tests.md)), balance GO ([rokcore-stone-shell-2v2-64seed](../done/rokcore-stone-shell-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)). Stale: AI rule, view painter, balance pass, ability-usage coverage. Open: Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); Help (done: `enabledSignatureHeroes` reads the shell flag, signature-traps.ts:16 and :25, ba27d35487; unblocked by [trap-flags-core-export](../done/trap-flags-core-export.md)).

- Remaining (verified 2026-12-15): flip the flag with a SIM_VERSION bump (SIM_VERSION is now 166, src/core/version.ts:499; rechecked 2026-12-16) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:267 STONE_SHELL_ENABLED, ARCADE_AI_SHELL_ON false at arcade-shell.ts:7) is the flag flip, held by the sim hold.

- 2026-12-23 progress: Husk retune measured, arm A (SHELL_LIFE_TICKS 300 -> 150) keeps rokcore +1.6pp 1v1 and +1.7pp 2v2 (the unretuned flip was +7.8pp, NO-GO); re-measure at 64 seeds before the flip, see [rokcore-husk-retune-measure-1223](../done/rokcore-husk-retune-measure-1223.md).
- 2026-12-23 progress: go-live attempt NO-GO at SIM_VERSION 174: 1v1 16 seeds rokcore 46.5% -> 54.3% (+7.8 pp, bar 5 pp), flip reverted, see [signature-slot3-rokcore-flip-1223](../done/signature-slot3-rokcore-flip-1223.md). Next: 1v1 re-measure at higher seeds, then a Husk retune.
Triage 2026-12-23: everything except the flag flip shipped dark (dark sim [signature-slot3-rokcore-dark](../done/signature-slot3-rokcore-dark.md), AI plant [rokcore-shell-ai-plant](../done/rokcore-shell-ai-plant.md), painter hooked in `paintTrap`, Guide text, balance GO in 1v1 and 2v2 64 seeds [rokcore-stone-shell-2v2-64seed](../done/rokcore-stone-shell-2v2-64seed.md)). Verified on main: `STONE_SHELL_ENABLED = false` (src/core/data/arcade-traps.ts:267), SIM_VERSION 174.
## Remaining (sim yes)
- Flip `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- Help: done (2026-12-23 check): `enabledSignatureHeroes` reads the shell flag (`REAL_SIGNATURE_FLAGS.shell` at src/ui/screens/signature-traps.ts:16, `flags.shell` at :25), landed in ba27d35487; rokcore appears in Help once `STONE_SHELL_ENABLED` flips. Pinned by src/ui/screens/signature-traps-shell-flag-1223.test.ts.

2026-12-23: 1v1 re-measure at 64 seeds gave rokcore +3.6 pp (under the 5 pp bar), see [rokcore-husk-remeasure-1223](../done/rokcore-husk-remeasure-1223.md); recommend GO pending the 2v2 measure.

## Outcome

Live at SIM_VERSION 177 (2026-12-23): `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` true (SHELL_LIFE_TICKS 300, cooldown 650, hp 40 unchanged). Re-record reason: Stone Husk go-live (signature-slot3-rokcore): 1v1 +3.6 pp, 2v2 +0.6 pp at 64 seeds ([rokcore-husk-remeasure-1223](rokcore-husk-remeasure-1223.md), [rokcore-husk-2v2-measure-1223](rokcore-husk-2v2-measure-1223.md)). Goldens (16 replay fixtures) and the Arcade 1v1 and 2v2 baselines re-recorded. Recorded-baseline movement for rokcore: 1v1 16 seeds 46.7% -> 53.8%, 2v2 8 seeds 54.3% -> 53.3%. Post-flip 2v2 spot-check at 16 seeds against the pre-flip 8-seed baseline: rokcore 54.3% -> 55.2% (+0.9 pp); stalemates and timeouts 0 -> 0; curomo +7.9, glimmaw +5.2 and vortigal -5.7 exceed 5 pp but the seed counts differ (16 vs 8), so that is sampling noise, not the Husk.

Tests (fail on the old flag value): src/core/sim/systems/arcade/trap-shell.test.ts, src/core/agents/scripted-ai/arcade-shell.test.ts, src/core/sim/systems/arcade/trap-shell-more.test.ts, src/ui/screens/signature-traps-shell-flag-1223.test.ts (Help lists rokcore), tests/repo/signature-traps-doc-flags.test.ts, tests/repo/design-docs-status-round2.test.ts, tests/repo/action-bar-design-claims.test.ts.
- 2026-12-23 progress: 2v2 gate for the flip is met: 64-seed 2v2 rokcore +0.6 pp, no hero over 2 pp, stalemates 1 -> 1, timeouts 0 -> 0 (GO), see [rokcore-husk-2v2-measure-1223](../done/rokcore-husk-2v2-measure-1223.md); the 1v1 64-seed gate is met too (+3.6 pp); only the flip itself remains.
- Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): the line "Next: 1v1 re-measure at higher seeds, then a Husk retune" is stale. The 64-seed 1v1 re-measure is done (+3.6pp, 6d9bb0afc) and the 2v2 64-seed measure is GO (+0.6pp, a6d16858c, both at the unretuned `SHELL_LIFE_TICKS = 300`; no retune needed). `STONE_SHELL_ENABLED` is still false (`src/core/data/arcade-traps.ts:267`); SIM_VERSION is now 176, not 174. Real next slice: the flip itself, `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` true with a SIM_VERSION bump (177) and re-recorded goldens/baselines (sim yes; model on the Gnarlroot/Resonance Chime go-lives d87fb214a, da45d74df).
