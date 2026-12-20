# Crowd-control and status animation audit (2026-11-28)

Audit slice of [ideas/in-progress/crowd-control-animations.md](../ideas/in-progress/crowd-control-animations.md). Presentation only; read-only
survey of `src/core/sim/systems/status.ts` (`StatusId`, ids 1-24) against the renderer. Rows 8 and 14-22 were refreshed against main `dbaf62844` (status-dot-view.ts since `d2c0e0c93`, bleed and static since `6c02d1d29`); other line numbers are as of main `70023c385` and may have drifted.

## What draws a status today

| Layer | File | Covers |
| --- | --- | --- |
| Body pose + overlay (start/hold/release) | `src/game/fx/cc-fx.ts`, `cc-fx-look.ts`, `cc-view.ts` and `cc-view-painters.ts` | stun-family (reel, stagger, recoil, gust: from `stunLeft`), Snag root (`rootLeft`), mire (`mireLeft`), freeze (status 5), slow (6, 9), knockback fling |
| Feet ring | `src/game/fx/status-ring.ts` `RING_STATUSES = [5, 6, 7, 9, 10]` | freeze, slow, super speed, tide, daze |
| Hero loop + expiry burst | `src/game/fx/status-fx.ts` `STATUS_LOOKS` (ids 1-9, 16-22), `status-fx-view.ts` | ids 1-9, 16-22 |
| Over-time and roster loops | `src/game/fx/status-dot-view.ts` `DOT_LOOP_STATUSES` = 8, 14-22, `drawDotLoop` | superArmour shell, ward, kindled, thorns, wound, burning, venom, mending, bleed, static |
| HUD chip icon + word | `src/game/hud/status-icons.ts` (`CC_ICONS`, `STATUS_WORD`) | dazed, iced, downed, silenced chips; burning, venom, mending, bleed, static, wound, thorns chips beside their in-world loops |
| Cleanse fx | `src/game/fx/cleanse-fx.ts` | the cleanse moment, not the status |

## Per status

