---
status: in-progress
added: 2026-11-12
---

# Ranged heroes land their hits at point-blank range

Found with `pnpm range:probe` (`tools/sim/range-probe.ts`, docs/TESTING.md): Arcade 1v1, all 66 pairings, 4 seeds, scripted AI level 3, hits by centre-to-centre distance at the moment of `hitConfirmed`. The playfield is 1920 px wide and projectiles never expire inside it (3.8 to 7.7 s to cross).

## Numbers (ranged hits only, share of a hero's ranged hits)

| hero | hits | <120 px | 120-320 px | >320 px |
| --- | --- | --- | --- | --- |
| cyclonius | 3130 | 86% | 12% | 1.5% |
| morblass | 3534 | 83% | 14% | 0.6% |
| ishimi | 2390 | 87% | 10% | 3% |
| lavax | 2409 | 78% | 20% | 2.6% |
| fiara | 4211 | 86% | 13% | 0.5% |
| rokcore | 2949 | 69% | 30% | 0.5% |
| sindarosa | 1334 | 72% | 25% | 3% |

Median hit distance over all hits: 32 px (wispera) to 123 px (sindarosa); p90 111 to 381 px. Melee heroes' boxes are 240 px wide (curomo, echo, wispera) or 120 to 360 px (treenoc), but 80 to 90% of their hits land under 120 px, so melee heroes hardly use their reach either.

## Reading

- With a 1920 px field, shots that could cross it are almost only fired from touching distance: ranged and melee heroes play the same fight. The ranged identity (zoning, chip damage, Snag lines) is not visible in the data. Part of it is the AI (the ranged bots close in, the melee `chase` starts a dash at 160 px), part is the arena scale and straight bullets that only hit when the victim stands on the firing line.
- Rokcore is the most "mid-range" ranged hero (p10 44 px, p50 106 px), sindarosa and lavax have the widest tails (p90 335 to 381 px): their slower shots or higher damage seem to be fired earlier.
- 'other' hits (Charge, supers, traps) are 15 to 35% of every hero's hits, so the above excludes a large share of damage.

## Ideas

- AI: let ranged heroes keep a preferred spacing (a band 300 to 600 px) and retreat when closer (check what the Arcade AI spacing in `src/core/agents/scripted-ai/arcade.ts` already does); measure with this probe (target: at least 25% of ranged hits beyond 320 px).
- Design: shorten the field for ranged zoning, or give projectiles a finite range so close-range and far-range have different value.
- Add a per-hero "distance of first hit" metric to `tools/sim/fun-metrics.ts` once the AI work lands, and gate the share beyond 320 px.

## Findings 2026-11-28 (re-measure, main at SIM_VERSION 122)

Measurement: `pnpm range:probe`, 4 seeds, all pairings of the 12 heroes in `RACES` (run-match.ts); the probe does not cover the other 12 roster24 heroes, so "24 heroes" is not measured yet. Ranged hits only, buckets from the probe table.

| hero | ranged hits | <120 px | >320 px | >480 px |
| --- | --- | --- | --- | --- |
| rokcore | 1363 | 35% | 25% | 12% |
| morblass | 1658 | 40% | 20% | 6% |
| cyclonius | 1978 | 61% | 16% | 9% |
| sindarosa | 699 | 54% | 12% | 3% |
| fiara | 1386 | 67% | 10% | 3% |
| ishimi | 1554 | 75% | 10% | 8% |
| lavax | 1271 | 60% | 10% | 3% |

Versus the 2026-11-12 table: the point-blank share fell from 69-87% to 35-75% and the share beyond 320 px rose from 0.5-3% to 10-25% (measurement; the earlier run used Arcade scripted AI level 3, this one the probe as it stands now, so the delta mixes AI and sim changes). Only rokcore reaches the 25% target. Median hit distance is 41 px (wispera, melee) to 180 px (sindarosa). Melee heroes still land 60-70% of melee hits under 120 px (curomo, echo, treenoc, wispera, pax).

Overlap: `ranged-primary-spam.md` (brainstorm, no findings recorded) concerns cast mix (one shot for 85-99% of casts). Spacing and spam are linked (a spamming bot that stands close hits at point-blank), but this idea covers distance only; fix the AI spacing here and leave cooldown/second-slot design there.

### Ranked proposal

1. AI spacing band for ranged heroes (300-600 px preferred, retreat inside 150 px) in `src/core/agents/scripted-ai/arcade.ts`. Sim impact: yes, changes scripted-AI inputs, so SIM_VERSION bump, golden replays and balance baselines re-recorded (reason: AI behaviour). Target: >=25% of ranged hits beyond 320 px for cyclonius, fiara, ishimi, lavax, sindarosa.
2. Extend the probe to all 24 heroes (tools only, no sim impact) so the target is checked on the whole roster.
3. Add the per-hero ">320 px share" to `tools/sim/fun-metrics.ts` (tools only), gate after 1 lands.
4. Finite projectile range or shorter field: design change touching ability data/arena size; sim and golden impact large, needs design call, do last.

No src/core, golden or baseline change was made by this measurement.
