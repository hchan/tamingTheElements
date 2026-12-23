---
status: done
added: 2026-11-12
priority: medium
---

# Terrain rules from Archon II

Source of the idea: Archon II. Earth blocks, Water slows, Air slows and diverts projectiles, Fire admits projectiles but hurts pieces. Terrain patches already exist (FUN-DESIGN 2.15); compare and fill gaps, especially projectile diversion in Air and fire damage patches.

## Progress

Audit 2026-11-29 (read-only: docs and `src/core/sim/systems/arcade/terrain*.ts`, SIM_VERSION 124; no sim edits). Design row: [FUN-DESIGN 2.15](../../docs/FUN-DESIGN.md) (stage element patches). Terrain is Arcade-only (`rulesetArcade`), so Classic hashes never move; any sim change below bumps `SIM_VERSION` in `src/core/version.ts` and re-records the Arcade goldens and balance baseline.

Today every patch kind is a bonus for a hero of the stage's own element (`onPatch`, terrain.ts:55) except earth, which is a rock for the others. Archon asks for a hazard per element that works on any piece.

| Archon rule | Status | Evidence | Sim impact | SIM_VERSION bump |
|---|---|---|---|---|
| Earth blocks pieces | present | `rockStop` terrain.ts:82, called at movement.ts:83, :95, :153 (input, dash, knockback); earth heroes pass by design | none | no |
| Earth blocks projectiles | present | `shotBlocked` terrain.ts:93, called at projectile.ts:194; `projectileBlocked` event 66 (events.ts:7); test terrain-earth-air.test.ts:63 | none | no |
| Water slows | missing | water patch only heals the water hero (terrain-layout.ts:140-166, `TERRAIN_WATER_HEAL_PM` arcade-numbers.ts:199); speed hook `terrainSpeedPm` (terrain.ts:74) returns 1000 off an air patch; `trapSlowPm` (movement.ts:126) is the Puddle trap, not the patch | small: new speed factor for non-water heroes in a water patch, same hook as air | yes |
| Air slows | missing | air patch speeds the AIR hero up (`TERRAIN_AIR_PM` 2000, terrain.ts:74-76); nobody is slowed | small, same speed hook | yes |
| Air diverts projectiles | missing | no code touches a shot's velocity or direction on a patch; `projectile.ts` only has the rock removal (:194) | medium: shot velocity change inside an air patch (integer, LUT, no trig), replay-visible, needs an event for the view | yes |
| Fire admits projectiles | present (by omission) | `shotBlocked` returns false unless stage is earth (terrain.ts:94), so shots cross fire, water and air patches | none | no |
| Fire hurts pieces | partial | fire patch only multiplies the standing FIRE hero's damage (`terrainDamagePm` terrain.ts:61); no damage to a piece standing in it; FUN-DESIGN 2.15 lists "an opponent in a fire patch burns" as a later idea | small to medium: periodic hp tick (or burn via `over-time.ts`) for non-fire heroes in a fire patch; shifts balance | yes |
| Rules apply to every piece, not only the stage element | partial | every effect is gated by `kindOf(s, id) === stage` in `onPatch` (terrain.ts:55-58); only the rock inverts it (:83) | design choice: an "any hero" mode per rule above | yes (with the rules) |
| Per-rule data rows and view hints | partial | rows in arcade-numbers.ts:198-203 exist for fire, water heal, air speed; badge/labels read `FIRE x2`, `WATER +HP`, `AIR x2` (FUN-DESIGN 2.15 View) | view-only text and icons | no |

## Follow-up slices

Remaining: none for slice C (air divert live at SIM 157, fire burn live at SIM 164). Slice A shipped, slice B built dark (water slow stays dark).

- DONE slice A (merge fc7a41df3; sim no): view and docs only. Rename the patch labels and badge hints to say what a patch does to the OTHER side once slices B and C land, and add the audit table's "present" rows to `docs/FUN-DESIGN.md` 2.15 as the Archon rule list. Can start now; touches `src/game/fx/terrain-fx.ts`, `terrain-view.ts` and the doc only.
- DONE slice B, built dark (ideas/done/terrain-slow-patches-dark.md; TERRAIN_SLOW_ENABLED false): slow patches. Non-matching heroes in a water patch are slowed and non-matching heroes in an air patch are slowed (new `TERRAIN_SLOW_PM` row, applied in `terrainSpeedPm`, capped by `TERRAIN_CAP_PM`); matching heroes keep today's bonus. Bump `SIM_VERSION`, re-record Arcade goldens and the Arcade balance baseline with the reason, add a test that fails without it. Blocked while the sim hold is on. MEASURED 2026-12-10 (dark-flags-light-terrain-measure): flag ON gives NO-GO (1v1 treenoc 39.9% under 40%, ishimi -5.7pp; 2v2 ouroth +9.8pp); only about half of harness matches are water or air stages; stays dark, retune is a separate idea.
- Closed 2026-12-22 (not built, see Outcome) slice C (sim yes): air diverts shots and fire hurts pieces. Remaining: air-divert half (fire half built dark, TERRAIN_FIRE_BURN_ENABLED, ideas/done/terrain-fire-burn-dark.md). In `projectile.ts` an air patch turns a shot's velocity by a fixed integer step per tick while inside (new event, e.g. `projectileDiverted`), and a fire patch deals a small periodic hp loss to non-fire heroes through `over-time.ts` (burn rules unchanged). Bump `SIM_VERSION`, re-record goldens and baseline, check `balance:compare` stalemates and the AI rock/patch avoidance in `ArcadeTactics`. Blocked while the sim hold is on; do after slice B so the two rebaselines are separate.


