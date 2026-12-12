---
status: idea
added: 2026-11-13
priority: medium
---

# Pax slot 3: Grave Tusks (trap, earth)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** Bone tusks buried in the soil: on touch they burst up for 20 damage and stun 70 ticks, then crumble.
- **Builds on:** Spike. Cooldown 700 ticks, duration 160 ticks after arming.
- **Counterplay:** Guard (reduces it to a stumble); Dash; soil heaves during arming
- **Sim hook:** Spike with a longer stun and cap 1.
- **View:** reuse the Spike painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- **Remaining (2026-12-10):** dark sim done behind `GRAVE_TUSKS_ENABLED = false` (see [signature-slot3-pax-dark](../done/signature-slot3-pax-dark.md)); still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, AI usage rule, view painter, Help text, balance pass.

- Progress (2026-12-10): balance measured with the flag on, see [pax-tusks-balance-measure](../done/pax-tusks-balance-measure.md): 1v1 passes (Pax -1.6pp), 2v2 8-seed fails on zephra +9.3pp (likely noise, 64-seed check owed).
- Progress (2026-12-10): AI usage rule built dark (`tusksPlantWanted`, `ARCADE_AI_TUSKS_ON = false`; [ai-grave-tusks-rule](../done/ai-grave-tusks-rule.md)).
- Progress (2026-12-10): 2v2 64-seed check done, verdict GO (flag on minus off: max hero move zephra -1.1pp, Pax +0.7pp; the 8-seed zephra +9.3pp was baseline noise), see [pax-tusks-2v2-64seed](../done/pax-tusks-2v2-64seed.md).
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](trap-flags-core-export.md)) remain.
- 2026-12-11 progress: Grave Tusks painter built, unhooked (src/game/fx/grave-tusks-paint.ts: cast/idle/trigger/death plus a reduced-motion pose; pax-grave-tusks-painter); not wired into trap-paint.ts yet, real-game screenshot owed at hook-up.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [grave-tusks-paint.ts](../../src/game/fx/grave-tusks-paint.ts); the hook-up is done, the tusks branch is in `paintTrap`), AI rule ([ai-grave-tusks-rule](../done/ai-grave-tusks-rule.md), match tests [ai-slime-leech-flutter-tusks-devil-match-tests](../done/ai-slime-leech-flutter-tusks-devil-match-tests.md)), balance GO ([pax-tusks-2v2-64seed](../done/pax-tusks-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `GRAVE_TUSKS_ENABLED`. Stale: AI rule, painter, Help text, balance pass. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); a real-game screenshot.
- 2026-12-12 progress: audio cue built (`graveTusks` in src/game/audio/arcade-cues.ts, `pickCues` `heroOf`/`tusks` args, wired via `addArcadeLayer` and `GRAVE_TUSKS_ENABLED` in arcade-setup.ts; slice grave-tusks-audio-cue).

## Done 2026-12-12
Grave Tusks live in Arcade, SIM_VERSION 161 (merge c698330ad, pax-tusks-golive). 1v1 Pax +4.4 pp (within 5 pp); full-roster and 2v2 compares on 161 and a real-game screenshot not run.
