---
status: done
added: 2026-11-13
priority: medium
---

# Fiara slot 3: Ember Moth (minion, fire)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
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
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../brainstorm/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](../brainstorm/trap-flags-core-export.md)) remain.
- Progress (2026-12-11, go-live): flag flipped, SIM_VERSION 155 -> 156, Arcade only. `EMBER_FLUTTER_ENABLED` and `ARCADE_AI_FLUTTER_ON` are true; the Guide Trap card and the HUD Trap box name it (Ember Flutter, via `EMBER_FLUTTER_ENABLED`/`FLUTTER_OWNER` from src/core/index.ts); Arcade goldens and Arcade baselines re-recorded. AI usage test: src/core/agents/scripted-ai/arcade-flutter-usage.test.ts. Balance: 1v1 Fiara +0.0pp; 2v2 8-seed baseline Fiara 53.3 -> 59.8 (+6.5pp, over the 5pp tolerance, as 8-seed noise around the 64-seed +4.1pp measurement on the same code); full roster +0.0pp; hard AI 42.1 -> 44.0 (+1.9pp); Classic +0.0pp. After rebasing onto main with the bench-heal AI on (79edfc750), the 2v2 compare shows Fiara -0.6pp but brazgor +7.0pp and ouroth +5.5pp FAIL; with the flutter alone they moved +0.5/-0.5, so those two come from the bench-heal flip (which compared 1v1 only); the re-recorded 2v2 baseline includes both. Still open: (1) the view draws the flutter with the plain Fire Bomb painter (kind 1); a painter change in src/game/fx/trap-paint.ts should use `paintEmberMoth` for Fiara's moving bomb (shared fx file, left alone); (2) a real-game screenshot of the moving flutter; (3) watch Fiara's 2v2 win rate, retune (damage 20 -> 16 or cooldown 500 -> 600) if a 64-seed run passes +5pp.

- Closed 2026-12-12: Ember Flutter is live (Arcade only) via 41b328be0 (go-live, SIM_VERSION 156) and the view draws it with `paintEmberMoth` via 43d9b8ccf (painter hook); the PC screenshot and the 64-seed 2v2 watch (Fiara +1.4pp, no retune) are recorded in [fiara-ember-moth-followups](fiara-ember-moth-followups.md). Remaining items live in [ember-moth-visibility](../brainstorm/ember-moth-visibility.md) and [signature-trap-guide-counterplay](../brainstorm/signature-trap-guide-counterplay.md).
