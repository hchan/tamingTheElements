---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Design docs claims audit (docs/design/*.md, docs/FUN-DESIGN.md)

Cross-checked 18 factual claims against `src/core/version.ts`, `src/core/data/arcade.ts`, `arcade-traps.ts`, `commands.ts`, `gems.ts`, `sim/events.ts` and file sizes. Opinions and historical "measured at SIM_VERSION N" notes left alone.

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| 1 | archon-magic, delayed-hyper: SIM_VERSION 165 at version.ts:495 | `SIM_VERSION = 166` at line 499 | fixed |
| 2 | archon-magic: all 17 command bits taken, `CMD_MAX = 0x1ffff` | `CMD_MAX = 0x3ffff` (assist bit 17) | fixed |
| 3 | delayed-hyper: `arcade.ts:170-177` holds METER_* | now lines 177-179 | fixed |
| 4 | delayed-hyper: Apocalypse dark | `APOCALYPSE_ENABLED = true`, live at SIM_VERSION 155 | fixed |
| 5 | FUN-DESIGN: Apocalypse "not built", flag `withApocalypse` | `APOCALYPSE_ENABLED` true, systems/arcade/apocalypse.ts exists | fixed |
| 6 | FUN-DESIGN 2.3: stun light 32/38/44/48 | `HIT_STUN_TICKS = [12,16,20,26]` | fixed |
| 7 | FUN-DESIGN 2.3: juggle step 6 | `JUGGLE_STUN_STEP = 4` | fixed |
| 8 | FUN-DESIGN 2.3: juggle limit 5 | `JUGGLE_LIMIT = 3` | fixed |
| 9 | FUN-DESIGN 2.3: stun total cap 120 ticks | `COMBO_STUN_CAP_TICKS = 60` | fixed |
| 10 | element-gems: `GEMS_ON` default false | `GEMS_ON = true` (SIM_VERSION 151); text kept as the design-time default | fixed |
| 11 | FUN-DESIGN: `rulesetArcade` in `src/core/flags.ts` | file exists, flag present | ok |
| 12 | FUN-DESIGN: meter 3 bars of 1000, super freeze 16, invuln 8, follow stop 4 | `METER_*`, `SUPER_FREEZE_TICKS`, `SUPER_INVULN_AFTER_TICKS`, `SUPER_FOLLOW_STOP_TICKS` | ok |
| 13 | FUN-DESIGN: arena 1920 wide, inset 200 | `ARCADE_ARENA_WIDTH`, `PLAYFIELD_INSET_TOP` | ok |
| 14 | FUN-DESIGN: event kinds 40..60 table | `events.ts` values 40-60 match | ok |
| 15 | signature-traps: Tusks, Flutter, Slime, Maw, Urchin live; Lava Crack and minions dark | the `*_ENABLED` constants and `ARCADE_AI_*_ON` match | ok |
| 16 | dark-flags ledger rows | pinned by dark-flags-ledger.test.ts | ok |
| 17 | delayed-hyper line counts (meter.ts 96, super.ts 290, tag.ts 41), archon-magic (view.ts 502, observation.ts 510) | wc: 96, 290, 41, 502; observation.ts is 515 | not fixed (approximate, "over 500" still true) |
| 18 | FUN-DESIGN section 1 "Measured on main (SIM_VERSION 2)", "five audio cues" | historical baseline | left (dated) |

Not verified: balance percentages and sim-run figures.
