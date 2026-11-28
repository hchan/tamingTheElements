---
status: in-progress
added: 2026-11-12
---

# Trap balance findings (evidence for WP 39d / 39e)

Evidence only: no sim rule was changed. Source: `ideas/done/wp39-bomb-trap.md` (design and starting numbers), 39c AI (places traps through the Arcade tactics). Branch state: main at fb2d352, SIM_VERSION as in the tree.

## Method

- A throwaway harness (not committed; it wraps the exported `makeTeamAgent`, `createMatch`, `step` of `tools/sim/run-match.ts` in a 1v1 Arcade loop) counted `trapPlaced`, `trapTriggered` (by reason) and `hitConfirmed` with `ability === TRAP_BOMB_DEF / TRAP_SPIKE_DEF`, per race, over the full round robin: 66 pairings x 8 seeds = 528 matches (sides swapped on odd seeds), level 1, `--ai-level 3` (Normal) and `4` (Hard), seed base 1, same match seeds as `pnpm sim:match --tournament`.
- Ablation: the same 528 matches with bit 6 (Trap) masked out of every agent command. The AI's RNG and memory still run, so the only difference is that no trap exists. This isolates the effect of traps on win rate without touching sim code.
- Each race has 88 games per run, so one race's win rate has a 95% interval of about +-10 points. Read single-race deltas as noise unless they repeat across Normal and Hard.

## Results

### Usage: traps are not ignored

| | Normal | Hard |
| --- | --- | --- |
| traps placed per match (both sides) | 5.2 | 11.5 |
| matches in which a given race placed at least one | 74 to 95% | 97 to 100% |
| placements per hero per minute | about 1.4 (cap by cooldown: 6) | much higher |

The AI is using the button, but at Normal only about a quarter of what the 500-tick cooldown allows.

Outcome of the traps that ended (Normal, 2530 of 2750 placed; the rest were cleared by the round ending):

- 53% timed out (1469), 34% fired on overlap (924), 5% were doused by fire (137).
- Fire Bomb hit a foe on 48% of placements (Fiara), 51% (Lavax), 35% (Sindarosa); Spike 40 to 42%. More than half of all traps die at their timeout, and a timed-out Puddle or Gust shows no effect at all.

### Damage share and kills: traps are a garnish

| Race (kind) | placed/match | trap damage share | trap hits that KO |
| --- | --- | --- | --- |
| fiara (bomb) | 4.05 | 6.4% | 12 |
| pax (spike) | 3.47 | 3.8% | 5 |
| lavax (bomb) | 2.56 | 2.7% | 5 |
| treenoc (spike) | 2.59 | 2.1% | 2 |
| rokcore (spike) | 3.13 | 1.4% | 0 |
| sindarosa (bomb) | 2.89 | 1.3% | 2 |
| curomo, ishimi, morblass (puddle), cyclonius, echo, wispera (gust) | 1.5 to 2.6 | 0 (by design) | 0 |

- All traps together deal 1.43% of all damage at Normal (17,077 of 1,190,609) and 2.59% at Hard. 26 trap hits ended a round in 528 matches (about 1.6 rounds in 100).
- Mean damage per trap hit differs a lot for the same base number: Fiara 35.5, Pax 29.7, Treenoc 24.1, Lavax 20.4, Sindarosa 14.1, Rokcore 13.0 (base 22 for bombs and 18 for spikes). The spread must come from the caster's damage stat, level scaling and combo scaling; not verified here. Fiara's bomb out-damages Sindarosa's by 2.5x for the same rule.

### Race win rates and the ablation (Normal, 88 games each)

| race | with traps | traps off | delta |
| --- | --- | --- | --- |
| pax | 56.8 | 55.7 | +1.1 |
| treenoc | 56.8 | 54.5 | +2.3 |
| wispera | 54.5 | 51.1 | +3.4 |
| fiara | 52.3 | 46.6 | +5.7 |
| ishimi | 51.1 | 55.7 | -4.5 |
| morblass | 51.1 | 48.9 | +2.3 |
| echo | 50.0 | 48.9 | +1.1 |
| curomo | 45.5 | 45.5 | 0.0 |
| sindarosa | 44.3 | 48.9 | -4.5 |
| rokcore | 43.2 | 39.8 | +3.4 |
| cyclonius | 47.7 | 47.7 | 0.0 |
| lavax | 36.4 | 42.0 | -5.7 |

