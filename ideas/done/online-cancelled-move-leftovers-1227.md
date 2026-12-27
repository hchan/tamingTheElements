---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Online: a move that was taken back leaves nothing on screen

Online shows the local guess first. When the other player's late input changes the past, a move, hit or super already shown may never have happened.
Known gap: a super taken back that way can leave its drawn area up for its normal length. Other effects have not been checked.

- Goal: go through every event-driven effect, banner, HUD call and looping sound, and find which stay after their event is taken back, or show twice.
- Fix those a player would notice (about a quarter of a second or longer, or anything that misstates the fight). Leave short sparks alone, with the reason.
- Test: a local test that shows an event, takes it back, and finds nothing left; it fails without the fix.
- Acceptance: a table of effect, result and evidence in the Outcome. Mac only, no sim rule change.

## Outcome (2026-12-27)

Offline play is untouched: only the online session takes events back. `PlayOnce` (`src/game/net/play-once.ts`) now does both jobs: a one-off that comes back within the rollback window on another tick with the same attacker, target and so on is shown once; a lasting one that does not come back in the same update is announced (`src/game/net/withdrawn.ts`) and its view takes it down.

| Effect | Result | Evidence (under `src/game/`) |
| --- | --- | --- |
| Moved hit sparks, sounds, damage numbers, tag calls, super cuts | shown once | `net/play-once.ts` (`ONE_OFF`, `cameBack`) |
| Super cut-in, burst, portrait, wind-up glow | taken down | `fx/super-view.ts` (`cancelSuperCut`), `fx/super-burst-view.ts`, `views/pose-vfx.ts` (`stopSuper`) |
| K.O. wash, camera punch, fall ghost, K.O. banner, PERFECT | taken down | `fx/shock-view.ts` (`cancelWash`), `fx/arena-pan.ts` (`cancelKoPunch`), `views/pose-layer.ts`, `hud/round-announcer.ts` (`withdraw`) |
| HYPER call and chain count | taken down, chain steps back | `fx/event-fx.ts` (`withdraw`), `fx/hyper-counter-view.ts` (`undo`) |
| Result card super count | corrected | `hud/round-result.ts` (`withdraw`) |
| Weather called line ("Rain!", 1.5 s) | taken down | `fx/weather-view.ts` (`uncall`), `fx/weather-fx.ts` (`withdraw`) |
| Cleanse burst (0.9 s) | taken down | `fx/cleanse-view.ts` |
| Phantom hit sparks and damage numbers, guard and parry pops, shake | left: under about 1 s, and the health bars are already right | `fx/event-fx.ts` (`withdraw`) |
| Gem, trap swarm and terrain bursts | left: particles under 0.8 s, rarely taken back | `fx/gem-burst.ts` (`BURST_LIFE`) |
| Bench chip number (partner Cleanse, tag boost) | left: a small number on the bench chip; no case seen in the tag calls measured | `hud/bench-support-markers.ts` (`MARKER_TICKS`) |
| Sounds and screen-reader lines already played | left: cannot be unplayed (cast sounds are another work package) | |
| Weather tint and badge, combo counter, health, status icons | already right: drawn from state each frame | `fx/weather-view.ts` (`draw`) |
| Painted super damage area (up to the super's whole length) | taken down; a cast that only moves keeps the first start, so its box can run up to 8 ticks (160 ms) off: left | `fx/super-area.ts` (`withdraw`), `fx/super-area-view.ts` |

Measured on 24 local bot matches with rollback (latency 4 ticks, jitter 2, loss 2 %): hit events shown 2371 before and 2333 after, for 2271 real; tag calls 159 before and 158 after, for 158 real. The rest were hits that never happened.

Tests (each was seen to fail with its fix removed): `src/game/net/play-once.test.ts`, `src/game/net/withdrawn.test.ts`, `src/game/views/pose-layer-withdrawn.test.ts`, `src/game/fx/phaser-fx-sink-cancel.test.ts`, `src/game/fx/weather-view.test.ts`, `src/game/fx/cleanse-view.test.ts`, `src/game/hud/round-view.test.ts`, `src/game/fx/super-area-withdrawn.test.ts`.

Untested: no browser run, screenshot or live online match.
