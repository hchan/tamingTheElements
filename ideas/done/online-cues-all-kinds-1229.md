---
status: done
added: 2026-12-29
priority: high
size: M
sim: no
class: bug
---
# Are the other online cues safe from rollback?

`rollback-run-stun-break-1229` found BREAK FREE missing for a third of the breaks because the client worked it out from what it
remembered of an earlier tick. List every sound, call-out, announcer line, HUD flash and effect that depends on remembered
state, measure each cue kind headlessly under rollback against a straight run of the confirmed inputs, and fix what a player
would notice. No rule, hash, golden or SIM_VERSION change.

## Audit: what remembers an earlier tick

Online, `PlayOnce` already stops the same event being handed on twice. A rollback still hands a corrected event on late,
with an older tick than events already shown, and it moves the things that are read from the view.

| Where | What it remembers | After a rollback |
|---|---|---|
| `fx/defence-fx` (parry, guard break, perfect dodge, snag) | newest (tick, seq) shown | skips a late event |
| `fx/terrain-fx`, `fx/clash-fx`, `fx/weather-fx` | newest (tick, seq) shown | skips a late event |
| `hud/round-announcer` | newest (tick, seq) shown | skips a late event; a corrected winner is dropped by `PlayOnce` |
| `audio/cast-sounds` `CastDetector` | casts heard by exact ready tick | a moved cast sounds twice |
| `audio/cast-sounds` `ReadyChimeThrottle` | whether the slot has chimed | a correction shown after the cooldown ended is silent (fixed; only cooldowns of 2 s or more chime) |
| `audio/arcade-cues` `MovedStingers`, reload chime | recent casts | already rollback-aware |
| `fx/event-fx` | ids seen; the last hit, to pair its stop | forgets withdrawn events; see leftovers |
| `a11y/announcer` `meterBars` | super bars already announced | see leftovers |
| `audio/cast-sounds` `ReadyDetector` | (compared the ready tick with the wrong clock) | early or missing chime, offline too (fixed) |
| `a11y/announcer` `LowHealthWatch` | armed latch with a wide re-arm gap | no fault measured |
| `fx/heal-fx` `HealWatch` | the hp of the last frame | a hit taken back reads as a heal (false "Healed.", chime, pulse) |
| `fx/ability-aura-view`, `fx/sting-fx` (cast effects and words) | the ready tick of the last frame | a moved cast shows twice |
| `audio/arcade-cues` `ChimeRippleWatch` | each trap's stage of the last frame | can repeat; see leftovers |
| round result card | replaced by the confirmed count | heals itself |
| freeze, cleanse clock, CC, bench, trap, tag and super views, aura rings | present state or render time | heal themselves |

## Outcome

Fixed (no rule, hash, golden, SIM_VERSION or `src/core` change). Faults a player would notice:

- A parry, guard break, perfect dodge, dash, clash, rock block or weather call that arrived late was never shown
  (`src/game/fx/late-events.test.ts`, `src/game/app/online-cues-rollback.test.ts`).
- A round result corrected to the other side was never called (`src/game/net/play-once.test.ts`,
  `src/game/fx/late-events.test.ts`).
- Snag, trap and hazard warning cues sounded twice (`src/game/net/play-once.test.ts`).
- "Healed." was said, chimed and pulsed for health given back by a correction (`src/game/fx/heal-fx.test.ts`).
- Cast sounds, effects and words came twice (`src/game/audio/cast-sounds.test.ts`,
  `src/game/fx/ability-aura-view.cast.test.ts`, `src/game/fx/sting-fx-mount.test.ts`).
- The ready-again chime was silent after a shift, and compared the wrong clock, offline too: it was early or missing once a
  match had freezes (`src/game/audio/cast-sounds.test.ts`). With that fixed every short cooldown chimed (32,754 owed against
  8,782 before, same 120 matches), which was noise, so a slot now chimes only when its cooldown (cast to ready, game clock)
  is at least 2 s (`READY_MIN_COOLDOWN_TICKS`): see the table below. The length is the slot's own, so a rollback shift does
  not change it. Super and the elemental reload chime are unchanged.
- A result corrected to the other side kept the first fanfare and never played the other one
  (`src/game/audio/audio-manager.test.ts`, `src/game/audio/moved-stingers.test.ts`).
