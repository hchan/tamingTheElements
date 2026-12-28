---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The computer opponent dances instead of hitting on Hard, never presses five heroes' first move, and often attacks where it cannot hit

## Goal

Measure the computer on Easy, Normal and Hard, 1v1 and 2v2, for the 24 released heroes: which moves it uses, how long it idles while able to act, and how many attacks cannot hit. Measured 2026-12-28 on main 8e0a9b0647 (headless, computer on both sides, launcher flags). Not a win-rate run.

## Files

- src/core/agents/scripted-ai/arcade.ts, arcade-ai-wall.ts, arcade-ai.ts, arcade-kit.ts (fixes; all change the simulation)
- src/core/agents/scripted-ai/attack.ts, index.ts (causes; keep the legacy rule `melee-range-axes` as it is and fix on the Arcade side)

## Progress

Sample: 1248 fights (8 opponent offsets x 3 levels x 1v1 and 2v2), 3,699,131 ticks, fight cap 3000 ticks. The probe was a scratch script and is not committed.

| Measure | Easy | Normal | Hard |
|---|---|---|---|
| Eligible time in stretches of 2 s or more with no attack, inside a 128 px box | 9.8% | 3.3% | 11.9% |
| Attacks that could not hit (estimate: ray or box test) | 0.6% (97/15728) | 7.1% (2269/31959) | 9.4% (2749/29328) |

- Primary uses E/N/H (ready 95-100% of the time): Fiara `fire-heal` 1/5/3, Ishimi `circus-of-slime` 3/22/18, Morblass `ice-blast` 1/8/8, Pax `adrenaline` 2/8/58, Rokcore `rock-armour` 0/6/8. Their other ability is used hundreds to thousands of times.
- Every other move of every released hero is used on Normal and Hard (ability, Super, trap, weather, guard, dash, tag, assist, elemental, cleanse). Bench heal: never only for Echo and Morblass (Normal) and Rokcore (Hard), probably situational. Easy never using Super, elemental, cleanse, run, assist and bench heal is on purpose.
- Longest idle stretches (ticks, 50 per second): Nykra Hard 1000 (some still), 600 pacing with 155 turns; Vortigal Hard 671; Pax Hard 575 pacing, 261 turns; Brazgor Hard 494 pacing; Umbrel Normal 483 still; Zephra Normal 438 still; Kindrel Normal 419 into a wall. Hard idle share by hero: Nykra 47%, Abyssor 41%, Vortigal 31%, Brazgor 29%, Durrok 27%.
- Attacks that could not hit, worst: Kindrel `ember-bite` 32% of 3279 (Hard 48%), Glimmaw `lure-orb` 27% of 2801, Abyssor `abyssal-pull` 16% of 749, Cyclonius `wind-cone` 14% of 6318, Glimmaw `abyss-flash` 14%. Lunging moves read 8% but the test ignores the lunge, so they are not counted as findings.

Findings, most visible first:

1. Hard melee fighters step in and out of each other and do not attack. `arcade.ts:371-374` and `arcade-ai-wall.ts:41-44` step apart as soon as boxes overlap; the melee range rule (`attack.ts:72-76`, corner to corner) only reads "in range" when they overlap deeply. Traced tick by tick (Pax against Brazgor): 4 ticks in, 4 ticks out, for 11 s. Certain. Trial on 104 Hard fights with both Hard wall-hold and step-apart switched off for melee-capable heroes: idle share 10.6% to 1.5%, ability uses +19%. The step-apart switch alone changes nothing (10.4%), so both places matter.
2. The computer has no rule that presses the first move of five heroes. `attack.ts:93` (`primaryInRange`) is false for buff, heal and debuff primaries, `arcade-kit.ts:68` has no press for them (a heal is only held back), and `index.ts:186` offers a shot only for `range`. The balance bot in tools/sim does press them, so balance figures assume moves the game's computer does not make. Certain.
3. Kindrel bites the air above or below the foe. `attack.ts:76` (`melee-range-axes`) does no vertical check in the same column: samples show a foe 256-373 px below. Certain on the cause; why Easy shows 0% is not explained.
4. Shots from far out of reach or off the line: the computer ignores `hoverStopPx` (`index.ts:50-61` drops it), so `abyssal-pull` (stops at 280 px) and `lure-orb` (360 px) are fired at 540-1320 px; a ranged secondary is pressed whenever ready (`attack.ts:102`, `secondaryPrecondition` returns true), so `wind-cone` goes out 110-170 px off line. Certain.
5. A Normal or Hard ranged hero can stand still for 8 s or more. `arcade-ai.ts:131-134` removes the step towards a foe 500-760 px away; when the base AI asked for no other step nothing replaces it, and only the 400-tick stale rule (`arcade.ts:425`) ends it. One trace (Umbrel against Kindrel, who was stuck on rock). Likely.

Seen and not traced: Easy idle for Pax, Echo, Abyssor, Ishimi (19-22%); Kindrel pressing into a wall (likely the rock cases already listed in computer-opponent-stands-still-1227).

Each fix changes computer behaviour in the simulation (SIM_VERSION bump, goldens, balance check).

- OPEN slice: Hard, melee hero: do not step apart while a melee ability is ready (both `arcade.ts:371` and the open-field branch of `arcade-ai-wall.ts`), or make the press use the real strike box first. The trial switched the whole rules off, so measure the narrow version and the wall-pin tests.
- OPEN slice: press buff, debuff and heal primaries on their moment in `arcade-kit.ts` (buff when the foe is near, `ice-blast` when lined up, `fire-heal` below a health share).
- OPEN slice: Arcade only: drop a melee press whose real strike box cannot reach (reuse the reach test in `arcade-stand-still.ts`).
- OPEN slice: Arcade only: no shot past `hoverStopPx`, and no ranged secondary when the foe is off every line.
- OPEN slice: when `zoneStep` leaves a ranged hero with no move and no shot, step across to the foe's line.

## Outcome

Not clean: five fixes are open above.