- Range with traps 36.4 to 56.8, without 39.8 to 55.7: traps barely move the spread. Mean absolute change 2.8 points (Normal) and 5.6 (Hard), both inside the noise of 88 games.
- Outside the 45 to 57% band with traps on: lavax 36.4, rokcore 43.2, sindarosa 44.3. Lavax and Rokcore were already low without traps (42.0 and 39.8), so that is an AI/race issue, not a trap one (see `ideas/done/arcade-stalemate-lavax-ishimi.md`).
- Hard (`--ai-level 4`): race range 11% to 82% with traps and 14% to 84% without. That spread is the Hard AI, not traps; do not tune traps against it.
- Dominance: no race is dominated by traps. Fiara gains the most (+5.7 Normal, +4.5 Hard), Lavax and Sindarosa lose (a placed bomb is a pure damage trade at base 22 and their hits do the least). Direction is consistent for Fiara (+, +) and Sindarosa (-, -), the only two that repeat across both levels.
- Water and air traps (Puddle, Gust) leave win rate unchanged (curomo and cyclonius have a delta of exactly 0.0 at Normal): the slow and shove are not converting into damage for the AI.
- `pnpm balance:compare` (committed baseline; not trap-specific): all deltas +0.0pp, no stalemate or timeout change.

### Not measured

- "Snag then trap" lockdown (the design's biggest risk): needs a scripted input stream, not the AI. The 39c AI does a hard-AI version only; no data here.
- Puddle slow time per match and Gust wall-bounce count: no event exists for them (`trapTriggered` fires for a Puddle only at its end).
- Human play, 2v2/3v3, corner camping.

## Tool gaps found (tooling only, no sim change)

1. `tools/sim/run-match.ts` names a trap hit `unknown` in `damageByAbility` (`TRAP_BOMB_DEF` and `TRAP_SPIKE_DEF` sit past `ABILITY_DEFS`, as `SUPER_DEF` and `CHARGE_DEF` are special-cased). Add `trap-bomb` and `trap-spike` sources next to `SUPER_SOURCE`.
2. `fun-metrics` counts traps per pairing only; add per-race placed / overlap / timeout / doused and trap damage so a tournament reports the table above directly.
3. Add an optional `--no-traps` flag (mask bit 6 in the agent, as in this ablation) so `balance:compare` can report the trap effect without hand harnesses.

## Proposed tuning (batch into one SIM_VERSION bump and one golden re-record, 39d)

Priority order; each is one constant in `src/core/data/arcade.ts`.

1. **Per-hit damage evenness.** Keep `TRAP_FIRE_DAMAGE` 22 and `TRAP_SPIKE_DAMAGE` 18 as the base, but confirm why Sindarosa and Rokcore deal 13 to 14 per hit against Fiara's 35: if it is the caster's damage stat, raise Sindarosa's and Rokcore's trap hits via a per-hit floor (`max(base, 20)` before scaling) rather than the base constant, so all damage traps are worth a 10 s cooldown.
2. **Water and air need a reward.** They do no damage and the AI does not turn the slow or shove into a hit. Proposed: `TRAP_PUDDLE_SLOW_PM` 600 -> 500 (50% speed), `TRAP_PUDDLE_LINGER_TICKS` 40 -> 60, and `TRAP_GUST_KB_Q4` 224 -> 288 (one wall bounce from mid-arena). Re-measure with the ablation: success is the Puddle and Gust races moving 3 to 5 points, not zero.
3. **Timeouts do the work, so shorten them.** 53% of traps time out. Proposed: `TRAP_LIFE_TICKS` bomb 150 -> 120, spike 200 -> 160, gust 200 -> 150, puddle 300 -> 250; more fuse tension and fewer free blasts. Bomb timeout at 60% damage if timeouts start to decide rounds (they do not now: 26 KOs in 528 matches).
4. **Cooldown and cap stay.** The AI uses a quarter of the cooldown budget at Normal, so `TRAP_COOLDOWN_TICKS` 500 and `TRAP_TEAM_MAX` 2 are not the limit. Do not lower the cooldown until the AI places more at Normal.
5. **Do not buff trap damage.** Trap damage is 1.4% (Normal) to 2.6% (Hard) of all damage and no race is dominated; raising `TRAP_FIRE_DAMAGE` above 22 risks the "no-skill damage" risk in the design for little gain. If a buff is wanted for feel, raise the Hard AI's placement rate instead (39c), not the numbers.
6. **Fire counter (douse) stays.** 5% of triggers; it is the single counter-play rule; only Puddles and Gusts can be doused, so it hits the water and air casters.

Acceptance for the follow-up WP: race win rates within 45 to 57 (or no worse than the ablation baseline for races already outside it), trap damage share 2 to 5% at Normal, timeout-share of fired traps under 45%, 0 change in `classic-hash-pins`, new Arcade golden that casts each kind.

## WP 39e results (items 1 to 3 shipped, `SIM_VERSION` 34)

Item 1 is the caster stat. A trap hit took the owner race's Arcade `damagePm` (Fiara 1520, Sindarosa 650, Rokcore 690,
Lavax 870). Once the hits are divided by it, the per-hit means sit at 1.0 to 1.16 of base; the rest comes from the
element chart, weather and Rock Armour. It is now `max(base * pm / 1000, 20)` with no second race scale
(`TRAP_HIT_FLOOR`). The new means are Sindarosa 20.4, Rokcore 21.0, Lavax 20.9 and Fiara 35.8 (unchanged).

