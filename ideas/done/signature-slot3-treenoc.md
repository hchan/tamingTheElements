---
status: done
added: 2026-11-13
priority: medium
sim: yes
---

# Treenoc slot 3: Gnarlroot (minion, earth)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A rooted thorn sapling that does not move: whips foes within 140 px (8 damage, light knockback every 50 ticks) and roots a foe that lingers.
- **Builds on:** Spike (turret). Cooldown 700 ticks, duration 300 ticks after arming.
- **Counterplay:** Fire burns it in 40 ticks; keep range; Cleanse frees the root
- **Sim hook:** Trap that stays armed and repeats its hit every 50 ticks instead of triggering once; cap 2.
- **View:** reuse the Spike painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.
- **Remaining (2026-12-10):** dark sim done behind `GNARLROOT_ENABLED = false` (see [signature-slot3-treenoc-dark](../done/signature-slot3-treenoc-dark.md)); still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, true lingers memory, dedicated painter, AI usage rule, Help text, balance pass.
- **Progress (2026-12-10):** Gnarlroot balance measured with the flag on (local flip, reverted): GO, Treenoc +2.7pp 1v1, +2.9pp 2v2 (64 seeds), no hero beyond 5pp from the flag; see [treenoc-gnarl-balance-measure](../done/treenoc-gnarl-balance-measure.md). The 2v2 baseline is stale flag-off.
- **Progress (2026-12-10):** AI kite back toward the sapling is in, dark behind `ARCADE_AI_GNARL_ON = false`, see [treenoc-gnarl-ai-kite](../done/treenoc-gnarl-ai-kite.md); still open: flag flip, ability-usage coverage test, painter, Help, balance.
- **Progress (2026-12-10):** kite AI + Gnarlroot both on measured in 1v1 (16 seeds): GO, no hero beyond 1.3pp, Treenoc only +0.3pp; 64-seed 2v2 not run, see [treenoc-gnarl-kite-balance-measure](../done/treenoc-gnarl-kite-balance-measure.md).
- **Progress (2026-12-11):** unhooked painter src/game/fx/gnarlroot-paint.ts (+ test) built, see [treenoc-gnarlroot-painter](../done/treenoc-gnarlroot-painter.md); hook-up into trap-paint.ts done in merge 8ef705668.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [gnarlroot-paint.ts](../../src/game/fx/gnarlroot-paint.ts), `gnarl` branch), AI kite ([treenoc-gnarl-ai-kite](../done/treenoc-gnarl-ai-kite.md), match test [ai-gnarl-match-test](../done/ai-gnarl-match-test.md)), balance GO ([treenoc-gnarl-kite-balance-measure](../done/treenoc-gnarl-kite-balance-measure.md), 2v2 +2.9pp in [treenoc-gnarl-balance-measure](../done/treenoc-gnarl-balance-measure.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)). Stale: painter, AI rule, balance pass. Open: Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); Help (no gnarl flag in `enabledSignatureHeroes`, blocked by [trap-flags-core-export](../done/trap-flags-core-export.md)); the true "lingers" memory (src/core/data/arcade-traps.ts says "Not built").

- Remaining (verified 2026-12-15): flip the flag with a SIM_VERSION bump (SIM_VERSION is now 166, src/core/version.ts:499; rechecked 2026-12-16) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:318 GNARLROOT_ENABLED, ARCADE_AI_GNARL_ON false at arcade-gnarl.ts:7) is the flag flip, held by the sim hold; plus the true "lingers" memory (arcade-traps.ts:315 says Not built).

- **Progress (2026-12-23):** the true "lingers" rule is built dark ([treenoc-gnarl-lingers-dark](../done/treenoc-gnarl-lingers-dark.md)): a hidden `StatusId.gnarlMark` (25) on the foe; a whip roots only when the same foe was in reach at the previous whip. The flip brief must re-measure balance: the GO (+2.7 pp 1v1, +2.9 pp 2v2) was measured on the old "any whip after the first" approximation, which roots more often.
Triage 2026-12-23: everything except the flag flip shipped dark (dark sim [signature-slot3-treenoc-dark](../done/signature-slot3-treenoc-dark.md), AI kite [treenoc-gnarl-ai-kite](../done/treenoc-gnarl-ai-kite.md), painter hooked in `paintTrap`, Guide text, balance GO [treenoc-gnarl-balance-measure](../done/treenoc-gnarl-balance-measure.md)). Verified on main: `GNARLROOT_ENABLED = false` (src/core/data/arcade-traps.ts:318), SIM_VERSION 174.
## Remaining (sim yes)
- Flip `GNARLROOT_ENABLED` and `ARCADE_AI_GNARL_ON` with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- The true "lingers" memory (src/core/data/arcade-traps.ts says "Not built").
- Help: no gnarl flag in `enabledSignatureHeroes` (src/ui/screens/signature-traps.ts).

## Outcome

GO, flip landed (2026-12-23, SIM_VERSION 174 -> 175). `GNARLROOT_ENABLED`, `ARCADE_AI_GNARL_ON` true; Help lists treenoc (`enabledSignatureHeroes` reads `flags.gnarl`, `REAL_SIGNATURE_FLAGS`). Measured with the true lingers rule (`StatusId.gnarlMark`), flag-off vs flag-on records of the same tree (`balance:compare --ruleset arcade`, scripted Normal AI):

| Mode | Largest moves | Stalemates / timeouts |
|---|---|---|
| 1v1, 16 seeds (4416 matches) | treenoc 44.3% -> 42.1% (-2.2 pp), pax +1.4, lavax +0.8, nobody near 5 pp | 1 -> 1 / 0 -> 0 |
| 2v2, 8 seeds (2208 matches) | brazgor +3.2 pp, quarrak +2.8, sindarosa -2.2, vortigal -2.2, treenoc +2.1 | 0 -> 0 / 0 -> 0 |

Goldens re-recorded (`golden:record` and `golden:record --ruleset arcade`) and the Arcade 1v1 and 2v2 baselines (`balance:record --ruleset arcade`, `--team-size 2`); the Arcade full and hard baselines are band-checked only and were not re-recorded. Reason: Gnarlroot go-live. Tests: `src/core/sim/systems/arcade/trap-gnarl.test.ts` (live default equals explicit flag-on run), `src/core/agents/scripted-ai/arcade-gnarl.test.ts`, `src/core/agents/scripted-ai/arcade-kit-usage.test.ts` (treenoc now a LIVE row), `tests/repo/signature-traps-doc-flags.test.ts` (nine live), `tests/repo/dark-flags-ledger.test.ts` (rows removed). Not done: the 64-seed 2v2 re-measure with the lingers rule (the 2v2 run used 8 seeds); the dedicated Web Audio cue.
