# Crowd-control and status animation audit (2026-11-28)

Audit slice of [ideas/in-progress/crowd-control-animations.md](../ideas/in-progress/crowd-control-animations.md). Presentation only; read-only
survey of `src/core/sim/systems/status.ts` (`StatusId`, lines 15-30) against the renderer. Line numbers are as of main `70023c385`.

## What draws a status today

| Layer | File | Covers |
| --- | --- | --- |
| Body pose + overlay (start/hold/release) | `src/game/fx/cc-fx.ts`, `cc-fx-look.ts:3-32`, `cc-view.ts:192-200,322-334` | stun-family (reel, stagger, recoil, gust: from `stunLeft`), Snag root (`rootLeft`), mire (`mireLeft`), freeze (status 5), slow (6, 9), knockback fling |
| Feet ring | `src/game/fx/status-ring.ts:13` `RING_STATUSES = [5, 6, 7, 9, 10]` | freeze, slow, super speed, tide, daze |
| Hero loop + expiry burst | `src/game/fx/status-fx.ts:28-38` `STATUS_LOOKS` (ids 1-9 only), `status-fx-view.ts:90` | ids 1-9 |
| HUD chip icon + word | `src/game/hud/status-icons.ts:95-118` | dazed, iced, downed, silenced, burning, venom, mending (chips only) |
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
| 8 | superArmour | status.ts:18 | `STATUS_LOOKS[8]` only | weak (shared loop, no ring) |
| 9 | superSlow (tide) | status.ts:18 | CC `drag`, ring 9 | yes |
| 10 | dazed | cc.ts:37 | ring 10 (`status-ring.ts:26`) plus stun pose, because `applyCc` sets `stunUntil` (cc.ts:101) and `cc-fx.ts:173` reads it as `reel` | partial: ring plus generic reel, no daze-specific head sway or orbiting stars on the body |
| 11 | iced | cc.ts:37 | HUD chip only (`status-icons.ts:95`); body shows the generic reel pose via `stunUntil`; `cc-view.ts:193` keys freeze on id 5, not 11 | NO (no frost crust, frozen pose or crack release) |
| 12 | downed | cc.ts:37,243 | HUD chip only; generic reel pose | NO (no knocked-down pose or get-up beat) |
| 13 | silenced | cc.ts:37,203 | HUD chip only; the hero is not held (`hard` false, cc.ts:81), so nothing on the body | NO (nothing in-world) |
| 14 | ccWard (DR ward) | cc.ts:93,114 | hidden by design | n/a (hidden) |
| 15 | kindled (Ember prime) | cc.ts:144 | hidden by design; no prime cue found on the caster | NO (hidden, but a primed hit is unreadable) |
| 16 | thorns | status.ts:47,148 | no entry in `STATUS_LOOKS` (ids 1-9) or rings | NO |
| 17 | wound | wound.ts:20 | no entry | NO |
| 18 | burning | over-time.ts:18 | HUD chip `BURN` only (status-icons.ts:116); `status-fx.ts` header notes burn is not drawn | NO (flame licks wanted, see idle-element-auras) |
| 19 | venom | over-time.ts:18 | HUD chip `VENOM` only | NO |
| 20 | mending | over-time.ts:18 | HUD chip `MEND` only | NO |
| - | Snag root (not a StatusId; `rootUntil`) | snag.ts | rope view (`defence-fx.ts:44`), CC `snared` pose, glyph and release (`cc-fx-look.ts:8,13`) | yes |
| - | mire (trap slow, `trapSlowUntil`) | trap.ts | CC `mired` gait 0.6 | yes |
| - | knockback | `kbSpeed` | CC `flung` | yes |

## Gaps (flagged)

1. iced (11): no frost crust, frozen pose or crack release; renders as the generic reel. The existing `locked` look is keyed to id 5 (`cc-view.ts:193`) and is the obvious one to reuse.
2. downed (12): no fall / lie / rise beat.
3. silenced (13): no in-world cue at all (chip only).
4. dazed (10): ring exists; the body reads as the same reel as any stun, no per-status sway or orbiting motes.
5. burning (18), venom (19), mending (20), wound (17), thorns (16): chips (18-20) or nothing; no body overlay.
6. kindled (15): hidden prime has no caster-side cue.
7. superArmour (8): only the shared loop.

Distinguishing hard-CC states needs the renderer to read the status ids (11-13) already exposed through `forEachStatus`; no sim change is needed for any gap above.
New CC abilities (the sim half of the idea) are not in this audit slice.