Measured over 24 seeds at Normal (264 games per race, about +-6 points of noise). The three columns are main before
39e, after 39e, and after 39e with traps off (`NOTRAP=1`):

| Race | Before | After | Traps off |
| --- | --- | --- | --- |
| curomo | 47.3 | 44.7 | 46.6 |
| cyclonius | 44.7 | 43.9 | 46.6 |
| echo | 50.4 | 50.8 | 52.3 |
| fiara | 53.0 | 50.8 | 45.8 |
| ishimi | 51.9 | 54.2 | 54.2 |
| lavax | 38.6 | 40.5 | 42.4 |
| morblass | 50.8 | 50.8 | 52.3 |
| pax | 55.7 | 55.3 | 54.9 |
| rokcore | 45.5 | 45.5 | 41.7 |
| sindarosa | 48.1 | 49.6 | 50.0 |
| treenoc | 55.3 | 54.9 | 54.2 |
| wispera | 53.8 | 53.4 | 52.3 |

Against the acceptance above:

- **Win rates: not met.** Curomo 44.7, Cyclonius 43.9 and Lavax 40.5 are under 45 and under their traps-off rates.
  Lavax and Cyclonius are better than before 39e; Curomo is worse, but within noise.
- **Trap damage share: not met.** It went from 1.47% to 1.52%, against a target of 2 to 5%. Item 5 says not to buff
  the base, so the share needs more placements (a 39c AI rate change) rather than bigger numbers.
- **Timeout share: not met, and the target conflicts with item 3.** It went from 54.2% to 57.5% of placed traps
  (61.8% of traps that ended by overlap, timeout or douse). Shorter lives give a foe less time to walk in. Under 45%
  needs the AI to steer foes onto traps, or a target that counts only damage traps.
- **Puddle and Gust races: no measurable move.** Ishimi gained 2.3 points, Curomo lost 2.6, and the Gust races moved
  under 1. The AI still does not cash in the slow or the shove; that is a follow-up in AI (39c-style), not in numbers.
- **`classic-hash-pins`: met.** No change.
- **Arcade golden that casts each kind: met.** `arcade-traps` (`tools/gen/arcade-moves.ts`) covers a Fire Bomb hit,
  a Puddle slow and timeout, a Spike hit, a Gust shove and a douse. `tests/repo/arcade-moves-coverage.test.ts`
  checks each one.

Note: this figure counted Puddle dry-ups as timeouts; split out, the true timeout share after WP 39f is 41.9% (see ai-trap-use.md).