Progress 2026-12-10: slice C air divert landed dark (`shotDiverted`, `TERRAIN_AIR_DIVERT_ENABLED = false`, [done](../done/terrain-air-divert-dark-slice.md)); the `projectileDiverted` event, flag flip, bump and fire hurt remain.

Progress 2026-12-10 (later): the `projectileDiverted` event (kind 89) landed dark ([done](../done/terrain-projectile-diverted-event.md)); the flag flip, bump and fire hurt remain.

Progress 2026-12-10 (audio): `projectileDiverted` has its cue, the dash whoosh at 1.3x pitch and 0.5 gain ([done](../done/diverted-shot-audio-cue.md)); the flag flip, bump and fire hurt remain.

Progress 2026-12-10 (air divert measured): flag ON gives GO (marginal) in both gates, 1v1 41.3-57.2%, 2v2 max fiara -4.9pp; air stages only (about 25% of matches) ([done](../done/terrain-air-divert-measure.md)).

Progress 2026-12-10 (fire burn measured): flag ON (with withOverTime) is neutral in 1v1 (max 1.4pp) but 2v2 ishimi +7.2pp, and the withOverTime control is itself out of the 40-60% gate, so NO-GO for now; fire stages only (about 25% of matches) ([done](../done/terrain-fire-burn-measure.md)).

Progress 2026-12-11 (air divert 64-seed 2v2): GO, max move lavax -3.9pp on/off, stalemates and timeouts 0 to 0; the earlier fiara -4.9pp was 8-seed noise ([done](../done/terrain-air-divert-2v2-64seed.md)); flip, bump and re-records remain.

Progress 2026-12-11 (slow split, dark): water slow and air slow each have a default-false constant (`TERRAIN_WATER_SLOW_ENABLED`, `TERRAIN_AIR_SLOW_ENABLED`; `terrainSpeedPm` picks per stage through `slowOn`, `TERRAIN_SLOW_ENABLED` is kept but no longer read by `terrainSpeedPm`); SIM_VERSION unchanged (terrain-slow-split-dark).

Progress 2026-12-12 (air divert live): `TERRAIN_AIR_DIVERT_ENABLED = true`, SIM_VERSION 157; Arcade goldens and Arcade baselines re-recorded (reason: air divert live). Coordinator decisions (owner pre-approved autonomy): air divert only, one flag per bump, kept current direction (+1 vy for both teams). The `projectileDiverted` audio cue is the only view hook; no divert fx or lesson exists yet. Open: water slow and fire burn (dark, NO-GO), decision (4).

Owner decisions open (1)-(3) decided 2026-12-12 as above: (1) go-live order: air divert alone is the only measured GO; water slow and fire burn stay dark. (2) One flag flip per SIM_VERSION bump, so each rebaseline is separate. (3) Divert direction: +1 for both teams, or by team sign (terrain.ts:136). (4) Whether to delete `TERRAIN_SLOW_ENABLED` once the per-element flags exist.

Progress 2026-12-12 (air divert view): `AIR_DIVERT_VIEW_ENABLED = true`, lesson 10 now says "Shots that cross an air patch bend away." and advances on the `diverted` event (bridged from `projectileDiverted`, same event the gust fx uses); no src/core change (air-divert-view).

Progress 2026-12-12 (air divert help): Help "Reading the arena" and FUN-DESIGN 2.15 now describe the air divert (archon-terrain-rules-air-divert-help).
- Progress 2026-12-12: fire-burn flag re-measured against the live SIM 163 baseline, GO for a SIM_VERSION-bump flip: [terrain-fire-burn-remeasure-1212](../done/terrain-fire-burn-remeasure-1212.md).
- Progress 2026-12-12 (fire burn live): `TERRAIN_FIRE_BURN_ENABLED = true`, SIM_VERSION 164; Arcade goldens and baselines re-recorded (reason: fire-burn terrain go-live, SIM_VERSION 164).
- Progress 2026-12-13 (fire burn help): Help "Reading the arena" and lesson 8 say "A hero of another element standing on a fire patch is burned."; FUN-DESIGN 2.15 updated (archon-terrain-rules).

## Outcome

Shipped: merge 02db952f5; air divert live (SIM_VERSION 157), water slow and fire burn stay dark by owner-delegated decision.
