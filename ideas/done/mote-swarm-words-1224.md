---
status: done
added: 2026-12-24
sim: no
size: S
class: visual
priority: high
---

# Mote Swarm words and trap-timer mark placement (Wispera's minion, slice S3)

## Problem

Wispera's minion is called "Familiar" in the trap words, and her hero panel and action bar would name her Trap after her element ("Gust") with the ability switched on. The trap-timer marks in the lower left are also drawn on top of the first action slot's icon, for every trap kind. Parent: [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md).

## Proposed fix

Call it "Mote Swarm" wherever a player can read about it, with one sentence checked against the merged rules. All of it stays behind `MINIONS_ENABLED` (false). Place the trap-timer marks from the action bar's own layout instead of a fixed spot.

## Test

Unit tests beside each changed module; each fails without the change.

## Outcome

Mote Swarm words (flag off, `MINIONS_ENABLED` still false): name and one-sentence effect on her hero panel, Trap box, Help and Guide, her own trap cap, and four spoken lines ("is loose", "ran out", "was scattered", "faded"; no "is armed" line for the swarm). Tests: `src/game/app/mote-swarm-words.test.ts` and `mote-swarm-words-on.test.ts`. The switched-on words are tested with the flag mocked only; no screenshot shows them.

Trap-timer marks (live for every trap): they sit to the right of the action bar's top row, computed from the bar's own boxes (`src/game/hud/bar-spot.ts`), and above its right end if there is no room. A view with no bar (replay) keeps the old spot. Test: `src/game/fx/trap-life-pips.test.ts`. Still as before: the marks show team 0's traps, also when the local player is side 1 online.

Live fix, player-visible today and separate from the flag-off Mote Swarm words: the Trap box's tip showed the element trap's line for every hero with a signature trap (11 heroes on the shipped flags). The slot now carries the signature trap's own line (`signatureTrap`, `trapText`); heroes without one keep the element line. Test: `src/game/app/signature-trap-tips.test.ts`. The long Ember Flutter tip fits at 1280x720 (screenshot).

Also live and player-visible today: the Trap box read "0/2" for Pax, Lavax and Rokcore, whose traps the sim refuses once any trap of the team is out. It now reads "0/1", then full (`TRAP_HERO_CAPS`, held to the sim by `src/game/app/trap-cap-shown.test.ts`, which plants with every hero until refused). Help's Trap card no longer claims every trap fires when a foe steps near and names the three that need an empty field. The card (on the Guide page) fits across at 1280x720 (screenshot).

Two more live Help errors: the Trap card's wait read "10 s" for every trap and now reads the range from the sim's cooldowns ("10 to 16 s", `src/game/app/trap-help-cooldown.test.ts`); the lesson "let the enemy walk into it" is replaced by a line that is also true for the shielding and hunting traps.

Real-game shots (PC): `.scratch/shots/words-marks-normal-hero.png`, `words-marks-swarm.png` (swarm switched on in the served bundle for that run only), `words-tip-ember-flutter.png`, `words-help-lesson.png`, `words-help-trap-card.png`.