## View polish shipped with this note (no sim change)

`src/game/audio/arcade-cues.ts`: `trapTriggered` with reason doused plays a short hiss (`trapDouse`) instead of the blast pop, and a Puddle drying up at its timeout is silent (it used to pop like a bomb). Test in `arcade-cues.test.ts`.

## Harness

Measurement scripts are kept in `tools/sim/trap-ablation/` (`trapstats.mts`, `report.mjs`); they were written in a scratch dir and copied here as-is, unpolished (not wired into lint-clean tooling; see the `--no-traps` flag idea above).

## Findings 2026-11-28 (re-measure on main 3c008f1, SIM_VERSION 122, 24 heroes)

All numbers are measurements from the committed harness (`tools/sim/trap-ablation/`, run from a `.scratch/` copy with `FULL_RACES` instead of `RACES`; no sim edit). Setup: Arcade, level 1, `--ai-level 3` (Normal), full 24-hero round robin, 276 pairings x 4 seeds = 1104 matches, 92 games per hero (95% interval about +-10 points, so read single-hero win deltas as noise). Ablation = same matches with the Trap bit masked (`NOTRAP=1`). Hard was not re-run.

- Usage: 8.05 traps placed per match (both sides); per hero 2.4 (Sindarosa) to 5.4 (Ouroth) per match; 80 to 100% of matches have a hero placing one.
- Fate of the 8888 placed: 35.7% overlap (3173), 34.7% true timeout (3081), 19.6% Puddle dry-up (1745), 1.8% doused (159). True timeout share is under the 45% target (met); it was 41.9% after WP 39f.
- Trap damage share of all damage: 2.07% (62,796 of 3,039,408), inside the 2 to 5% target (was 1.5% at SIM_VERSION 34). 31 trap hits KO in 1104 matches (2.8 per 100 matches, was 1.6).
- Per-hero damage share: **umbrel 13.2% (11,779 damage, 299 hits, 39.4 per hit, 8 KOs)** is the outlier by 2x; ouroth 5.7, fiara 5.4, kindrel 4.2, quarrak 4.1, brazgor 4.0, pax 3.6, lavax 3.1, rokcore 2.9, durrok 2.6, sindarosa 2.6, treenoc 2.3. Water and air heroes: 0 by design.
- Win rate with traps vs traps off (delta, noise +-10): ouroth 52.2/41.3 (+10.9), cyclonius 52.2/41.3 (+10.9), brazgor 44.6/35.9 (+8.7), umbrel 52.2/43.5 (+8.7), pax +6.5, treenoc +5.5, fiara +4.3; negative: sindarosa 50.0/62.0 (-12.0), rokcore 45.7/56.5 (-10.8), vortigal 48.9/58.7 (-9.8), curomo -6.5, lavax -5.4, durrok -4.4, abyssor -4.3. Mean absolute delta about 5 points, larger than the 2.8 measured on 12 heroes, but each cell is within about one interval; only Umbrel (also an outlier in damage) and the 12-hero repeats (Fiara +, Sindarosa -, Lavax -) are supported by a second signal.
- Win-rate range with traps 42.4 to 55.4 (kindrel and glimmaw top; lavax bottom, brazgor 44.6, curomo 44.6, quarrak 43.5), traps off 35.9 to 62.0. Traps compress the spread rather than widen it.
- Puddle: 1745 of 2268 placements dry up (77%), 13 to 22 doused per hero; slow still shows no win-rate signal (curomo -6.5, ishimi -2.2, morblass +4.3, nykra -3.3, glimmaw 0, abyssor -4.3).
- Gust: cyclonius +10.9 but echo 0, hyalia 0, vortigal -9.8, zephra -3.3: no consistent effect.

Verdict: the 39e/39f targets now hold in aggregate (share 2.07%, true timeout 34.7%). One real imbalance: Umbrel's spike trap does 2 to 5 times the share of the other damage traps. Follow-up filed: `ideas/brainstorm/umbrel-trap-damage-outlier.md`. Not re-measured: Hard AI, snag-then-trap, 2v2/3v3.