| Id | Status | Source (sim) | Look on the hero today | Distinct animation? |
| --- | --- | --- | --- | --- |
| 1 | adrenaline | status.ts | `STATUS_LOOKS[1]` loop + burst | yes |
| 2 | fireDance | status.ts | `STATUS_LOOKS[2]` | yes |
| 3 | rockArmour | status.ts | `STATUS_LOOKS[3]` | yes |
| 4 | translucent | status.ts | `STATUS_LOOKS[4]` plus translucent flag | yes |
| 5 | tornado (the Classic freeze) | status.ts | CC `locked` pose (`cc-view.ts`), ring 5 | yes |
| 6 | iceBlast (slow) | status.ts | CC `drag` gait 0.75 (`cc-fx-look.ts` `CC_HOLDS`), ring 6 | yes |
| 7 | superSpeed | status.ts | ring 7, `STATUS_LOOKS[7]` | yes |
| 8 | superArmour | status.ts | `STATUS_LOOKS[8]` loop plus a second inner hex shell with plate-corner dots (`status-dot-view.ts`; dispatch `status-fx-view.ts`) | yes (no ring) |
| 9 | superSlow (tide) | status.ts | CC `drag`, ring 9 | yes |
| 10 | dazed | cc.ts | ring 10 (`status-ring.ts`) plus stun pose, because `applyCc` sets `stunUntil` (cc.ts) and `cc-fx.ts` reads it as `reel` | partial: ring plus generic reel, no daze-specific head sway or orbiting stars on the body |
| 11 | iced | cc.ts | HUD chip only (`status-icons.ts`); body shows the generic reel pose via `stunUntil`; `cc-view.ts` keys freeze on id 5, not 11 | NO (no frost crust, frozen pose or crack release) |
| 12 | downed | cc.ts | HUD chip only; generic reel pose | NO (no knocked-down pose or get-up beat) |
| 13 | silenced | cc.ts | HUD chip only; the hero is not held (`hard` false, cc.ts), so nothing on the body | NO (nothing in-world) |
| 14 | ccWard (DR ward) | cc.ts | hidden by design (no chip); `WARD_LOOK` (`status-fx.ts`) feeds a double seal ring at the feet with six turning ticks (`status-dot-view.ts`) | yes (in-world only) |
| 15 | kindled (Ember prime) | cc.ts | hidden by design (no chip); `KINDLED_LOOK` (`status-fx.ts`) feeds one spark orbiting the chest on a faint ring on the caster (`status-dot-view.ts`) | yes (caster cue) |
| 16 | thorns | status.ts | `STATUS_LOOKS[16]` (`status-fx.ts`); ten spikes bristling from the outline, breathing outwards (`status-dot-view.ts`); HUD chip `THORNS` (`status-icons.ts`) | yes |
| 17 | wound | wound.ts | `STATUS_LOOKS[17]` (`status-fx.ts`); throbbing diagonal slash across the torso with a drip (`status-dot-view.ts`); HUD chip `WOUND` (`status-icons.ts`) | yes |
| 18 | burning | over-time.ts | `STATUS_LOOKS[18]` (`status-fx.ts`); five flame licks off the shoulders plus embers (`status-dot-view.ts`); HUD chip `BURN` (`status-icons.ts`) | yes |
| 19 | venom | over-time.ts | `STATUS_LOOKS[19]` (`status-fx.ts`); six drops sliding down the body and a pool at the feet (`status-dot-view.ts`); HUD chip `VENOM` (`status-icons.ts`) | yes |
| 20 | mending | over-time.ts | `STATUS_LOOKS[20]` (`status-fx.ts`); five plus marks and motes drifting up (`status-dot-view.ts`); HUD chip `MEND` (`status-icons.ts`) | yes |
| 21 | bleed (live: `BLEED_ENABLED = true` since SIM_VERSION 166) | status.ts, over-time.ts | `STATUS_LOOKS[21]` (`status-fx.ts`); three small flank cuts, each seeping a thin drip that runs down and fades (`drawBleed`, `status-dot-view.ts`); HUD chip `BLEED` (`status-icons.ts`) | yes |
| 22 | static (live since SIM_VERSION 170: `STATIC_ENABLED`) | status.ts, over-time.ts | `STATUS_LOOKS[22]` (`status-fx.ts`); seven crackling motes hopping round the body plus short ticks, no bolt zigzags (`drawStatic`, `status-dot-view.ts`); HUD chip `SHOCK` (`status-icons.ts`) | yes |
| 23 | blinded (dark: no hero applies it; `arcade/cc.ts`) | status.ts, arcade/cc.ts | no body look yet; HUD chip `BLIND` (`status-icons.ts`) | chip only |
| 24 | frozen (dark: no hero applies it; `arcade/cc.ts`) | status.ts, arcade/cc.ts | no body look yet; HUD chip `FROZEN` (`status-icons.ts`) | chip only |
| - | Snag root (not a StatusId; `rootUntil`) | snag.ts | rope view (`defence-fx.ts`), CC `snared` pose, glyph and release (`cc-fx-look.ts`) | yes |
| - | mire (trap slow, `trapSlowUntil`) | trap.ts | CC `mired` gait 0.6 | yes |
| - | knockback | `kbSpeed` | CC `flung` | yes |

## Gaps (flagged)

1. iced (11): no frost crust, frozen pose or crack release; renders as the generic reel. The existing `locked` look is keyed to id 5 (`cc-view.ts`) and is the obvious one to reuse.
2. downed (12): no fall / lie / rise beat.
3. silenced (13): no in-world cue at all (chip only).
4. dazed (10): ring exists; the body reads as the same reel as any stun, no per-status sway or orbiting motes.
5. Closed (2026-11-28, `d2c0e0c93`; bleed and static in `6c02d1d29`): burning, venom, mending, wound, thorns, bleed and static now have body loops (`status-dot-view.ts`).
6. Closed: kindled (15) has a caster-side orbiting spark (`status-dot-view.ts`).
7. Closed: superArmour (8) has a second inner shell (`status-dot-view.ts`).

Distinguishing hard-CC states needs the renderer to read the status ids (11-13) already exposed through `forEachStatus`; no sim change is needed for any gap above.
New CC abilities (the sim half of the idea) are not in this audit slice.