- A Snag whose reason was corrected on the same tick (guarded and rooted, either way) was not shown
  (`src/game/fx/defence-fx.test.ts`).

## Ready chime by cooldown length

Ready chimes owed in the 120 matches below (705,319 ticks, 14,106 s), by the minimum cooldown a slot needs to chime.
The counts add both screens of each match; one screen hears half. Team 0 and team 1 are the two sides.

| Minimum | Team 0 | Team 1 | Total | A second, both screens | A second, one screen |
|---|---|---|---|---|---|
| none | 16352 | 16402 | 32754 | 2.32 | 1.16 |
| 1 s | 8820 | 8414 | 17234 | 1.22 | 0.61 |
| 2 s (chosen) | 3704 | 3912 | 7616 | 0.54 | 0.27 |
| 3 s | 3310 | 3346 | 6656 | 0.47 | 0.24 |
| 4 s | 1770 | 1918 | 3688 | 0.26 | 0.13 |
| 5 s | 1702 | 1678 | 3380 | 0.24 | 0.12 |

2 s is the smallest whole number of seconds at 0.6 a second or less.

## Measured

Headless, two `LockstepSession`s on a lossy link (five profiles, input delay 1 to 3), 1 to 3 heroes a side from the whole
roster, against a straight run of the confirmed inputs. 120 mixed matches: 705,319 ticks, 306,890 rollbacks, none diverged.
`predicted` is a cue for something that never happened; it cannot be taken back and is not a fault.
"Before" is the views as they were, "after" with the fixes (`TTE_CUE_MATCHES=30 TTE_CUE_FROM=1,31,61,91`).

| Cue | Before: owed / once / never / twice / predicted | After: owed / once / never / twice / predicted |
|---|---|---|
| `round:roundStarted` | 490 / 490 / 0 / 0 / 0 | 490 / 490 / 0 / 0 / 0 |
| `round:fight` | 490 / 490 / 0 / 0 / 0 | 490 / 490 / 0 / 0 / 0 |
| `round:ko` | 108 / 108 / 0 / 0 / 2 | 108 / 108 / 0 / 0 / 2 |
| `stinger:ko` | 108 / 108 / 0 / 0 / 2 | 108 / 108 / 0 / 0 / 2 |
| `round:roundEnded` | 274 / 274 / 0 / 0 / 0 | 274 / 274 / 0 / 0 / 0 |
| `round:timeOver` | 168 / 168 / 0 / 0 / 0 | 168 / 168 / 0 / 0 / 0 |
| `round:matchEnded` | 20 / 20 / 0 / 0 / 0 | 20 / 20 / 0 / 0 / 0 |
| `event:tagIn` | 3472 / 3472 / 0 / 0 / 213 | 3472 / 3472 / 0 / 0 / 213 |
| `say:superStarted` | 2196 / 2187 / 0 / 9 / 49 | 2196 / 2187 / 0 / 9 / 49 |
| `stinger:superStarted` | 2196 / 2187 / 0 / 9 / 49 | 2196 / 2187 / 0 / 9 / 49 |
| `defence:guarded` | 840 / 835 / 4 / 1 / 276 | 840 / 839 / 0 / 1 / 276 |
| `defence:parried` | 1324 / 1311 / 13 / 0 / 49 | 1324 / 1324 / 0 / 0 / 51 |
| `defence:perfectDodge` | 1316 / 1304 / 12 / 0 / 26 | 1316 / 1316 / 0 / 0 / 26 |
| `clash:clash` | 1930 / 1929 / 1 / 0 / 26 | 1930 / 1929 / 0 / 1 / 24 |
| `defence:dashed` | 32204 / 31751 / 453 / 0 / 106 | 32204 / 32204 / 0 / 0 / 106 |
| `terrain:projectileBlocked` | 2624 / 2611 / 8 / 5 / 52 | 2624 / 2617 / 0 / 7 / 52 |
| `terrain:terrainSwap` | 806 / 801 / 5 / 0 / 4 | 806 / 805 / 0 / 1 / 4 |
| `weather:weatherChanged` | 1298 / 1296 / 1 / 1 / 11 | 1298 / 1297 / 0 / 1 / 11 |
| `event:weatherEnded` | 764 / 764 / 0 / 0 / 1 | 764 / 764 / 0 / 0 / 1 |
| `stinger:trapPlaced` | 4764 / 4754 / 0 / 10 / 47 | 4764 / 4764 / 0 / 0 / 45 |
| `stinger:trapArmed` | 4718 / 4714 / 0 / 4 / 10 | 4718 / 4718 / 0 / 0 / 10 |
| `say:trapTriggered` | 2967 / 2967 / 0 / 0 / 26 | 2967 / 2966 / 0 / 1 / 26 |
| `stinger:snag` | 358 / 349 / 0 / 9 / 38 | 358 / 351 / 0 / 7 / 36 |
| `stinger:hazardWarn` | 1378 / 1372 / 0 / 6 / 1 | 1378 / 1378 / 0 / 0 / 1 |
| `event:gemTaken` | 518 / 518 / 0 / 0 / 16 | 518 / 518 / 0 / 0 / 16 |
| `say:died` | 298 / 298 / 0 / 0 / 7 | 298 / 298 / 0 / 0 / 7 |
| `state:lowHealth` | 216 / 216 / 0 / 0 / 0 | 216 / 216 / 0 / 0 / 0 |
| `state:ready` | 8782 / 8618 / 156 / 8 / 61 | 7616 / 7514 / 93 / 9 / 77 |
| `state:cast` | 38984 / 38088 / 29 / 867 / 610 | 38976 / 38576 / 34 / 366 / 609 |
| `hit:hitConfirmed` | 13684 / 13678 / 1 / 5 / 642 | 13684 / 13678 / 1 / 5 / 642 |
| `hit:hitStop` | 15794 / 15588 / 193 / 13 / 746 | 15794 / 15588 / 193 / 13 / 746 |

