---
status: done
added: 2026-12-24
sim: no
size: M
priority: medium
class: bug
---

# Two players at one screen: remaining feedback still follows Player 1 only

After `local-two-player-words-and-sounds-1224`, fx lines, the screen-edge vignette, the reload chime, the low-health heartbeat, the spoken round summary and the card numbers still follow Player 1. In a local two-player fight neither player is "the" player. One-player, online, World Tour and training output stays the same.

## Places found (outside src/core) where feedback follows side 0 with two humans

Fix:

1. `scenes/arena-feeds.ts` `pollLowHealth`: the screen-edge vignette is Player 1's. It cannot say who, so it is off with two players (spoken low health already covers both).
2. `app/arcade-setup.ts`: the low-life heartbeat reads Player 1's health. A heartbeat cannot say whose, so it is off with two players.
3. `audio/arcade-audio.ts`: the reload chime follows team 0. It plays for both, at the team pitch the ready chime already uses.
4. `fx/defence-view.ts`: the heal chime is quieter for Player 2 and "Healed." names nobody.
5. `fx/defence-fx.ts`: "You parried." / "The enemy parried." and the guard break, charge and rooted lines.
6. `fx/weather-fx.ts`: "You called" / "The enemy called" weather.
7. `fx/weather-view.ts`: the charge chip shows Player 1's charge only. Off with two players (each action bar already has its Weather box with the fill).
8. `fx/terrain-fx.ts`: the "You stand on a patch" line is Player 1's only.
9. `fx/terrain-view.ts`: the buff badge is Player 1's only.
10. `fx/trap-fx.ts` `trapLabel`: Player 2's traps read "Foe".
11. `fx/trap-life-pips.ts`: the trap-timer marks are Player 1's only.
12. `fx/aim-view.ts`: only Player 1 gets an aim arrow.
13. `scenes/early-tag.ts`: "Tag ready in N seconds." for Player 1 only.
14. `hud/action-bar-view.ts`: the "Stunned / Rooted / Silenced" line is shown for Player 1 only.
15. `hud/round-result.ts`, `round-result-view.ts`: the card numbers and the spoken summary are Player 1's.

Leave:

- `views/character-view.ts` foe rim and pip on Player 2, `trap-life-pips.ts` swarm-tag shape: they tell the two fighters apart.
- `hud/action-bar-view.ts` Snag hint and tooltip, Strike cue words: the hint needs a Snag box, which two-player (arcade rules) does not have; the tooltip is for a pointer; the Strike cues are touch only (parked).
- `fx/sim-event-bridge.ts` lesson events (team 0): only training and the tutorial listen.
- Already both: swap feedback, Super hold, foe tray, announcer, round banners, tag view, cast and ready sounds, per-team HUD rows, gem pickups.
- Announcer `captured` lines: no capture in two-player.

## Outcome (2026-12-24)

All 15 "Fix" places above are done; the "Leave" list stands. One-player lines, keys and sounds are unchanged.

- Removed with two players, as they cannot say who: the screen-edge darkening, the low-health heartbeat, the one-player weather charge chip.
- Both players: reload chime (Player 2 at the team pitch), heal chime at full level, buff badge, aim arrow, trap timer marks, early-tag and stun lines.
- Named: heal, parry, guard break, charge, root, weather and patch lines; traps read "P1" / "P2".
- Result card and spoken summary give both players' numbers. The slab grows with its widest line, and a fourth line is set tighter so it stays above the action bars.

Tests: `src/game/fx/local-two-feedback.test.ts`, `src/game/hud/round-local-two.test.ts`, `src/game/hud/round-result-view.test.ts`, `src/game/hud/action-bar-view.test.ts`, `src/game/audio/arcade-audio.test.ts`, `src/game/scenes/arena-feeds.test.ts`, `tests/e2e/arcade-local.spec.ts`.

Real-game pictures at 1280x720 (PC): `.scratch/shots-first/1-p2-low-health.png`, `.scratch/shots/2-round-card.png`, `.scratch/shots/3-match-card.png`, `.scratch/shots/4-single-round-card.png`.

Not verified: the sounds were not heard; no screen reader was used; the trap text was not visible in the pictures (tests cover it); no picture with all of snags, traps and supers on the extras line.

Seen and left (one-player output was to stay as it is):

- One-player card: a fourth line ends below the slab, partly behind the action bar.
- The match card was pictured only part way through its fade-in; whether it reaches full strength in a real game was not checked.

