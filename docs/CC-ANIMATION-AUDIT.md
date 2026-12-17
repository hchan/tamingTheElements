# Crowd-control and status animation audit (2026-11-28)

Audit slice of [ideas/done/crowd-control-animations.md](../ideas/done/crowd-control-animations.md). Presentation only; read-only
survey of `src/core/sim/systems/status.ts` (`StatusId`, lines 15-30) against the renderer. Rows 8 and 14-22 were refreshed against main `dbaf62844` (status-dot-view.ts since `d2c0e0c93`, bleed and static since `6c02d1d29`); other line numbers are as of main `70023c385` and may have drifted.

## What draws a status today

| Layer | File | Covers |
| --- | --- | --- |
| Body pose + overlay (start/hold/release) | `src/game/fx/cc-fx.ts`, `cc-fx-look.ts:3-32`, `cc-view.ts:192-200,322-334` | stun-family (reel, stagger, recoil, gust: from `stunLeft`), Snag root (`rootLeft`), mire (`mireLeft`), freeze (status 5), slow (6, 9), knockback fling |
| Feet ring | `src/game/fx/status-ring.ts:13` `RING_STATUSES = [5, 6, 7, 9, 10]` | freeze, slow, super speed, tide, daze |
| Hero loop + expiry burst | `src/game/fx/status-fx.ts:30-48` `STATUS_LOOKS` (ids 1-9, 16-22), `status-fx-view.ts:123-124` | ids 1-9, 16-22 |
| Over-time and roster loops | `src/game/fx/status-dot-view.ts:19` `DOT_LOOP_STATUSES` = 8, 14-22, `drawDotLoop` at `:21` | superArmour shell, ward, kindled, thorns, wound, burning, venom, mending, bleed, static |
| HUD chip icon + word | `src/game/hud/status-icons.ts:96-128` (`CC_ICONS`, `STATUS_WORD`) | dazed, iced, downed, silenced chips; burning, venom, mending, bleed, static, wound, thorns chips beside their in-world loops |
| Cleanse fx | `src/game/fx/cleanse-fx.ts` | the cleanse moment, not the status |

## Per status

