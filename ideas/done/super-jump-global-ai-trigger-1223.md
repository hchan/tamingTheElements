---
status: done
added: 2026-12-23
priority: medium
size: S
sim: dark
class: balance
---
# Super jump: gentler global AI trigger before per-hero levers

Rokcore lever sweep (ideas/done/rokcore-super-jump-lever-1223.md) is NO-GO: with rokcore fixed by a 12-tick recovery, zephra, abyssor, lavax, morblass and ishimi still move 5 pp or more at Hard, 16 seeds, single runs (estimates). Next: a global gentler AI trigger (narrower 300-540 px window or a lower fire chance), measured with 2+ runs per arm since single-run noise is several pp.

## Outcome

Verdict: **GO (marginal)** for arm B, as a dark constant only; the flags stay off, no SIM_VERSION bump, no golden or baseline change.

Code: `ARCADE_AI_SUPER_JUMP_CHANCE_PM = 20` in `arcade-ai-knobs.ts` (per mille per qualifying tick, one seeded draw from the existing Arcade AI sfc32 stream, taken only after every other gate passed, so with the flags off nothing draws and nothing changes). `superJump` in `arcade-super-jump.ts` takes an optional `draw`; `arcade.ts` passes `(n) => this.rng.int(view, n)`. The 300-540 px range, 60 px lane and 25-of-150 tick window are unchanged. Test: `tests/repo/arcade-super-jump-ai.test.ts` (the chance block and the window scan; fails with `arcade-super-jump.ts` reverted to main).

Measurement (SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON flipped locally, reverted before every commit; rokcore recovery 12 and cooldown 240 from the lever branch in place), `pnpm balance:compare --ruleset arcade --roster full --ai-level hard`, 16 seeds, per-hero delta vs baseline in pp (estimates):

| arm | trigger | beyond 5 pp | other heroes at or beyond 3 pp | GO/NO-GO |
|---|---|---|---|---|
| A | 380-480 px, always fire | morblass -6.0 | hyalia +4.1, lavax -3.5, brazgor +3.2, quarrak +3.0 | NO-GO |
| B | 300-540 px, 20 per mille per tick | none | abyssor +4.9, glimmaw -4.4, zephra -4.0, nykra +3.5 | GO (marginal) |
| C | 360-500 px, 30 per mille per tick | abyssor +6.0 | rokcore -3.3 | NO-GO |

Style melee vs ranged mean moved +1.2 pp (B), +0.7 pp (A), +0.8 pp (C).

Caveat on "2 runs per arm": the tournament is deterministic for fixed seeds, so a repeat is byte-identical (A-2 equals A-1, B-2 equals B-1, checked with cmp), and it measures no noise. The seed-to-seed noise only shows between arms (abyssor swings +4.9 to +6.0 between B and C). B passes the 5 pp bar by 0.1 pp on abyssor, so treat it as a candidate, not proof: before any flag flip, re-measure on a second seed base (needs a `--seed` option on balance:compare, not available today) and with 32 seeds.
