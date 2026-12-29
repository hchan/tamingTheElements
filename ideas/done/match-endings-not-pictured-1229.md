---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: qa
---

# Match endings and Reduce motion cues nobody has pictured

## Goal

Look at three states in the real game at 1280x720 and judge them as a player, fixing only drawing or wording faults (no sim
change):

1. The end of a match that finishes drawn on rounds.
2. The time-over card in a two-player local match: does it name the right side for each player?
3. The Run trail, the stun break (BREAK FREE) and the time-over card with Reduce motion on.

## Outcome (2026-12-29)

All three were reached on the PC with a temporary spec (long gate: visual; removed afterwards).

1. Drawn match, two players, through sudden death: "DRAW / TIME OVER" round cards (rounds 1-1, 2-2), a "MATCH / DRAW / FINAL
   ROUNDS 3-3" card, and a results page with NO WINNER, both heroes the same size and every button inside the window. One
   fault: the result line read "Player 1 (Fiara (fire)) against Player 2 (Sindarosa (fire)).", brackets inside brackets. It
   now reads "Player 1: Fiara (fire). Player 2: Sindarosa (fire)." and was pictured again
   (`src/game/app/arcade-results-view.test.ts`, `src/game/app/arcade-versus-hint-mount.dom.test.ts`).
2. Time over, two players, 3v3: the card named Player 1 when Player 2 was hurt and Player 2 when Player 1 was hurt, with the
   matching rounds, health and pips; the match card and results page agreed (P2 WINNER, Rounds 1-2). No fault.
3. Reduce motion: the run shows two still chevrons behind the hero and no streak; BREAK FREE stays where it first appears and
   the break shards fade without bursting outwards (they stay round the hero as it runs); the time-over card appears in place
   with no fade or slide. No fault.

Seen and left alone: the first-match tips card is still fading when the first time-over card appears (it is told to leave
then). Not checked: four faint still lines under the hero during the break look like the knocked-back marks
(`src/game/fx/cc-fx-parts.ts`, `flung`), which are drawn on the left whatever way the hero was thrown.
