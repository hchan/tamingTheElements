---
status: idea
added: 2026-12-28
priority: medium
size: S
sim: no
---

# The numbers a player is shown about moves and heroes match what the fight does today

Training frame data for Supers and weather was last measured on 2026-12-24; the sim rules changed several times since. Check every shown number about a move or hero, measure the typed or recorded ones against the sim with the live rules, correct what is out of date and pin it with a test.

## Outcome

Measured headlessly at SIM_VERSION 189 with `{ ...DEFAULT_SIM_FLAGS, rulesetArcade: true }` (plus weather and assists where the number needs them).

Two shown numbers were wrong and are corrected:

- The "Spd" on a hero tile of the team select showed the raw data speed, not the walk speed after the hero's size. Twelve heroes differed (old to new): ishimi 7 to 6, rokcore 7 to 5, kindrel 8 to 8.7, nykra 7 to 6.8, quarrak 4 to 3.2, brazgor 5 to 4.2, glimmaw 6 to 6.2, durrok 7 to 6.6, zephra 8 to 8.9, abyssor 4 to 3.2, vortigal 7 to 6, umbrel 5 to 4.9. It is now read from a tick-0 match, as Life already was. Test: `src/ui/screens/roster-tile-speed.test.ts`.
- The Training Assist row added the whole 600 tick cooldown after the partner's stay, although the cooldown starts at the call. Recovery and total, old to new: pax 600 and 670 to 530 and 600, rokcore 600 and 660 to 540 and 600, fiara 600 and 680 to 520 and 600. The row is not reachable by players today (Training starts without a partner). Test: `src/game/app/training-assist-row-sim.test.ts`.

Found right: the Super rows of all 24 heroes, the weather row, the frame trace table (its tests pass, no regeneration), the Adrenaline, Rock Armour and Super armour percentages, the element bonus in the lesson text, the gem, weather, trap and Mote Swarm numbers; ability tooltips and Guide cards are computed.

Not covered: no browser run, so the hero tile was not looked at on screen.

## Files

- src/game/app/training-frame-data.ts
- src/game/app/training-frame-data.test.ts
- src/game/app/training-panel-view.dom.test.ts
- src/game/app/training-assist-row-sim.test.ts
- src/ui/screens/roster-hero-info.ts
- src/ui/screens/roster-render.ts
- src/ui/screens/roster-tile-speed.test.ts
