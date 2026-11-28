---
status: in-progress
added: 2026-11-15
sim: yes (AI levers; TERRAIN_GAP layout rule affects all levels) | size: large | blocked-by: owner design call (S4)
---

# Hard skew still 0.92; rocks wall off big heroes

SIM 82/83 fixed the Hard stalemates (3 -> 0) but not the melee-vs-ranged skew (0.911 -> 0.921, spread 68pp). Defence fatigue is not the lever: every variant landed at 0.908-0.923.

- Next levers to probe: ranged kiting rules and approach pressure for melee at Hard, super use, spacing targets.
- S4 (needs a design call): `TERRAIN_GAP` 80 walls off big heroes (Hyalia 43.2%, Abyssor 33.0%, Brazgor 25.0%, Ishimi/Vortigal 13.6%). A terrain-layout rule so the largest hero reaches every other would change the sim for all levels.
- Not run: `fun:gates` and `ai:duel --ai-level 4` against SIM 81; docs (FUN-DESIGN 2.11/2.15, BALANCE.md) not updated.
- Normal still has 1 stalemate (hyalia-glimmaw), Easy 2.

## Measurement 2026-11-28 (step 1: how often does a rock layout cut a hero off)

Method (estimate, not a sim run): the layout algorithm of `terrain-layout.ts` replayed on 500 match seeds (draw 0, point-symmetric patches, `TERRAIN_GAP` 80), hero box = `size` x `CHARACTER_BOX` on the Arcade playfield (1920 x 440), non-earth hero (rocks are solid), 10 px grid flood fill from the P1 spawn to the P2 spawn. Script: `.scratch/hard-skew/reach.ts` (gitignored; GAP env var). Mean 4.04 rocks per layout at GAP 80.

Share of layouts where the spawn-to-spawn path is blocked:

| hero (size, box) | GAP 80 | GAP 120 | GAP 140 |
|---|---|---|---|
| 1x, kindrel 70 | 0 | 0 | 0 |
| ouroth (200x90) | 6.0 | 0 | 0 |
| ishimi 150 | 12.0 | 0 | 0 |
| brazgor 160 | 18.4 | 1.6 | 0 |
| quarrak / abyssor 170 | 23.8 | 4.8 | 0 |
| rokcore 200 | 56.6 | 48.2 | 42.0 |
| hyalia (100x160) | 39.6 | 38.6 | 39.2 |

Findings:
- Order and size match the 2026-11-15 figures (Hyalia, Abyssor/Brazgor); the cause is geometric: the lane between two rocks, or between a rock and a wall, is exactly GAP (80), so any box wider or taller than 80 is walled off.
- Raising `TERRAIN_GAP` to 140 clears every hero up to 170% and ouroth, at the cost of fewer rocks (3.31 mean, 3.60 at 120). GAP 170+ is impossible: the playfield is only 440 tall, so `rng.int(pf.h - 2*GAP - h + 1)` throws.
- Rokcore (200%, 160 px) and Hyalia (160 px tall) stay blocked at any workable GAP: both need a lane above 160 px in a 440 px field, with 3 to 5 rocks of 80-160 px. GAP alone cannot fix them.

Ranked sim proposals (not applied; each bumps SIM_VERSION, re-records goldens and baselines, needs a design call):
1. Per-match gap: `gap = max(80, largest box edge among the two teams' heroes)` (cap 140), so 1x matches keep today's layouts and only big-hero matches change. Smallest blast radius (touches only matches with a giant).
2. Reject-and-redraw a layout when a flood fill (as in the script) shows either hero cannot reach the other; reuses the existing `TERRAIN_DRAWS` loop. Fixes rokcore and Hyalia too, costs one integer grid pass per draw.
3. Global `TERRAIN_GAP` 80 -> 140: simplest, but changes every Arcade layout and cuts rocks to about 3.3.
4. Let giants pass rocks (shove or crush a rock): large design change, not recommended first.

Not yet done: `fun:gates` / `ai:duel --ai-level 4` against SIM 81, the Hard melee-vs-ranged skew levers (kiting, approach pressure), and the doc updates; a real-sim check that the AI `slide` handles the layouts after option 1 or 2.