| Id | Status | Source (sim) | Look on the hero today | Distinct animation? |
| --- | --- | --- | --- | --- |
| 1 | adrenaline | status.ts:16 | `STATUS_LOOKS[1]` loop + burst | yes |
| 2 | fireDance | status.ts:16 | `STATUS_LOOKS[2]` | yes |
| 3 | rockArmour | status.ts:16 | `STATUS_LOOKS[3]` | yes |
| 4 | translucent | status.ts:16 | `STATUS_LOOKS[4]` plus translucent flag | yes |
| 5 | tornado (the Classic freeze) | status.ts:16 | CC `locked` pose (`cc-view.ts:193`), ring 5 | yes |
| 6 | iceBlast (slow) | status.ts:16 | CC `drag` gait 0.75 (`cc-fx-look.ts:46`), ring 6 | yes |
| 7 | superSpeed | status.ts:18 | ring 7, `STATUS_LOOKS[7]` | yes |
| 8 | superArmour | status.ts:18 | `STATUS_LOOKS[8]` loop plus a second inner hex shell with plate-corner dots (`status-dot-view.ts:120-126`; dispatch `status-fx-view.ts:123-124`) | yes (no ring) |
| 9 | superSlow (tide) | status.ts:18 | CC `drag`, ring 9 | yes |
| 10 | dazed | cc.ts:37 | ring 10 (`status-ring.ts:26`) plus stun pose, because `applyCc` sets `stunUntil` (cc.ts:101) and `cc-fx.ts:173` reads it as `reel` | partial: ring plus generic reel, no daze-specific head sway or orbiting stars on the body |
| 11 | iced | cc.ts:37 | HUD chip only (`status-icons.ts:95`); body shows the generic reel pose via `stunUntil`; `cc-view.ts:193` keys freeze on id 5, not 11 | NO (no frost crust, frozen pose or crack release) |
| 12 | downed | cc.ts:37,243 | HUD chip only; generic reel pose | NO (no knocked-down pose or get-up beat) |
| 13 | silenced | cc.ts:37,203 | HUD chip only; the hero is not held (`hard` false, cc.ts:81), so nothing on the body | NO (nothing in-world) |
| 14 | ccWard (DR ward) | cc.ts:93,114 | hidden by design (no chip); `WARD_LOOK` (`status-fx.ts:51`) feeds a double seal ring at the feet with six turning ticks (`status-dot-view.ts:99-109`) | yes (in-world only) |
| 15 | kindled (Ember prime) | cc.ts:144 | hidden by design (no chip); `KINDLED_LOOK` (`status-fx.ts:49`) feeds one spark orbiting the chest on a faint ring on the caster (`status-dot-view.ts:110-119`) | yes (caster cue) |
| 16 | thorns | status.ts:26,55 | `STATUS_LOOKS[16]` (`status-fx.ts:41`); ten spikes bristling from the outline, breathing outwards (`status-dot-view.ts:85-98`); HUD chip `THORNS` (`status-icons.ts:128`) | yes |
| 17 | wound | wound.ts:25 | `STATUS_LOOKS[17]` (`status-fx.ts:42`); throbbing diagonal slash across the torso with a drip (`status-dot-view.ts:66-78`); HUD chip `WOUND` (`status-icons.ts:127`) | yes |
| 18 | burning | over-time.ts:20 | `STATUS_LOOKS[18]` (`status-fx.ts:43`); five flame licks off the shoulders plus embers (`status-dot-view.ts:26-39`); HUD chip `BURN` (`status-icons.ts:121`) | yes |
| 19 | venom | over-time.ts:20 | `STATUS_LOOKS[19]` (`status-fx.ts:44`); six drops sliding down the body and a pool at the feet (`status-dot-view.ts:40-52`); HUD chip `VENOM` (`status-icons.ts:122`) | yes |
| 20 | mending | over-time.ts:20 | `STATUS_LOOKS[20]` (`status-fx.ts:47`); five plus marks and motes drifting up (`status-dot-view.ts:53-65`); HUD chip `MEND` (`status-icons.ts:125`) | yes |
| 21 | bleed (live: `BLEED_ENABLED = true` since SIM_VERSION 166) | status.ts:32, over-time.ts:20 | `STATUS_LOOKS[21]` (`status-fx.ts:45`); three small flank cuts, each seeping a thin drip that runs down and fades (`drawBleed`, `status-dot-view.ts:138-149`; dispatch `:79-81`); HUD chip `BLEED` (`status-icons.ts:123`) | yes |
| 22 | static (dark by default: `STATIC_ENABLED`) | status.ts:34, over-time.ts:20 | `STATUS_LOOKS[22]` (`status-fx.ts:46`); seven crackling motes hopping round the body plus short ticks, no bolt zigzags (`drawStatic`, `status-dot-view.ts:151-164`; dispatch `:82-84`); HUD chip `SHOCK` (`status-icons.ts:124`) | yes |
| - | Snag root (not a StatusId; `rootUntil`) | snag.ts | rope view (`defence-fx.ts:44`), CC `snared` pose, glyph and release (`cc-fx-look.ts:8,13`) | yes |
| - | mire (trap slow, `trapSlowUntil`) | trap.ts | CC `mired` gait 0.6 | yes |
| - | knockback | `kbSpeed` | CC `flung` | yes |

## Gaps (flagged)

1. iced (11): no frost crust, frozen pose or crack release; renders as the generic reel. The existing `locked` look is keyed to id 5 (`cc-view.ts:193`) and is the obvious one to reuse.
2. downed (12): no fall / lie / rise beat.
3. silenced (13): no in-world cue at all (chip only).
4. dazed (10): ring exists; the body reads as the same reel as any stun, no per-status sway or orbiting motes.
5. Closed (2026-11-28, `d2c0e0c93`; bleed and static in `6c02d1d29`): burning, venom, mending, wound, thorns, bleed and static now have body loops (`status-dot-view.ts`).
6. Closed: kindled (15) has a caster-side orbiting spark (`status-dot-view.ts:110-119`).
7. Closed: superArmour (8) has a second inner shell (`status-dot-view.ts:120-126`).

Distinguishing hard-CC states needs the renderer to read the status ids (11-13) already exposed through `forEachStatus`; no sim change is needed for any gap above.
New CC abilities (the sim half of the idea) are not in this audit slice.
