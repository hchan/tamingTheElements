---
status: done
added: 2026-12-15
priority: medium
sim: yes
size: S
---

# hot-dot M1: measure static, bleed, melee mending and all-on arms (measurement only)

Step M1 of [hot-dot-abilities](../brainstorm/hot-dot-abilities.md) (plan: arms S static, BA/BB bleed, H melee mending, C all, against the current baseline; 1v1 16 seeds x 2 sets, 2v2 64 seeds). Pass = no hero moves more than 5 pp, stalemates do not rise. Flags stay off; no baseline or golden change; results go in this file when done.

## Method (measurement)

Tree: main at 05b20c809 (B1 and B2 on main). Arcade, scripted agents, full roster (24 heroes), `tools/sim/run-match.ts --tournament --ruleset arcade --roster full --seeds 16 --json`; the tool already plays `withOverTime` and `withWeather`. 1v1 = seed sets 1 and 2 (8832 matches per arm); 2v2 = seed sets 1 to 4, 64 seeds (17664 matches per arm). Win rate = pooled score / games per hero. The rider switches (`BLEED_ENABLED`, `STATIC_ENABLED`, `MELEE_HOT_ENABLED`) are module constants, not sim flags, so `TTE_SIM_FLAGS` cannot set them: each arm ran from its own scratch copy of `src` and `tools` with only that constant edited (no hook added, committed tree and defaults untouched). Arms (all on top of the live burning/venom/HoT/partner mending): base = untouched; S = `STATIC_ENABLED`; BA = `BLEED_ENABLED` with the current bleed spec (25/50 ticks, cap 3 stacks); BB = bleed with cap 2 stacks (the plan did not define BB, this is my milder choice); H = `MELEE_HOT_ENABLED`; C = S + BA + H. Ran as one `cpu:slot` job, 4 processes at a time, about 2.5 h wall at Mac load 25 to 50. Analysis script: `.scratch/hot-dot-m1-measurement/analyze.mjs` (not committed).

## Results (measurement, pp = win-rate delta vs base, pooled)

1v1, 2 sets x 16 seeds:

| arm | largest mover | heroes >= 3 pp | spread max-min | stalemates | timeouts | mean ticks |
|---|---|---|---|---|---|---|
| base | - | - | 17.1 | 2 | 0 | 5374 |
| S | zephra +2.2 | none | 16.7 | 2 | 0 | 5368 |
| BA | rokcore +4.5 | rokcore | 17.1 | 2 | 0 | 5371 |
| BB | rokcore +3.5 | rokcore | 17.4 | 2 | 0 | 5372 |
| H | treenoc +3.0 | none | 15.4 | 2 | 0 | 5391 |
| C | rokcore +4.3 | rokcore | 14.4 | 2 | 0 | 5383 |

2v2, 4 sets x 16 seeds (64 seeds):

| arm | largest mover | heroes >= 3 pp | spread max-min | stalemates | timeouts | mean ticks |
|---|---|---|---|---|---|---|
| base | - | - | 14.9 | 0 | 0 | 8250 |
| S | **pax +5.4** | pax | 15.6 | 1 | 0 | 8226 |
| BA | rokcore +3.5 | rokcore | 14.8 | 0 | 0 | 8247 |
| BB | rokcore +1.5 | none | 15.8 | 0 | 0 | 8242 |
| H | treenoc +3.7 | treenoc, nykra +3.1 | 13.2 | 0 | 0 | 8280 |
| C | **pax +5.8** | pax, rokcore +3.7 | 14.6 | 1 | 0 | 8253 |

Per-set detail (2v2): S pax +3.3 / +7.6 / +4.9 / +5.7 (zephra swings -4.5 to +9.0 between sets, noise); C pax +4.1 / +7.6 / +6.0 / +5.7; BA rokcore +3.3 / +5.4 / +2.7 / +2.4; H treenoc +5.7 / +4.3 / +1.6 / +3.0, nykra +1.9 / +3.0 / +3.0 / +4.3. 1v1 per set: BA rokcore +3.8 / +5.2; C rokcore +3.5 / +5.2; H treenoc +1.1 / +4.9.

Watch heroes, win rate base to arm. 2v2 nykra: 41.8 to S 41.3, BA 42.5, BB 42.7, H 44.9, C 44.3. 2v2 abyssor: 47.8 to S 47.8, BA 48.2, BB 47.5, H 46.8, C 46.4. 1v1 nykra: 48.1 to 48.0 to 49.7; 1v1 abyssor: 42.7 to 42.5 to 45.0. Nobody over 3.7 pp in the nykra/abyssor pair for any arm; H lifts nykra 2v2 by +3.1 (below the line, rising in every set).

## Verdict

- Stalemates do not rise meaningfully: 1v1 2 to 2 in every arm; 2v2 0 to 0 except S and C with 1 each (out of 17664); timeouts 0 everywhere.
- Pass (no hero over 5 pp): **BA** (max rokcore +4.5 1v1, +3.5 2v2), **BB** (max +3.5 1v1, +1.5 2v2, the quietest arm), **H** (max treenoc +3.7 2v2).
- Fail by the strict 5 pp rule: **S** (pax +5.4 2v2, all four sets positive, +3.3 to +7.6; the rider is zephra's static-mote, so pax's gain is a pairing effect whose cause was not investigated; 1v1 passes at +2.2) and therefore **C** (pax +5.8, plus rokcore +3.7). BA shows rokcore at +5.2 in one 1v1 set, within the 16-seed set noise of about 3 pp (estimate).
- Spread max-min does not widen in any arm beyond 1 pp (2v2 base 14.9, worst BB 15.8); H and C narrow it.

**F1 go/no-go: GO for bleed (BB cap 2, or BA) and melee mending (H); NO-GO for static as specced (pax +5.4 at 64 seeds, 2v2) and so NO-GO for flipping all at once (C, pax +5.8).** Suggested F1 scope: flip `MELEE_HOT_ENABLED` and `BLEED_ENABLED` (prefer cap 2) together in one SIM_VERSION bump, leave `STATIC_ENABLED` off until pax is retuned (for example a shorter static or a cap on partner pairings), and re-measure the combined bleed + H arm once (bleed alone and H alone are each under 4 pp, so a combined arm is expected to stay under 5 but was not run). No flag flipped; goldens, baselines and hashes unchanged; no SIM_VERSION bump.
