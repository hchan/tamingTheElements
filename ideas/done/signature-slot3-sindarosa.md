---
status: done
added: 2026-11-13
priority: medium
---

# Sindarosa slot 3: Ashen Maw (trap, fire)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A buried maw of ash: on touch it snaps shut (18 damage, root 60 ticks, burning). A bite, not a blast.
- **Builds on:** Spike. Cooldown 550 ticks, duration 160 ticks after arming.
- **Counterplay:** Cleanse removes the root; water douses it; Dash before it closes (arm tell: wisps rise)
- **Sim hook:** Spike with a root instead of a stun (reuse Snag root) and a burn.
- **View:** reuse the Spike painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- **Remaining (2026-12-10):** dark sim done behind `ASH_MAW_ENABLED = false` (see [signature-slot3-sindarosa-dark](signature-slot3-sindarosa-dark.md)); the Spike hit still stuns (36 ticks) as well as roots; still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, AI usage rule, view painter, Help text, balance pass.
- **Progress (2026-12-10):** the Ash Maw bite now uses `TRAP_MAW_DEF = 0x107` (medium hit, no hit-stun): it roots and burns without the 36-tick stun, flag-off identical ([signature-slot3-sindarosa-maw-root-not-stun](signature-slot3-sindarosa-maw-root-not-stun.md)). Still to do: flag flip with SIM_VERSION bump and goldens, AI usage rule, view painter, Help text, balance pass.
- **Progress (2026-12-10):** the AI usage rule is built dark (`mawPlantWanted`, `ARCADE_AI_MAW_ON = false`; [ai-ash-maw-rule](ai-ash-maw-rule.md)). Still to do: flag flip with SIM_VERSION bump and goldens, view painter, Help text, balance pass.
- **Progress (2026-12-10):** Ash Maw balance measured with both flags on: GO against the 5pp gate in 1v1 (16 seeds, max move 1.3pp) and 2v2 (8 seeds, max move 3.8pp), control exact ([sindarosa-ash-maw-balance-measure](sindarosa-ash-maw-balance-measure.md)). Still to do: flag flip with SIM_VERSION bump and goldens, view painter, Help text.
- **Progress (2026-12-11):** Ash Maw 2v2 re-measured at 64 seeds (17664 matches per run, stalemates 0, timeouts 0): GO, largest on-minus-off move abyssor -1.5pp (8-seed -3.8pp was noise), sindarosa -1.2pp ([sindarosa-ash-maw-2v2-64seed](sindarosa-ash-maw-2v2-64seed.md)).
- **Progress (2026-12-11):** Ash Maw painter done (view only, dark behind ASH_MAW_ENABLED), see [sindarosa-ash-maw-painter](sindarosa-ash-maw-painter.md). Live slice: the view must pass the trap owner for a Sindarosa spike (already via `trapOwner`) and a bite flag as `latched` for the trigger pose; `paintTrap` reads `latched` as the bite.
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](../brainstorm/trap-flags-core-export.md)) remain.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [ash-maw-paint.ts](../../src/game/fx/ash-maw-paint.ts)), AI rule ([ai-ash-maw-rule](ai-ash-maw-rule.md), match tests [ai-lava-maw-urchin-match-tests](ai-lava-maw-urchin-match-tests.md)), balance GO ([sindarosa-ash-maw-2v2-64seed](sindarosa-ash-maw-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](signature-trap-guide-text.md)), Help via `ASH_MAW_ENABLED`. Stale: AI rule, view painter, Help text, balance pass. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- **Progress (2026-12-12):** Ash Maw cue recipe built standalone, not hooked up: `src/game/audio/ash-maw-cue.ts` (plant crunch, bite snap plus ember hiss, `mawCueOf` selector); hook-up waits for the grave-tusks cue branch in arcade-cues.ts.
- 2026-12-12 progress: maw cue hooked into `pickCues` (`maw` flag after `urchin`, passed by arcade-setup from ASH_MAW_ENABLED; plant and overlap bite replace the Spike cues for Sindarosa); flag still off, so no change in play.

## Done 2026-12-12
Ash Maw live in Arcade, SIM_VERSION 162 (sindarosa-maw-golive). Balance numbers are in the commit message.
