---
status: idea
added: 2026-11-13
priority: medium
---

# Lavax slot 3: Magma Vent (trap, fire)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A hairline crack arms for 30 ticks, then erupts a lava column (22 damage, burning, 112 px) and leaves a lava pool for 100 ticks (1 damage per 10 ticks).
- **Builds on:** Fire Bomb + Puddle. Cooldown 600 ticks, duration 120 ticks after arming.
- **Counterplay:** Dash out; water or ice hardens it; Guard
- **Sim hook:** Fire Bomb that on trigger leaves a damaging Puddle; cap 1.
- **View:** reuse the Fire painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Remaining:** dark sim done (ideas/done/signature-slot3-lavax-dark.md); live slice needs the flag on, SIM_VERSION bump, goldens, AI use, painter, help text.
- **Progress:** dark AI usage rule done (ideas/done/ai-lava-crack-rule.md); still needs the live slice and an ability-usage coverage test.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.
- **Progress (2026-12-10):** balance measured with both lava flags on, see [lavax-lava-crack-balance-measure](../done/lavax-lava-crack-balance-measure.md): 1v1 and 2v2 both pass the 5pp gate (Lavax +0.5pp / +0.5pp), control exact; flip with SIM bump is the remaining step.
- **Progress (2026-12-11):** Magma Vent painter done (view only, dark behind LAVA_CRACK_ENABLED), see [lavax-magma-vent-painter](../done/lavax-magma-vent-painter.md). Pool stage needs the view to flag it for a Lavax fireBomb with armAt < 0 (like `trapLatched`) in the live slice; the trigger pose is exported but waits on an eruption flag.
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](../done/trap-flags-core-export.md)) remain.
- **Progress (2026-12-12):** 64-seed Arcade 2v2 re-check (measurement, 64 seeds): Lavax 48.3% -> 50.3% (+2.0pp) with both lava flags on vs a flags-off 64-seed control; largest move of any hero, none beyond 5pp. 1v1 not re-measured (16-seed 2026-12-10: +0.5pp). Verdict GO against the 5pp gate, see [lavax-lava-crack-2v2-64seed](../done/lavax-lava-crack-2v2-64seed.md).

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [magma-vent-paint.ts](../../src/game/fx/magma-vent-paint.ts), [lavax-magma-vent-painter](../done/lavax-magma-vent-painter.md)), AI rule ([ai-lava-crack-rule](../done/ai-lava-crack-rule.md), match tests [ai-lava-maw-urchin-match-tests](../done/ai-lava-maw-urchin-match-tests.md)), balance GO ([lavax-lava-crack-2v2-64seed](../done/lavax-lava-crack-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `LAVA_CRACK_ENABLED`. Stale: AI use, painter, help text, ability-usage coverage. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); the pool-stage view flag (not re-checked).

- Remaining (verified 2026-12-15): flip the flag with a SIM_VERSION bump (SIM_VERSION is now 166, src/core/version.ts:499; rechecked 2026-12-16) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:140 LAVA_CRACK_ENABLED, ARCADE_AI_LAVA_ON = false at arcade-lava.ts:6) is the flag flip, held by the sim hold. Done with evidence: pool-stage view flag (`RenderArcade.trapPool` set at src/core/sim/view.ts:477 for a LAVA_OWNER fireBomb with armAt < 0, read in trap-view.ts, tested in view-trap-moments.test.ts), painter hooked at trap-paint.ts:281, AI rule, Guide text, Help via `LAVA_CRACK_ENABLED` (signature-traps.ts:16), balance GO 64 seeds.