- Heals (`state:healed`, first 30 matches): before 508 owed / 497 once / 1 never / 10 twice / **190 predicted**, after
  508 / 500 / 1 / 7 / **13**. All 120 after: 2148 / 2121 / 7 / 20 / 42.
- Guard break (`TTE_CUE_STYLE=turtle`, 20 matches): 110 owed, 110 once, 0 never, 0 twice.
- Sudden death (`TTE_CUE_STYLE=sudden`, 10 matches of 14000 ticks): 6 round starts owed, 6 once.
- Stun and stagger: guard break above, `recovered` 7370 owed / 7354 once / 0 never / 16 twice (nothing player-facing hangs
  on the repeat), and BREAK FREE from `rollback-run-stun-break-1229`. Crowd-control events are off by default and not counted.

## Leftovers (small, not fixed)

- `a11y/announcer` `meterBars`: a predicted super bar that a rollback takes back leaves the latch set, so "Super ready" is not
  said for the real one. Screen-reader text only.
- `fx/event-fx` `hitStop`: the shake and jitter pair with the latest hit seen, so a stop that arrives behind a later hit has
  neither (about 1% of hits online). The K.O. shake and wash do not depend on the pairing.
- A predicted `matchEnded` that is taken back leaves the result card up until the next round.
- `superStarted` (and the other cues that leave a trace): taken back and returned on a later update, it is shown and heard
  again. The first showing was taken down, which is the designed behaviour of `PlayOnce`.
- Moved cues that are not on `PlayOnce`'s one-off list can show twice (patch entered or left, super ended, combo ended,
  swapped, meter level, elemental cast, charge started). `chargeStarted` stays off the list on purpose: the pose layer tracks
  the charge flag from `chargeStarted` and `chargeEnded`.
- A result that flips to the other side and back again within the window is not passed on the third time.
- A predicted cast that is taken back and then made for real more than a rollback window away sounds twice (the first sound
  cannot be taken back); the harness counts it as `twice`.
- `audio/arcade-cues` `ChimeRippleWatch`: a trap a rollback takes back to stage 1 and returns to stage 2 ripples twice.
- `fx/heal-fx`: a few heal lines are still for something only predicted (or damage lowered in place, with no event taken
  back); and a real heal in the same update as a taken-back hit on the same fighter is not called.
- `fx/clash-fx`: a clash whose predicted winner is corrected keeps the first burst (the harness does not key on the winner).
