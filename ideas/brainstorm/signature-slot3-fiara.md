---
status: idea
added: 2026-11-13
priority: medium
---

# Fiara slot 3: Ember Moth (minion, fire)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A glowing moth flutters at the foe and bursts on contact (20 damage, 56 px blast) or after 200 ticks.
- **Builds on:** Fire Bomb (mobile). Cooldown 500 ticks, duration 200 ticks after arming.
- **Counterplay:** Any hit pops it early (half blast); water extinguishes; Guard
- **Sim hook:** Fire Bomb with a `chase` flag and the blast radius cut from 112 to 56; 5 hp tithe.
- **View:** reuse the Fire painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- Progress (2026-12-10 closing check): Ember Moth is built dark behind the `withSummons` flag (default OFF; `TrapKind.moth`, `MOTH_*` data, chase and burst, AI use; see [summon-moth-flag-data-slice](../done/summon-moth-flag-data-slice.md) and [summon-moth-golive-slice](../done/summon-moth-golive-slice.md)). Go-live measured NO-GO, so the flag stays off. Open: retune, flag flip with SIM_VERSION bump and golden re-record, painter, Help text.
- **Remaining (2026-12-10):** dark sim done behind `EMBER_FLUTTER_ENABLED = false` (see [signature-slot3-fiara-dark](../done/signature-slot3-fiara-dark.md)); still to do: flip the flag with SIM_VERSION bump and re-recorded goldens, 5 hp tithe, water dousing, AI usage rule, view painter, Help text, balance pass.
- Progress (2026-12-10, signature-slot3-fiara-water-douse): water dousing built dark: `douseFlutters` in trap-flutter.ts, called from projectile.ts before `flutterPops` (TrapReason.doused, no burst, no damage). Still open: flag flip, 5 hp tithe, AI rule, painter, Help text, balance.
- Progress (2026-12-10, ai-ember-flutter-rule): AI usage rule built dark (`flutterPlantWanted`, `ARCADE_AI_FLUTTER_ON = false`); see [ai-ember-flutter-rule](../done/ai-ember-flutter-rule.md). Still open: flag flip, 5 hp tithe, painter, Help text, balance.
- Progress (2026-12-10, fiara-flutter-tithe): 5 hp tithe built dark (`FLUTTER_TITHE_HP`, never below 1, only with `EMBER_FLUTTER_ENABLED`); see [fiara-flutter-tithe](../done/fiara-flutter-tithe.md). Still open: flag flip, painter, Help text, balance.
- Progress (2026-12-10, ember-moth-trap-painter): painter built, `paintEmberMoth` now at `TRAP_PAINTERS[5]`; see [ember-moth-trap-painter](../done/ember-moth-trap-painter.md). Still open: flag flip, Help text, balance.

- Progress (2026-12-10): balance measurement done, see [fiara-ember-flutter-balance-measure](../done/fiara-ember-flutter-balance-measure.md): 1v1 Fiara +0.0pp GO; 2v2 (64 seeds) Fiara +4.1pp vs 64-seed control, GO with watch (gate 5.0pp).
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](trap-flags-core-export.md)) remain.
