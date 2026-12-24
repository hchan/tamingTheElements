---
status: idea
added: 2026-12-24
sim: no
size: S
class: visual
priority: high
---

# Mote Swarm words and trap-timer mark placement (Wispera's minion, slice S3)

## Problem

Wispera's minion is called "Familiar" in the trap words, and her hero panel and action bar would name her Trap after her element ("Gust") with the ability switched on. The trap-timer marks in the lower left are also drawn on top of the first action slot's icon, for every trap kind. Parent: [archon-adept-minion-foundation](archon-adept-minion-foundation.md).

## Proposed fix

Call it "Mote Swarm" wherever a player can read about it, with one sentence checked against the merged rules. All of it stays behind `MINIONS_ENABLED` (false). Place the trap-timer marks from the action bar's own layout instead of a fixed spot.

## Test

Unit tests beside each changed module; each fails without the change.

## Progress

Part 1 (the words) is in: `src/game/app/mote-swarm-words.test.ts` and `mote-swarm-words-on.test.ts`. Part 2 (move the marks) waits for the look slice (mote-swarm-look-1224) to merge, since it holds `trap-life-pips.ts`.
Her box also counts against her own cap (read from `MINION_ROWS`). Still open: true spoken lines for placing and ending the swarm, held back because `src/game/a11y/announcer.ts` is being changed by board-followups-1224.

## Outcome

Live fix, player-visible today and separate from the flag-off Mote Swarm words: the Trap box's tip showed the element trap's line for every hero with a signature trap (11 heroes on the shipped flags). The slot now carries the signature trap's own line (`signatureTrap`, `trapText`); heroes without one keep the element line. Test: `src/game/app/signature-trap-tips.test.ts`. The tip box fit at 1280x720 is still to be checked by screenshot.

Also live and player-visible today: the Trap box read "0/2" for Pax, Lavax and Rokcore, whose traps the sim refuses once any trap of the team is out. It now reads "0/1", then full (`TRAP_HERO_CAPS`, held to the sim by `src/game/app/trap-cap-shown.test.ts`, which plants with every hero until refused). Help's Trap card no longer claims every trap fires when a foe steps near and names the three that need an empty field. The card at 1280x720 is still to be checked by screenshot.
