---
status: done
added: 2026-12-29
priority: high
sim: yes
class: bug
---
# Hard is easier than Normal for some heroes

## Problem

Against its own Normal computer on the same hero (sides swapped, 8 seeds), the Hard computer wins only 13 % with lavax, 34 % with echo and
38 % with zephra on SIM 193. A player who picks Hard meets an easier opponent. Numbers:
[hard-spread-cause-1229](../done/hard-spread-cause-1229.md).

## Goal

Confirm at 32 seeds, name the Hard-only difference that loses for each confirmed hero, and fix it with a rule about the situation or a hero
trait, never a list of names. At most two candidate fixes.

## Acceptance

Each confirmed hero reaches at least 50 % against its Normal self; Hard overall stays at 68.1 % or more; the standing still bar stays 24/24;
Normal and Easy play bit-identically.

## Outcome

Fixed on SIM 193 (claimed with no sim slot, allowed by the coordinator: the branch is stacked on the slot holder's and both ship as 193).
Test: `src/core/agents/scripted-ai/arcade-footsies.test.ts`.

Cause: the footsies jitter hold (Hard only). A ranged hero that decided to turn kept walking the old way for up to 7 ticks, so it could not
line up or step off a shot's line, and shots pressed on those ticks went out behind it (16 seeds, ready presses aimed away from the foe:
lavax 10.0 % on Hard against 1.5 % on Normal, zephra 14.4 % against 2.0 %). Fix: the hold is for melee heroes only. A first candidate (no
hold on ticks with an attack press) cut the backward shots but left lavax at 39 % and zephra at 42 %, so it was dropped.

Confirmed heroes (32 seeds, sides swapped, under 45 % before): lavax 30 -> 53 %, zephra 41 -> 52 %. Echo's 34 % in the 8-seed table was
noise (54 % at 32 seeds). Hard over Normal across 1536 matches: 71.8 -> 73.6 %. Standing still bar 24/24. Normal and Easy play
bit-identically (per-tick hash of 96 matches a level).

| Hero | Before | After | Hero | Before | After |
| --- | --- | --- | --- | --- | --- |
| lavax | 30 | 53 | hyalia | 59 | 73 |
| zephra | 41 | 52 | sindarosa | 61 | 63 |
| cyclonius | 48 | 42 | quarrak | 64 | 70 |
| fiara | 48 | 45 | glimmaw | 70 | 61 |
| ishimi | 52 | 55 | ouroth | 88 | 88 |
| echo | 54 | 54 | kindrel | 92 | 92 |
| rokcore | 55 | 58 | brazgor | 97 | 97 |
| morblass | 56 | 52 | treenoc | 98 | 98 |
| umbrel | 56 | 61 | abyssor | 98 | 98 |
| pax | 58 | 58 | vortigal | 98 | 98 |
| durrok | 100 | 100 | nykra | 99 | 99 |
| wispera | 100 | 100 | curomo | 100 | 100 |

Left open: cyclonius reads 42 % after (48 % before; 64 matches a hero, about 6 points of noise, so not shown to be a real drop), and the Hard
baseline is not re-recorded.

