# Balance tooling

`pnpm sim:match` (`tools/sim/run-match.ts`, run via `tsx`) plays headless AI-vs-AI matches on the deterministic sim: no Phaser, no DOM.

## Single pairing

```
pnpm sim:match --a fiara --b curomo --agents scripted,random --seeds 20 --level 5 --difficulty 1 [--json]
```

- `--a`, `--b`: one of the 24 playable heroes, the original 12 races plus the roster-24 heroes (the dummy target and Eternal Void are excluded).
- `--agents <x>[,<y>]`: `scripted` (the `AttackAgent` port of the legacy attack decisions plus melee chase and situational use of buffs, heals and omni fans, see the port-gap audit below) or `random` (`RandomBot`). One value applies to both sides; two are for `a` and `b`.
- `--no-traps` (Arcade only): masks the Trap command bit (`Cmd.trap`) from every agent, for trap ablations (`tools/sim/trap-ablation/trapstats.mts` reuses `withoutTraps` with `NOTRAP=1`). Arcade trap hits appear in `damageByAbility` as `trap-bomb` and `trap-spike`.
- `--seeds N` matches, seeded from `--seed S` (default 1) through `matchSeed(S, i)`, so a run is reproducible. Odd seeds swap which side is team 0, so the difficulty handicap and any side bias cancel.
- `--level L` sets both sides' level (via XP), `--difficulty D` the player-side divisor (default 1), `--max-ticks` (default 9000, a timeout) and `--stalemate-ticks` (default 1500: no HP change on either side ends the match as a stalemate).
- Per-match metrics: winner, end reason (`ko`, `timeout`, `stalemate`), ticks, damage per ability. The summary adds the win rate of `a` (draws count half) with a Wilson 95% CI, mean ticks, end-reason counts and each ability's damage share.
- Damage of projectile abilities comes from the sim's `damage` events. The sim emits no events for melee hits and damage over time, so those are an approximate `melee-or-status` bucket derived from per-tick HP drops.

## Tournament

```
pnpm sim:match --tournament --seeds 4 [--agents scripted,scripted] [--json]
```

Round robin over all 66 unordered pairs of the 12 races, `--seeds` matches each. Output: a race ranking (score = wins + half draws over games) and a 4x4 element matchup matrix (fire, air, earth, water; win rate of the row element against the column element). `--json` also lists every pairing summary.

## Regression gate

Two tiers, both deterministic (scripted bots, fixed seeds), so any change in the numbers comes from a sim, data or bot change.

- **PR sample** (`tests/repo/balance-gate.test.ts`, about 5 s, part of `pnpm test`): all 66 pairings, 2 seeds, level 1, scripted vs scripted, 9000-tick cap. Hard invariants only: no match times out, stalemates are at most 10% of matches (full tournament: 0 of 1056 since the Classic walls hold y as in legacy, WP-parity-fixes; 48 before), results are identical when re-run, every ability of every race is cast at least once (cooldown booked, each race against all others), and no race sits at 0% or 100% win rate except the explicit allowlist `KNOWN_OUTLIERS` (sindarosa 100%, ishimi 0%, the legacy-numbers outliers under "Remaining skew"). It never asserts win-rate values.
- **Nightly full** (`.github/workflows/nightly.yml`, manual `workflow_dispatch` only since 2026-11-17; run the commands locally): `pnpm balance:compare` plays the full tournament and diffs it against `tests/fixtures/balance/baseline.json`; it also runs `pnpm test` with `SIM_FUZZ_RUNS=500 SIM_FUZZ_TICKS=1500` (see `docs/TESTING.md`). The JSON report (`out/balance-report.json`: baseline, current, per-race deltas) is uploaded as the `balance-report` artifact.

Baseline parameters (`FULL_PARAMS` in `tools/sim/balance.ts`): 66 pairings x 16 seeds = 1056 matches, `--seed 1`, level 1, difficulty 1, scripted vs scripted, max 9000 ticks, stalemate after 1500 ticks without an HP change. It stores per-race win rates, total stalemates and timeouts.

`pnpm balance:compare` routes by size: `--seeds` 32 or more, `--seeds-2v2`, `--seeds-3v3` or `--team-size 2` or `3` run on the PC through `balance:pc` (falling back to the Mac when the PC is down or the tree is dirty), shorter runs stay on the Mac; `--local` or `TTE_BALANCE_LOCAL=1` forces the Mac, `--pc` forces the PC. `pnpm balance:compare [--ruleset classic|arcade] [--out file] [--tolerance 0.05]` prints per-race baseline, current and delta, and exits 1 when any race moves by more than 5 percentage points (or a race is added or removed). `--seeds N` (positive integer) overrides the seed count per pairing for a report-only run (the report params state it; `balance:record` refuses it), so no local edit of the params is needed. `pnpm balance:pc -- <same args> [--record]` runs the compare as a PC unit-lane job (committed HEAD only, exit 94 when the PC is down, never the Mac) and fetches the report to `.scratch/balance/<id>/report.json`; with `--record` it writes the baseline locally from the PC run. A unit-lane job is killed at its hard limit (`LANES.unit.hardSec` in `tools/ci/pc-job.ts`, 25 min) and returns nothing, so `balance:pc` estimates the run first, from the slowest timings the repo records (`tools/ci/balance-pc-chunks.ts`; classic has none and is over-estimated; `--sec-per-match S` gives your own): likely over the limit it exits 2 without submitting, close to it it warns. `--chunk-seeds N|auto` (a `balance:pc` flag, not a `balance:compare` one) splits the run into seed ranges of one job each (`auto` aims at 60% of the limit and resizes from the chunks' measured time), playing exactly the matches of the unsplit run, and merges the per-pairing counts into the same report. Finished chunks stay in `.scratch/balance/chunks/`; a failed or timed-out chunk is named, no report is written, and the same command at the same HEAD resumes with the missing seeds. Example: `pnpm balance:pc -- --ruleset arcade --team-size 2 --seeds 64 --chunk-seeds auto`. Intentional sim, data or bot changes re-record the baseline with `pnpm balance:record` and say why in the commit message; reviewers read the baseline diff as the balance change. Go-live and other flag-on versus flag-off measures run both arms with the same seeds and the same count: `balance:compare` refuses (exit 2, one line) a baseline whose recorded `seeds` or seed base differs from the current run unless `--allow-seed-mismatch` is passed, so re-run the baseline arm instead of reusing a smaller recorded one.

### Only the fights with some heroes (`--heroes`)

After a change to one hero's own numbers, only the fights that hero is in can change. `--heroes <slug[,slug...]>` (report only) plays just those, as lead or partner, on either side, with the full run's pairings, sides and seeds, so each is the same fight as there:

```
corepack pnpm exec tsx tools/sim/balance.ts --ruleset arcade --heroes quarrak
corepack pnpm exec tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --allow-seed-mismatch --heroes quarrak
corepack pnpm exec tsx tools/sim/balance.ts --ruleset arcade --team-size 3 --heroes quarrak
```

They play 23, 45 and 66 of the 276 pairings (1472 of 17664 matches at 1v1, 2880 of 17664 at 2v2 with 64 seeds, 1056 of 4416 at 3v3 with its 16). Only the listed heroes' rates are printed and written; they equal the full run's (in a team run, the rate of the team the hero leads). Their rows are compared with the baseline and exit 1 means one moved beyond the tolerance; exit 0 says nothing about the other heroes, so it is not the gate. (`--allow-seed-mismatch` is there because the 2v2 baseline has 8 seeds, not 64.)

It refuses `--record`, `--seed-range` and `--counts-out`, and `balance:compare` and `balance:pc` refuse it (`unknown flag --heroes`), so call `balance.ts` directly. An earlier full report cannot be combined with such a run to update the other heroes: a report holds each hero's rate and the totals, not the results by pairing.

### 3v3

```
corepack pnpm balance:pc -- --ruleset arcade --team-size 3 --roster released --seeds-3v3 64 --chunk-seeds auto --allow-seed-mismatch
```

Run it from a committed HEAD. It plays the same line-ups and match seeds as `pnpm sim:match --tournament --ruleset arcade --team-size 3 --roster released --seeds 64` (276 pairings, 1472 games per hero at 64 seeds), split into PC jobs and merged into one per-hero table. At 0.61 to 0.63 s per match (PC, measured 2026-12-27) 64 seeds are about 3 hours of match time in 13 jobs, plus queue waits; a job that is not done 60 minutes after submit is cancelled, and the same command resumes. `--seeds-3v3` defaults to 16; `--seed`, `--chunk-seeds`, `--sec-per-match` and `--allow-seed-mismatch` work as for 2v2. `--roster released` is optional: it is the default set.

The default 16 seeds compare with the recorded `tests/fixtures/balance/arcade-3v3-baseline.json` ("3v3 re-fit" below); the 64-seed command above has another seed count, hence its `--allow-seed-mismatch`. Exit 1 means drift, or a failed or timed-out chunk, which the output names. The report is under `.scratch/balance/chunks/`, its path is printed, and its `current` block holds the win rates.

To compare an "on" worktree with an "off" worktree, run the command in both and compare the two tables. For a delta column instead, save the "off" report's `current` block to a file and give the "on" run `--baseline <that file>` with `--chunk-seeds auto` (that compare is local; a PC job cannot read an uncommitted file). It then exits 1 on a move over the tolerance.

## Arcade numbers

The Arcade ruleset ([FUN-DESIGN.md](FUN-DESIGN.md) section 2.13, WP-arcade-numbers) has its own per-race life and damage
(`ARCADE_RACE_NUMBERS` in `src/core/sim/arcade-numbers.ts`), tuned on the Arcade round robin; Classic data is untouched.

- `pnpm balance:compare --ruleset arcade` and `pnpm balance:record --ruleset arcade` play `ARCADE_PARAMS` (`tools/sim/balance.ts`):
  all 276 pairings of the 24 heroes x 64 seeds (16 until SIM 181: over 368 matches a hero's rate has a standard error near
  2.6 points, 1.3 at 64), about an hour on the PC in chunks (`--chunk-seeds auto`), under `rulesetArcade`, scripted Arcade AI at Normal (`aiLevel` 3) with its personality
  drawn per match, an 18000-tick tooling cap (`ARCADE_MAX_TICKS`: a best of 3 always ends by its round timers, but three
  long rounds outlast 9000) and the same stalemate rule. Baseline: `tests/fixtures/balance/arcade-baseline.json`, compared
  with the same 5 pp tolerance. The nightly workflow (manual dispatch only since 2026-11-17; run locally) runs it and `pnpm fun:report --ruleset arcade --all --seeds 8` REPORT ONLY
  (`continue-on-error`) and uploads both reports; the Classic compare still fails the job. `fun:report` prints per-race win
  rates and the WP-arcade-numbers bands (round median 25-60 s, time over at most 15%, stalemates 0, first hit at most 4 s,
  combo median 2-4 and p90 at most 8, every race 35-65% with `--all`) as `ok` or `OUT`, never as a failure.
- `pnpm sim:match` and `fun:report` use `ARCADE_MAX_TICKS` for Arcade matches unless `--max-ticks` is given.

Win rates (draws count half), before (main at SIM_VERSION 16, 8 seeds) and after (the 16-seed baseline):

| Race | hpPm | damagePm | Before | After |
|---|---|---|---|---|
| curomo | 6140 | 1420 | 39.2% | 50.6% |
| cyclonius | 4490 | 1010 | 52.3% | 50.6% |
| echo | 6360 | 1840 | 23.9% | 47.2% |
| fiara | 5140 | 1750 | 48.9% | 46.9% |
| ishimi | 6180 | 1550 | 32.4% | 57.1% |
| lavax | 3320 | 870 | 56.8% | 53.1% |
| morblass | 3370 | 930 | 80.7% | 45.5% |
| pax | 5870 | 1580 | 9.1% | 50.9% |
| rokcore | 2470 | 690 | 86.9% | 43.2% |
| sindarosa | 2620 | 650 | 70.5% | 50.0% |
| treenoc | 8470 | 1640 | 24.4% | 56.8% |
| wispera | 3490 | 800 | 75.0% | 48.3% |

Spread (best minus worst) 77.8 pp before, 13.9 pp after (15.9 pp on the 8-seed `fun:report`); at AI
Hard (8 seeds) 23.9 pp (39.8-63.6%), at Easy 71.6 pp (not tuned: no supers, combo cap 1). The fun numbers before and after are in FUN-DESIGN section 2.13.

## Speed

Measured on a laptop: roughly 20k ticks/s with random bots (cold start included) and 100k+ ticks/s with scripted bots. The full 12-race tournament at 2 seeds (132 matches) runs in under a second. `tests/repo/sim-match.test.ts` compares the runner with a calibration workload timed in the same process (the limit is `MIN_RATIO` in `tests/repo/sim-speed-verdict.ts`), so a slow CI runner does not fail it.

## Port-gap audit

Why the first tournament (`pnpm sim:match --tournament`, 4 seeds, level 1, scripted vs scripted) was so skewed, and what was fixed. The probe is `src/core/sim/ability-probe.ts` (guarded by `ability-probe.test.ts`): caster at 50 hp vs an idle 10000 hp dummy 100 px away (150 ticks, slot held), plus one dummy Stick (10 dmg) fired at the caster after it presses the slot. Legacy references: `tests/fixtures/legacy/abilities-range.json`, `abilities-effects.json`, `data.json`.

Classes: (a) real port gap, fixed; (b) bot limitation, improved; (c) legacy imbalance, kept.

### Ability x fires? x effect

"Before" is main at the start of the audit, "after" is this branch. Effect is over the 150-tick probe window unless stated.

| Race | Slot | Ability | Fires before | Fires after | Effect after (evidence) | Class |
|---|---|---|---|---|---|---|
| curomo | 0 | ice-shock | yes | yes | 3 casts x 20 = 60 dmg | - |
| curomo | 1 | shards-of-ice | yes, every tick (1280 dmg) | yes, once per 10 s | one fan, 20 dmg per bullet that hits (abilities-range `canFireAtCooldown` 10000 false / 10001 true) | (a) omni cooldown |
| cyclonius | 0 | tornado | yes | yes | target frozen, 0 dmg (`tornado` fixture) | - |
| cyclonius | 1 | wind-cone | yes | yes | 91 dmg | - |
| echo | 0 | fade | NO | yes | translucent, incoming Stick 10 -> 0 (`translucency:Fade`) | (a) buffs not cast |
| echo | 1 | hurricane | yes | yes | 25.59 dmg = 13 + 6.5 + 3.25 + ... (`hurricane` fixture halving) | - |
| eternal-void | 0 | chaos-bolt | yes | yes | 200 dmg | - |
| eternal-void | 1 | chaos-orb | yes | yes | 140 dmg | - |
| fiara | 0 | fire-heal | NO | yes | heal 10 x healMult, capped at max (`fireHeal` table) | (a) |
| fiara | 1 | fireball | yes | yes | 21 dmg (grows 0.25x -> 1.02x per step) | - |
| ishimi | 0 | circus-of-slime | yes, every tick (592 dmg) | yes, once per 10 s | 48 dmg | (a) omni cooldown |
| ishimi | 1 | slime-blast | yes | yes | 2 x 10 = 20 dmg | - |
| lavax | 0 | crimson-fire | yes | yes | 91 dmg | - |
| lavax | 1 | fire-dance | NO | yes | speed +2 for 5 s (`fireDance` fixture) | (a) |
| morblass | 0 | ice-blast | NO | yes | 15 dmg, speed -2 clamped to half base on the 0.2-speed dummy (`iceBlast:clamps`) | (a) kind `debuff` rejected by the projectile system; 60x60 px size scaled as a fraction (4800 px) |
| morblass | 1 | icicles | yes | yes | 90 dmg | - |
| pax | 0 | adrenaline | NO | yes | speed +5, incoming Stick 10 -> 7.5 (`adrenaline` fixture) | (a) |
| pax | 1 | ground-shock | yes | yes | 25 dmg | - |
| rokcore | 0 | rock-armour | NO | yes | incoming Stick 10 -> 2.5 (`rockArmour` fixture, 75%) | (a) |
| rokcore | 1 | rock-pellet | yes | yes | 140 dmg | - |
| sindarosa | 0 | fire-blast | yes | yes | 200 dmg | - |
| sindarosa | 1 | translucent-flame | NO | yes | translucent for 1.5 s, Stick 10 -> 0 | (a) |
| treenoc | 0 | entangling-vines | yes | yes | target frozen (`vines` fixture) | - |
| treenoc | 1 | strangling-branches | yes | yes | 3 x 20 = 60 dmg | - |
| wispera | 0 | sonar-blast | yes | yes | 174 dmg (decays 0.98 per step) | - |
| wispera | 1 | steal-health | yes | yes | 30 dmg, caster +30 (`stealHealth` fixture) | - |

Also fixed under (a): Adrenaline and Rock Armour changed speed only, because projectile and melee hits passed `defReductionPct: 0`; they now use `damageDecreasePct` of the victim (legacy `applyDamage` tail).

Arcade since SIM_VERSION 191 (Classic unchanged): stacked armour stops at 75% (`ARCADE_ARMOUR_CAP_PCT`), a second Fade protects its full time, slows and boosts give back exactly what they took (slowed to nothing still moves at half speed), a Bubble guard takes the effects riding on the hit, and venom halves lifesteal and draining Supers. An upright or diagonal shot's hit box lies along its flight, and the computer no longer calls a partner while its aim is off the foe or presses Tag while its partner is on screen. These rules were not measured for balance here.

### Findings by class

- (a) Real port gaps, all fixed in `src/core/sim`: the `abilities` system slot was a no-op, so no buff or heal ever fired (`systems/abilities.ts`); damage decrease ignored; Ice Blast never fired and its bullet size was wrong; omni abilities had no cooldown. Legacy quirk kept and recorded in `docs/legacy/KNOWN-BUGS.md` (`omni-no-cooldown`: no `curCount` / `maxActive` for omni, but `doAbility` sets `lastUsed`, so the cooldown holds in play).
- (b) Bot limitations, improved in `tools/sim/run-match.ts` (`ScriptedAI`): buffs, heals and omni fans were used on cooldown or never; melee races stopped at 80% of their melee reach, but the legacy `isInRange` quirk (`KNOWN-BUG:melee-range-axes`) only accepts a melee within about 40 px, so they never struck. Defensive buffs now wait for a lined-up opponent in range, heals fire below 60% health, melee races approach off the firing line and then close in.
- (c) Genuine legacy imbalance: raw damage output in `data.json` (damage / cooldown, sustained): Fire Blast 40/600 ms (67/s, Sindarosa) and Sonar Blast 40/600 ms (67/s, Wispera) against Slime Blast 10/1500 ms (7/s, Ishimi), Ground Shock 25/3000 ms (8/s, Pax), Hurricane 13 halving per hit (Echo). Bots never dodge, so the highest sustained ranged damage wins.

### Tournament win rates

Same command and seeds before and after (66 pairings x 4 seeds, 22 games per race; deterministic bots, so 8 seeds gives the same numbers).

| Race | Element | Before | After |
|---|---|---|---|
| sindarosa | fire | 82% | 100% |
| rokcore | earth | 55% | 82% |
| wispera | air | 64% | 82% |
| cyclonius | air | 73% | 77% |
| curomo | water | 96% | 46% |
| lavax | fire | 36% | 46% |
| morblass | water | 46% | 46% |
| pax | earth | 27% | 46% |
| fiara | fire | 18% | 32% |
| treenoc | earth | 9% | 27% |
| echo | air | 0% | 18% |
| ishimi | water | 96% | 0% |

### Remaining skew

The 96% outliers (Curomo, Ishimi) were the omni cooldown gap and are gone. What is left is mostly class (c) plus bot limits: Sindarosa (100%) and Wispera, Rokcore, Cyclonius lead on sustained ranged damage; Ishimi (0%) has the weakest damage in `data.json` and its Circus of Slime is slow (speed 5, one fan per 10 s); Echo and Treenoc rely on abilities (Hurricane, Vines) whose payoff needs a human to combine them. The scripted agents still do not dodge, retreat or use the Capture/Swap mechanics, and the sim emits no events for melee hits, heals and buffs, so the tournament damage shares are approximate. No further data changes were made: balance values are legacy and need design approval.

## Arcade stage terrain (WP-arcade-terrain, SIM_VERSION 21)

The stage patches of FUN-DESIGN 2.15 changed Arcade play (Classic baseline unchanged, +0.0pp for every race), so the Arcade
baseline `tests/fixtures/balance/arcade-baseline.json` was re-recorded. Arcade win rates (`pnpm balance:compare --ruleset
arcade`, 66 pairings x 16 seeds) went from min 43.2 percent (Echo) and max 54.8 (Lavax) to min 45.5 (Echo) and max 54.3
(Ishimi); the largest single move was Curomo -3.9pp and Wispera +3.7pp. `pnpm fun:report --ruleset arcade --all --seeds 8`: race
win rates 40.9 (Echo) to 57.4 (Ishimi), the round median 46.0 s. Stalemates first rose from 4 to 92 of 1056 matches (an earth stage puts a rock on the
fighters' row); the Arcade AI's rock avoidance (`ArcadeTactics.slide`) brought them to 7, and the baseline was re-recorded
with it: win rates min 43.2 (Echo) and max 56.0 (Ishimi). No data row was retuned.

## Arcade 2v2 tune (WP-arcade-2v2-tune, SIM_VERSION 22)

`pnpm fun:report --ruleset arcade --team-size 2 --all --seeds 8` (fixed partner per race, `RACES[(i + 6) % 12]`, Normal AI,
personalities on) before and after. Levers: a per-race 2v2 life multiplier (`ARCADE_2V2_LIFE_PM` in
`src/core/sim/arcade-numbers.ts`, default 600 pm of the 1v1 Arcade life, applied only to two-hero rosters), bench heal
`REST_HEAL_PM` 10 -> 3 pm per 10 ticks, and the Arcade AI of a tag team firing along a rock-cut line from tick 64 of every
256 (`SHOOT_FROM`; two sides that both refused a wasted shot and slid about never traded a hit).

| 2v2 metric | before | after (seeds 41/51/61/71, 8 each) | target |
|---|---|---|---|
| rounds ending by time over | 74.6% | 3.7-5.1% | under 15% |
| round length median (`W.tick`, includes freezes) | 123.4 s | 75-77 s | 45-90 s |
| matches ending in a stalemate | 0% | 1.3-1.9% | at most 1% (not met; the baseline has 2 of 528) |
| race win rate spread (one 88-match sample per race) | not measured | 36-61% per fresh seed | 40-60% |

The recorded 2v2 baseline `tests/fixtures/balance/arcade-2v2-baseline.json` (`pnpm balance:record --ruleset arcade
--team-size 2`, 66 pairings x 8 seeds, 2 stalemates) has race win rates 40.9 (Pax) to 59.1 (Wispera). It is new in this WP: the
tune changed 2v2 play, there was no 2v2 baseline before. `pnpm balance:compare --ruleset arcade --team-size 2` diffs it (report
only, 5 pp tolerance). Seed noise is about 5 pp per race, so single fresh seeds reach 36-61%. The 1v1 Arcade baseline and the
Classic baseline are unchanged (+0.0pp every race); the Arcade goldens were re-recorded (new sim version, 2v2 life, heal and AI).

## Current Arcade state (SIM_VERSION 38 tables; sim is at 41)

SIM_VERSION 60 retuned two 2v2 life factors from the 32-seed random-partner run (`partners 2 32`): `ARCADE_2V2_LIFE_PM` curomo 768 (was 800), sindarosa 812 (was 773); team win rate over every roster curomo 59.2 to 57.2, sindarosa 42.6 to 46.4 (ideas/done/balance-2v2-echo-pax-r37.md).

SIM_VERSION 61 (step 2) retuned two more: `ARCADE_2V2_LIFE_PM` pax 594 (was 612), ishimi 671 (was 633); `partners 2 32` team win rate over every roster pax 59.4 to 54.7, ishimi 39.2 to 41.6 (others moved at most 2.7 pp).

SIM_VERSION 62 (step 3) retuned two more: `ARCADE_2V2_LIFE_PM` treenoc 680 (was 715), wispera 640 (was 600); `partners 2 32` team win rate over every roster treenoc 57.6 to 51.8, wispera 42.6 to 48.8 (others moved at most 2.1 pp; curomo 57.8, cyclonius 43.6, ishimi 40.6 still outside 45-55).

SIM_VERSION 63 (step 4) retuned two more: `ARCADE_2V2_LIFE_PM` curomo 736 (was 768), ishimi 720 (was 671); `partners 2 32` team win rate over every roster curomo 57.8 to 53.2, ishimi 40.6 to 48.6 (cyclonius 40.9, sindarosa 45.4, pax 55.7 still outside 45-55).

SIM_VERSION 64 (step 5) retuned two more: `ARCADE_2V2_LIFE_PM` cyclonius 843 (was 788), pax 575 (was 594); `partners 2 32` team win rate over every roster cyclonius 40.9 to 50.7, pax 55.7 to 53.3 (only sindarosa 44.1 is now outside 45-55).

SIM_VERSION 65 (step 6) retuned one race: `ARCADE_2V2_LIFE_PM` sindarosa 845 (was 812); `partners 2 32` team win rate over every roster sindarosa 44.1 to 47.5, all twelve races now inside 45-55 (lowest ishimi 47.7, highest pax 54.3).

Later versions: 39 added the elemental ability (baselines re-recorded), 40 changed the 2v2/3v3 life table (`ARCADE_2V2_LIFE_PM` lavax 900, wispera 700) and 41 added giant heroes (Rokcore at 2x, hpPm 2100 / damagePm 650 plus the size bonus; see FUN-DESIGN 2.25). The rows below are the SIM_VERSION 38 snapshot; `pnpm balance:compare` against `tests/fixtures/balance` is the current truth.


The two tables above are the history of the first tune and the 2v2 tune; later work packages (Snag, the smarter AI, the 1920 field, traps, hpPm retunes in SIM_VERSION 27, 30, 31, 36, 37 and the AI round-reset fix in 38) re-fit the rows and re-recorded both baselines. Today's `ARCADE_RACE_NUMBERS` and the recorded baselines (`tests/fixtures/balance/arcade-baseline.json`: 1056 matches, 14 stalemates; `arcade-2v2-baseline.json`: 528 matches, 9 stalemates, 36000-tick cap):

| Race | hpPm | damagePm | 1v1 win rate | 2v2 win rate |
|---|---|---|---|---|
| curomo | 5800 | 1200 | 44.3% | 77.3% |
| cyclonius | 5000 | 1080 | 48.9% | 23.9% |
| echo | 6200 | 1600 | 43.8% | 40.9% |
| fiara | 5400 | 1520 | 52.0% | 54.0% |
| ishimi | 6400 | 1550 | 51.1% | 48.9% |
| lavax | 4000 | 870 | 48.6% | 60.2% |
| morblass | 3950 | 1070 | 52.3% | 67.0% |
| pax | 5300 | 1580 | 54.0% | 25.6% |
| rokcore | 2600 | 690 | 46.0% | 34.7% |
| sindarosa | 2620 | 650 | 50.0% | 59.1% |
| treenoc | 6500 | 1270 | 55.7% | 49.4% |
| wispera | 7300 | 1280 | 53.4% | 59.1% |

The 1v1 spread is 11.9 pp (43.8-55.7%). The 2v2 spread is 53.4 pp (23.9-77.3%): the 2v2 life factors (`ARCADE_2V2_LIFE_PM`) have not been re-fit since the 1v1 numbers moved, and the 2v2 baseline was recorded with those outliers accepted (see the SIM_VERSION 28 commit). The 2v2 and 3v3 tournaments pair each race with a fixed partner (the race half, or a third and two thirds, of the list on); `tools/sim/snag-trap-teams.mts partners` plays random partners instead (the random-partner harness).

### SIM_VERSION 46 retune (after giant heroes slice 2)

Data only (`ARCADE_RACE_NUMBERS`), Arcade 1v1 tournament (`balance:compare --ruleset arcade`, 66 pairings x 16 seeds). Damped power steps (about
`(0.5 / winRate) ^ 0.6`, split between life and damage), then a few nudges because the win rates are noisy at this size. Rokcore also moved
from the giant-adjusted 2100 / 650 to 2060 / 640; Echo 6200 / 1600 and Treenoc 6500 / 1270 were fine-tuned.

| Race | hpPm / damagePm before | after | 1v1 win rate before | after |
|---|---|---|---|---|
| pax | 5300 / 1580 | 5100 / 1520 | 63.6% | 52.3% |
| wispera | 7300 / 1280 | 7550 / 1335 | 37.5% | 48.9% |
| sindarosa | 2620 / 650 | 2720 / 675 | 40.3% | 50.6% |
| cyclonius | 5000 / 1080 | 5090 / 1100 | 44.3% | 50.6% |
| fiara | 5400 / 1520 | 5230 / 1470 | 58.0% | 51.1% |
| curomo | 5800 / 1200 | 5780 / 1195 | 54.5% | 48.9% |
| echo | 6200 / 1600 | 6330 / 1630 | 48.3% | 46.6% |
| morblass | 3950 / 1070 | 4100 / 1110 | 49.4% | 51.7% |
| treenoc | 6500 / 1270 | 6350 / 1240 | 52.3% | 50.0% |
| rokcore | 2100 / 650 | 2060 / 640 | 52.3% | 52.8% |
| lavax, ishimi | unchanged | | 50.0%, 49.4% | 50.0%, 46.6% |

Spread 46.6-52.8% (was 37.5-63.6%). The 2v2 baseline was re-recorded too (it moves with the 1v1 numbers; its spread is unchanged in character, see
above). 2v2 time-over rate 10.6% (1v1 2.0%): ideas/done/2v2-time-over-regression.md.

## Arcade movement feel (SIM_VERSION 66)

Reason for the re-record: Arcade heroes now accelerate, brake and turn (walk inertia), the dash follows a front-loaded curve, a press from dash tick 10
cancels into the attack, and walls slide (FUN-DESIGN 2.3a). Classic is unchanged. Measured with `tools/sim/move-probe.ts` (Fiara):

| | before | after |
|---|---|---|
| walk px per tick from standing | 7, 7, 7, 7 | 2.45, 4.9, 7, 7 |
| stop after release | instant | slides about 3 ticks |
| dash distance | 252 px | 253 px (fast start, slow tail) |
| reversal dx over 3 ticks | -21 | -14.35 |

The extra commitment shifted the races, so `ARCADE_RACE_NUMBERS` and `ARCADE_2V2_LIFE_PM` were nudged and the Arcade goldens and both baselines
re-recorded. Arcade 1v1 win rates 47.2-53.4%, no stalemates, no timeouts. Arcade 2v2 is noisy (88 matches per race, +-5-8 points): roughly 38-69%,
the old baseline was 43.2-61.4% and cyclonius was already high; follow-up in ideas/. The scripted AI still walks, dashes and dodges.

## Arcade backward walk (SIM_VERSION 67)

Owner request: in Arcade, moving backwards (the held direction's x points away from the opponent's x) runs at 50% of forward speed
(`BACKWARD_WALK_PM` 500 in `src/core/data/arcade.ts`, applied to the x walk target in `arcadeMove`; vertical movement, a lone hero with no foe and Classic are
unchanged). Reason for the re-record: every Arcade golden shifted (the scripted choreographies walk away from the foe to the wall, so `tools/gen/arcade-moves.ts`
gives those legs twice the ticks), and the Classic goldens changed only in the header `simVersion`.

The scripted AI retreats and keeps playing: the Arcade 1v1 tournament has no stalemates and no timeouts. The first run without a retune moved five races
(echo 41.5%, curomo 58.5%, fiara 57.4%, morblass 54.5%), so `ARCADE_RACE_NUMBERS` life was nudged (echo 6400 -> 6750, curomo 5670 -> 5420, fiara 4295 -> 4210,
morblass 4150 -> 4080, sindarosa 2917 -> 2860). Arcade 1v1 win rates now 44.3-54.5% (1056 matches); both baselines re-recorded. Arcade 2v2 is noisy (88 matches
per race): roughly 37.5-60.2%, no stalemates or timeouts; `ARCADE_2V2_LIFE_PM` was left alone (a trial re-fit swung treenoc by 20 points on partner pairing alone).

## Arcade style-align (SIM_VERSION 69)

Roster WP 0.4, owner-approved 2026-11-14 (ideas/done/roster-24-heroes.md): the Arcade `RANGED` flag (`src/core/sim/systems/arcade/meter.ts`) follows
`HERO_STYLE` (`src/core/data/hero-style.ts`) instead of the primary ability's kind. Fiara, Morblass and Rokcore became ranged (no Charge, weather charge by
casting), Wispera melee (Charge, weather charge by walking), and the AI's spacing flips with them, so the HUD's "Ranged heroes have no charge" is now true for
every hero. Classic is unchanged. Reason for the re-record: the Arcade goldens and both Arcade baselines (Charge, weather charge and AI spacing change for
four heroes); the Classic goldens changed only in the header `simVersion`.

Arcade 1v1, `corepack pnpm balance:compare --ruleset arcade` (16 seeds per pairing, 1056 matches). With the old numbers the flag alone moved wispera to 57.4% and
ishimi to 38.6%, so `ARCADE_RACE_NUMBERS` was re-fit for those two (wispera [7950, 1355] -> [7575, 1291], ishimi [5000, 1420] -> [5400, 1535]); fiara, morblass and
rokcore kept theirs.

| | curomo | cyclonius | echo | fiara | ishimi | lavax | morblass | pax | rokcore | sindarosa | treenoc | wispera |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| win % | 51.7 | 47.7 | 49.4 | 50.0 | 49.4 | 50.6 | 50.0 | 52.3 | 51.7 | 48.3 | 48.9 | 50.0 |

No stalemates or timeouts. Style means: melee 0.505, ranged 0.497 (0.511 / 0.492 before); melee against ranged 0.507 (std err 0.021); no style findings.
A second 16-seed run from seed 41 gave 45.5-54.5%, melee 0.495 / ranged 0.503, one stalemate.

Arcade 2v2, `corepack pnpm balance:record --ruleset arcade --team-size 2` (8 seeds, 528 matches, fixed partners). The first run flagged an all-ranged team
(fiara + sindarosa) at 38.1% against the field, so `ARCADE_2V2_LIFE_PM` rose for fiara (700 -> 760), morblass (881 -> 920) and rokcore (670 -> 740). Win rates
range 40.9-63.6% (fiara 48.9, morblass 51.1, rokcore 47.7, wispera 46.6); style means melee 0.532, ranged 0.477 (0.529 / 0.479 before). The 2v2 tournament is
noisy (88 matches per race, +-5-8 points): a 16-seed run from seed 41 put the four at 46.6-52.8% but moved others by up to 10 points (lavax 40.9 -> 53.4,
treenoc 63.6 -> 58.0). Echo and treenoc (about 60%) and pax and lavax (low) were outliers before this change too; as in SIM_VERSION 67 their 2v2 life was left
alone.

## Arcade Fire Blast falloff (SIM_VERSION 71)

Fire Blast grows and fades with range in Arcade ([FUN-DESIGN 2.27](FUN-DESIGN.md)). Baselines re-recorded with `balance:record --ruleset arcade` and `--team-size 2` (reason: the falloff changes every Arcade Fire Blast hit, clash and miss).

Arcade 1v1 (1056 matches): win rates 47.2-53.4 percent (sindarosa 48.3 -> 50.0, curomo 51.7 -> 48.3, pax 52.3 -> 53.4, treenoc 48.9 -> 47.2), no stalemates or timeouts, no race moved past the 5 point tolerance. No `ARCADE_RACE_NUMBERS` re-fit was needed.

Arcade 2v2 (528 matches): sindarosa 50.0 -> 40.9 (the only race past tolerance; a close-range blast is weaker for long-range pairings), rokcore 47.7 -> 52.3, ishimi 45.5 -> 48.9, others within 3.5 points. Echo and treenoc (64-66 percent) and pax and lavax (low) were outliers before this change and are left alone.

## Arcade 2v2 round length (SIM_VERSION 78)

The nightly fun gate wants a 2v2 round median of 50-85 s; v77 measured 44.32 s. `ARCADE_2V2_LIFE_SCALE_PM` = 1300 (`src/core/sim/arcade-numbers.ts`) multiplies 2v2 hero life on top of the unchanged `ARCADE_2V2_LIFE_PM` table (two-step floor); team size 3 uses the table as is, 1v1 and Classic are untouched. Life only: supers, guard drain, damage and cooldowns are unchanged.

Legacy-12 2v2 (8 seeds, 528 matches): round median 44.32 -> 62.18 s, p90 57.96 -> 83.68 s, time-over 0.2% -> 0%, stalemate 0, first hit 1.68 -> 1.70 s, hits per minute 82.0 -> 87.2, comeback 0.811 -> 0.813, worst/best race 0.398/0.659 -> 0.386/0.591. `fun:noise --team-size 2` (4 blocks): median 61.9-63.3 s. 1v1 stays at 31.96 s (band 30-55, thin margin; a size-1 life scale of 1150 would give 37.12 s and is the ready lever, not applied). 3v3 is not gated and ran a 65 s median at v77; x1.3 would give 100.8 s with 28.7% time-overs, so it was left alone.

Largest legacy-12 2v2 race shifts: echo 62.5 -> 44.3, lavax 42.0 -> 58.0, fiara 45.5 -> 56.8, wispera 48.9 -> 38.6, sindarosa 39.8 -> 50.0, rokcore -8.0pp, treenoc 65.9 -> 59.1 (burst and trap heroes lose relative power because their damage is fixed). The Arcade 2v2 baseline was re-recorded; the 1v1 Arcade and Classic baselines are unchanged (+0.0pp).

Roster-24 full-roster 2v2 check (26 seeds, 7176 matches, win rate by hero): quarrak 55.9, nykra 53.7, umbrel 51.6, zephra 50.6, durrok 50.3, hyalia 50.1, glimmaw 49.3, abyssor 48.2, brazgor 48.1, kindrel 48.0, vortigal 44.6, ouroth 41.4. All inside 0.40-0.60; element melee-ranged gaps air -0.034, earth -0.029, fire -0.030, water +0.007 (limit 0.1). vortigal, ouroth and quarrak are outside the 0.45-0.55 soft band: a follow-up retune of `ARCADE_2V2_LIFE_PM` may nudge them. morblass now has 1.196x its 1v1 life in 2v2 (1.124x since SIM_VERSION 86), lavax and sindarosa about 1.04x.

## Arcade crowd control, flag on vs off (CB5, flag stays off)

`pnpm sim:match --tournament --ruleset arcade --ai-level 3 --seeds 16 [--cc] --json`, 176 games per race, 2026-11-15. The AI does not yet read crowd-control
statuses (no selfCc and foeCc observation fields), so this is a lower bound on how the flag plays.

| Race | Off | `--cc` | Race | Off | `--cc` |
|---|---|---|---|---|---|
| Pax | 53.4 | 40.3 | Sindarosa | 50.0 | 52.8 |
| Rokcore | 52.3 | 48.9 | Wispera | 50.0 | 48.3 |
| Lavax | 51.7 | 58.0 | Echo | 48.9 | 41.5 |
| Ishimi | 50.6 | 48.3 | Curomo | 48.3 | 41.5 |
| Fiara | 50.0 | 52.3 | Cyclonius | 47.7 | 55.1 |
| Morblass | 50.0 | 67.0 | Treenoc | 47.2 | 46.0 |

Decision: the flag stays off by default. With it on, Morblass reaches 67.0 percent (above the 65 limit) and Pax drops to 40.3, so enabling it would
need a retune and the AI observation fields first. No `SIM_VERSION` bump and no baseline was re-recorded.

## Arcade life retune (SIM_VERSION 86)

Owner request 2026-11-17 (work on balance a bit more). Data only, Arcade only (Classic hashes and baseline unchanged): `ARCADE_RACE_NUMBERS` life wispera 7575 -> 7365 and treenoc 6050 -> 6215, with `ARCADE_2V2_LIFE_PM` wispera 632 -> 650 and treenoc 714 -> 695 (their 2v2 and 3v3 life is bit-identical); `ARCADE_2V2_LIFE_PM` ishimi 720 -> 670, morblass 920 -> 865, fiara 760 -> 730, cyclonius 770 -> 810.

- 1v1 (seeds 1+41, 352 games/race): wispera was the only outlier (55.4%, z 3.51), treenoc weakest (46.6%); after: 52.0% and 50.6%, SD 3.0 -> 2.2 pp.
- 2v2 (random partners, 32 seeds, 2112 matches): ishimi 58.4% (z 4.5), morblass 56.8%, fiara 56.3%, cyclonius weak 45.3%; after the change all races are in 44.7-55.4%, SD 5.2 -> 3.2 pp. pax (55.4%) and treenoc (44.7%) are the next step.
- 3v3 (report only): SD 7.0 -> 5.9 pp; pax, sindarosa and cyclonius are still outside 45-55%.
- Fun gates pass before and after (1v1 round median 31.56 s).
- The 8-seed fixed-partner 2v2 fixture (88 games/race, SE about 5.3) moved more than 5 pp for cyclonius, morblass, pax, treenoc and wispera, so the random-partner run is the measure.
- Tour boss: AI teams beat the Void 46.2% vs 51.4% (boss-probe 12); the Void numbers are unchanged.

## Arcade stun-immunity retune (SIM_VERSION 99)

SIM_VERSION 98 (stun immunity, 20 ticks) moved wins from ranged to melee: melee vs ranged .454 -> .591, style gap about .099 (limit .06). Data-only retune of six `ARCADE_RACE_NUMBERS` rows (life, damage; `STUN_IMMUNE_TICKS` stays 20, `ARCADE_2V2_LIFE_PM` untouched): fiara 4210/1373 -> 4508/1470, pax 4600/1442 -> 4351/1364, wispera 7365/1291 -> 6833/1198, treenoc 6215/1180 -> 5998/1139, rokcore 1850/640 -> 1949/674, sindarosa 2860/724 -> 3001/760 (plan: Rank 1 option A).

Measurements (1v1, 16 seeds per block, SE about 3.8 pp per race; seeds 1-16 is the committed baseline, seeds 41-56 the second block):

| Race | v98 (1-16) | v99 (1-16) | v99 (41-56) | Mean of both |
|---|---|---|---|---|
| wispera | 64.2 | 50.6 | 44.3 | 47.5 |
| pax | 60.2 | 51.7 | 54.5 | 53.1 |
| treenoc | 56.3 | 50.0 | 44.9 | 47.5 |
| fiara | 39.8 | 43.2 | 46.0 | 44.6 |
| rokcore | 42.0 | 49.4 | 48.9 | 49.2 |
| sindarosa | 42.6 | 47.2 | 46.0 | 46.6 |

Style (seeds 1-16): melee vs ranged 59.1 -> 51.1, melee mean .558 -> .507, ranged mean .459 -> .495. Seeds 41-56: melee vs ranged 48.4, mean gap .017. Untouched races (v99 1-16 / 41-56): ishimi 54.0 / 57.4 (high, noise-level, not retuned), lavax 52.8 / 55.1, curomo 52.8 / 52.3, cyclonius 51.7 / 50.0, morblass 48.3 / 51.7, echo 48.3 / 48.9.

Open: fiara is still the weakest (about 44.6 percent over both blocks, inside noise of .45); the planned Rank 3 lever (`HIT_STUN_OVERRIDE` fireball or Fireball cooldown 26 -> 25) was not applied. A melee-favouring mechanic may still hide behind the data; the two-block means show no style gap above .06. Baselines re-recorded: Arcade 1v1 and Arcade 2v2 (the 2v2 life table is unchanged, the base numbers move); Classic is unchanged.

The scripted `arcade-moves` golden needed two edits for sindarosa's extra life (`tools/gen/arcade-moves.ts`): round 1 beat-down 12 -> 15 cones (the cones now finish p2), and the parry segment moved to the start of round 3. `trap.test.ts` uses fiara's new damage 1470.

Verification (v99, measurements, 2026-11-22; no further data change): `control-streaks.mts 4 180 6` streaks >= 180 ticks: v98 47 of 7897 (0.595%), v99 48 of 8072 (0.595%), so no worse. Arcade 2v2 (balance:compare, 8 fixed-partner seeds): style melee vs ranged 48.9% (gap .011), melee mean .493, ranged .505; report-only finding air trio gap -0.108; treenoc 71.6, pax 36.4 (2v2 life table untouched, a follow-up for `ARCADE_2V2_LIFE_PM`). `fun:gates` (seeds 8): all gates pass; 1v1 round median 31.08 s, worst/best race 0.443/0.568; 2v2 round median 59.02 s, worst/best 0.364/0.716. Not retuned: fiara 44.6 (two-block mean, within noise of .45) and ishimi 55.7; option B moves fiara the wrong way and Rank 2 applies only when lavax, morblass or cyclonius fall below .45 (none did: 55.1, 51.7, 50.0 in block 2), so no second re-record.

## Arcade 2v2 life retune (SIM_VERSION 100)

After SIM_VERSION 99 the 2v2 fixture (8 seeds, partner = race index + 6) had pax .364 and treenoc .716. Data-only change to three `ARCADE_2V2_LIFE_PM` rows (1v1 bit-identical): pax 660 -> 675, wispera 650 -> 690, echo 650 -> 680 (660, 650, 650 before SIM_VERSION 100). Cyclonius stays 810 and Rank 2 (treenoc, ishimi) is not applied (plan `.scratch/plans/2v2-life-retune.md`).

All numbers are measurements (not estimates). Random-partner = `snag-trap-teams.mts partners 2 32` (2112 matches, on-roster win %, SE about 1.9 pp); fixture = `balance:compare --ruleset arcade --team-size 2` (88 games/race, SE about 5.3 pp). R0 is v99 with no mods.

| Race | Random R0 | Random v100 | Fixture R0 | Fixture v100 |
|---|---|---|---|---|
| curomo | 58.1 | 56.1 | 44.3 | 46.6 |
| ishimi | 57.1 | 56.9 | 46.6 | 48.9 |
| fiara | 53.9 | 51.7 | 56.8 | 58.0 |
| morblass | 53.9 | 54.3 | 50.0 | 46.6 |
| rokcore | 53.4 | 51.8 | 47.7 | 48.9 |
| cyclonius | 51.0 | 47.9 | 58.0 | 59.1 |
| pax | 49.9 | 53.2 | 36.4 | 39.8 |
| lavax | 49.0 | 48.9 | 53.4 | 53.4 |
| wispera | 44.7 | 48.3 | 44.3 | 46.6 |
| sindarosa | 44.5 | 45.4 | 40.9 | 40.9 |
| echo | 44.3 | 47.7 | 50.0 | 48.9 |
| treenoc | 40.2 | 38.0 | 71.6 | 62.5 |

Why not plan option A (pax 740, cyclonius 750, wispera 690): the random-partner run showed pax 60.3 (+10.4 pp) and cyclonius 43.2 (-7.8 pp), so cyclonius stays and pax was refit to 675 (695 gave 57.1). Fixture and random partners disagree for treenoc: .716 in the fixture is a lead-order effect (treenoc+ishimi .716 led by treenoc, .466 led by ishimi); on random partners treenoc is the weakest (38.0), so Rank 2 (which would cut treenoc further) was not applied.

Style (fixture): melee mean .489, ranged .508, melee vs ranged 48.2%; air trio gap -0.113 (limit .10, report only; -0.159 with option A).

Fun gates (seeds 8, measurement): all pass; 2v2 round median 60.06 s (59.02 before), worst/best race 0.398/0.625; 1v1 round median and worst/best 0.443/0.568 unchanged.

Open, not met: on random partners curomo 56.1, ishimi 56.9 and treenoc 38.0 are still outside .45-.55 (morblass 54.3 is inside). In the fixture pax 39.8 is just under .40 (noise-level, SE 5.3) and treenoc 62.5 is a lead-order exception. Fixing treenoc, ishimi and curomo is Rank 2 or a separate retune; making the fixture play both lead orders is Rank 3 (not built).

## Arcade 2v2 life retune (SIM_VERSION 101)

After SIM_VERSION 100 random partners had treenoc 38.0 and curomo/ishimi/morblass 54-57. Data-only change to six `ARCADE_2V2_LIFE_PM` rows (1v1 bit-identical, size < 2 returns hpPm): treenoc 695 -> 785, ishimi 670 -> 630, curomo 740 -> 700, echo 680 -> 710, wispera 690 -> 710, sindarosa 800 -> 830. One round (set E) was enough; no half-step or 1.5x-step correction (plan `.scratch/plans/2v2-life-retune-2.md`). R0 (v100) is the previous section's measured table.

Measured (not estimates): random partners = `snag-trap-teams.mts partners 2 32` (2112 matches, on-roster win %, SE about 1.9 pp, 0 stalemates, p50 151 s); fixture = `balance:compare --ruleset arcade --team-size 2` (88 games/race, SE about 5.3 pp). Estimates (e) are from the plan.

| Race | Random v100 | Random v101 | est (e) | Fixture v100 | Fixture v101 |
|---|---|---|---|---|---|
| pax | 53.2 | 53.0 | 52.2 | 39.8 | 44.3 |
| rokcore | 51.8 | 52.0 | 50.8 | 48.9 | 51.1 |
| morblass | 54.3 | 51.8 | 53.3 | 46.6 | 43.2 |
| wispera | 48.3 | 51.8 | 50.2 | 46.6 | 42.0 |
| treenoc | 38.0 | 51.0 | 49.8 | 62.5 | 64.8 |
| fiara | 51.7 | 50.1 | 50.7 | 58.0 | 50.0 |
| ishimi | 56.9 | 50.1 | 50.1 | 48.9 | 46.6 |
| cyclonius | 47.9 | 49.4 | 46.9 | 59.1 | 54.5 |
| curomo | 56.1 | 49.2 | 49.8 | 46.6 | 43.2 |
| echo | 47.7 | 48.7 | 50.1 | 48.9 | 56.8 |
| lavax | 48.9 | 47.4 | 47.9 | 53.4 | 55.7 |
| sindarosa | 45.4 | 45.4 | 48.1 | 40.9 | 47.7 |

Zero-sum check (-d/11): the six unchanged races (pax, rokcore, morblass, fiara, lavax, cyclonius) moved -0.4 pp on average against -0.95 predicted, inside the 1.4 pp run noise. Random-partner spread 45.4..53.0 (was 38.0..56.9); every race is in .45-.55 (acceptance met), sindarosa is at the edge (45.4, did not move despite +3.75% life; the 1.5x step 845 was not tried). Random-partner element trio means: fire 47.6, water 50.4, air 50.0, earth 52.0, so the largest gap is 4.4 pp (limit 10). Fixture: air trio gap -5.1 pp (mean(echo, wispera) 49.4 minus cyclonius 54.5; limit 10); fixture treenoc 64.8 is the documented lead-order exception (treenoc-led treenoc+ishimi), every other fixture race is .42-.57. Style (fixture): melee mean .502, ranged .498, melee vs ranged 50.4%.

Fun gates (seeds 8, team size 2, measurement): all pass; round median 61.76 s, worst/best race 0.42/0.648. `fun:gates --team-sizes 3` has no bands (the run aborts), so 3v3 stays report only; boss-probe output was recorded at `.scratch/boss-E.txt` (not committed, no v100 reference rerun).

Re-record: arcade and classic goldens (Classic changes only the simVersion header) and `arcade-2v2-baseline.json`.

## Arcade 2v2 hidden-hero life retune (SIM_VERSION 102)

After SIM_VERSION 101 the full-roster 2v2 tournament (`run-match.ts --tournament --roster full --ruleset arcade --team-size 2 --ai-level 3 --seeds 16`, 4416 matches, plan was a disposable scratch file, not kept in the repo) showed every team as one fixed legacy + hidden pair (legacy hero at index i, hidden hero at i + 12), with pair means .364-.677. Released races are held (their random-partner rates are in band at v101). Data-only change to eight hidden-hero `ARCADE_2V2_LIFE_PM` rows (1v1 untouched): kindrel 725 -> 755, nykra 740 -> 655, quarrak 725 -> 675, brazgor 460 -> 490, durrok 590 -> 625, zephra 760 -> 830, abyssor 430 -> 475, vortigal 740 -> 650. Held: hyalia, glimmaw, ouroth, umbrel.

Method (measurements, `TTE_MODS` life mods, one sim process, no repo edit until accepted; SE about 2.6 pp per team, 1.8 pp per pair mean). Round 1 used the plan's set A (zephra 865, vortigal 610, nykra 630): zephra pair .571, treenoc/vortigal .420 and nykra pair .461 were more than 3 pp off (slopes measured 1.5, 1.46 and 1.24 pp per 1% of life, higher than the plan's 1.0). Round 2 refit those three (zephra 830, vortigal 650, nykra 655); cap of 2 rounds reached.

Pair table (win rate, legacy-led / hidden-led, mean). before = v101, after = round 2 (committed values):

| pair | before legacy / hidden | before mean | after legacy / hidden | after mean |
|---|---|---|---|---|
| curomo / kindrel | .432 / .481 | .457 | .546 / .535 | .540 |
| cyclonius / nykra | .625 / .666 | .645 | .516 / .459 | .488 |
| echo / quarrak | .563 / .571 | .567 | .505 / .476 | .490 |
| fiara / hyalia | .552 / .463 | .508 | .541 / .471 | .506 |
| ishimi / brazgor | .440 / .432 | .436 | .476 / .489 | .482 |
| lavax / glimmaw | .505 / .507 | .506 | .489 / .501 | .495 |
| morblass / durrok | .432 / .446 | .439 | .462 / .495 | .479 |
| pax / zephra | .326 / .402 | .364 | .459 / .524 | .492 |
| rokcore / ouroth | .446 / .516 | .481 | .467 / .478 | .473 |
| sindarosa / abyssor | .375 / .408 | .391 | .470 / .530 | .500 |
| treenoc / vortigal | .726 / .628 | .677 | .514 / .500 | .507 |
| wispera / umbrel | .541 / .519 | .530 | .584 / .511 | .547 |

Spread .326-.726 -> .448-.584. 22 of 24 teams are inside .45-.55; the exceptions are wispera .584 and curomo .546/kindrel .535 pair mean .540 (within noise of the +-3 pp acceptance, not refit: the 2-round cap). Wispera is a released race, held; its rise is the field effect of fixing the low pairs. Random-partner (`snag-trap-teams.mts partners --roster full`) was not run for this change; the harness now accepts `--roster full` for the next retune.

Re-record: arcade and classic goldens (only `arcade-roster24-b1/-b2/-b3` change hash; every other golden changes only the simVersion header). `balance:compare --ruleset arcade --team-size 2` (legacy 12) is unchanged; no `balance:record`.

### Round 3 (SIM_VERSION 103)

Round 3 (the last, cap 3) used the random-partner pass at v102: `snag-trap-teams.mts partners 2 16 --roster full` (4416 matches, 0 timeouts, 1 stalemate; SE about 1.8 pp per race; raw output was in the agent worktree `.scratch/partners-full-v102.json` and `-v103.json`). Rate = team win rate over every roster the hero is on (lead or partner). At v102 most heroes were inside .45-.55, with these exceptions: abyssor .299, kindrel .585, sindarosa .592 (released, held), zephra .551 and umbrel .549 (within noise), curomo .454 / nykra .452 / durrok .437 (edge or just below). Wispera is .469 here, so its .584 in the fixed-pair table was a field effect and it is not touched.

Change (data only, 1v1 untouched): kindrel 755 -> 710, abyssor 475 -> 550 (one fit, slope about 1.4 pp per 1% of life). Re-run at v103: kindrel .585 -> .511, abyssor .299 -> .415 (still low, not refit: cap reached), and the rest moved by 1 pp or less except vortigal .527 -> .506 and brazgor .470 -> .489.

| race | v102 | v103 |
|---|---|---|
| sindarosa | .592 | .594 |
| zephra | .551 | .551 |
| umbrel | .549 | .546 |
| glimmaw | .537 | .542 |
| fiara | .543 | .535 |
| treenoc | .542 | .535 |
| morblass | .520 | .525 |
| ouroth | .512 | .521 |
| ishimi | .532 | .517 |
| cyclonius | .513 | .515 |
| kindrel | .585 | .511 |
| vortigal | .527 | .506 |
| lavax | .510 | .501 |
| brazgor | .470 | .489 |
| rokcore | .488 | .488 |
| hyalia | .479 | .488 |
| quarrak | .476 | .485 |
| pax | .487 | .479 |
| echo | .466 | .471 |
| wispera | .469 | .465 |
| nykra | .452 | .444 |
| curomo | .454 | .443 |
| durrok | .437 | .427 |
| abyssor | .299 | .415 |

Open for a later round (not a cap-3 change): abyssor is weak with any partner except sindarosa (as a partner about .32; the sindarosa/abyssor pair is .45), and sindarosa (released) is .59, as a partner about .66. Sindarosa was held because changing a released value moves the legacy goldens and arcade-2v2-baseline.json.

Re-record: `golden:record` (replay fixtures; reason: round 3 life retune). Legacy-12 balance is unaffected by hidden-hero rows.

### SIM_VERSION 104: shorter Arcade juggle and combo stun

Reason: long stuns removed agency (ideas/done/qa-r109-findings.md #2). Data change in `src/core/data/arcade.ts`: `JUGGLE_STUN_STEP` 2 -> 6, `COMBO_STUN_CAP_TICKS` 150 -> 120. Sweep of step {6, 8, 10} x cap {100, 120} with `fun:gates` (the plan's headline was 8/100); every cell passed all bands, so the mildest (6/120) was taken.

| step/cap | round median s | combo p90 | comeback | worst race | best race |
|---|---|---|---|---|---|
| 2/150 (v103) | 31.08 | 5 | .642 | .443 | .568 |
| 6/100 | 30.98 | 4 | .644 | .398 | .614 |
| 6/120 (chosen) | 30.50 | 4 | .642 | .398 | .614 |
| 8/100 | 30.46 | 4 | .680 | .409 | .614 |
| 8/120 | 30.50 | 4 | .680 | .409 | .614 |
| 10/100 | 30.70 | 4 | .659 | .398 | .591 |
| 10/120 | 30.74 | 4 | .659 | .398 | .591 |

The round median (floor 30 s) is close to its band edge. Fiara's stun share as victim fell 21.5% -> 18.8%. Re-record: `golden:record --ruleset arcade` and `golden:record` (Classic header only), `balance:record --ruleset arcade` with and without `--team-size 2`; `baseline.json` (Classic) untouched.

## Arcade 2v2 sindarosa and abyssor life retune (SIM_VERSION 106)

After SIM_VERSION 105 the random-partner pass (`snag-trap-teams.mts partners 2 16 --roster full`, 4416 matches, SE about 1.8 pp per race) had sindarosa (released) at .622 and abyssor (hidden) at .445. A previous pass at v103 gave .594 and .415; the v104-v105 changes moved both. Data-only change to two `ARCADE_2V2_LIFE_PM` rows (1v1 untouched). Method: `TTE_MODS` life mods, one process, no repo edit until accepted, cap 2 rounds. All numbers are measurements; the slope used to pick round 1 was an estimate (1.4 pp per 1% life for sindarosa, 0.7 for abyssor; measured round 1 gave 1.4 and 0.7).

| round | sindarosa life | abyssor life | sindarosa rate | abyssor rate |
|---|---|---|---|---|
| v105 baseline | 830 | 550 | .622 | .445 |
| 1 | 800 | 575 | .571 | .477 |
| 2 (committed) | 785 | 590 | .563 | .527 |

Abyssor is inside .45-.55. Sindarosa is still above the band (.563, about 0.7 SE over .55); the 2-round cap was reached, so a further step (about 760) is left for the next pass. Lead-only rates: sindarosa .587 -> .524, abyssor .438 -> .503. Every other race moved by 2.5 pp or less (fiara .581 -> .592, morblass .588 -> .590, durrok .389 -> .385).

Re-record: all goldens (Arcade `arcade-*` hashes change; Classic only the simVersion header) and `arcade-2v2-baseline.json` (the fixed-partner sindarosa row moved 45.5 -> 36.4%, past the 5 pp tolerance; echo +3.4 pp and cyclonius/lavax +2.3 pp are within it).

## Arcade 1v1 low-band life re-fit (SIM_VERSION 108)

After the v104 stun change moved 1v1 wins from melee to ranged (melee vs ranged 40.4%, 43.0% in two blocks), the low band (pax, echo, treenoc) sat at .41-.45 and lavax at .65. Data-only change to four `ARCADE_RACE_NUMBERS` `hpPm` rows, with `ARCADE_2V2_LIFE_PM` offset exactly so 2v2 and 3v3 team life is bit-identical (v86 method: `floor(hpPm * f / 1000)` equals the old team life for every row). All numbers are measurements (1v1, aiLevel 3). Block A is `balance:compare --ruleset arcade` (seed set of the baseline, SE about 3.8 pp); block B is `sim:match --tournament --ruleset arcade --ai-level 3 --seeds 16 --seed 41 --style` (560 games per race, SE about 2 pp). The what-if used `TTE_MODS` (hp and life mods, no repo edit) with 2 rounds.

| race | v107 hpPm / 2v2 factor | v108 | A before | B before | mean before | A after | B after | mean after |
|---|---|---|---|---|---|---|---|---|
| pax | 4351 / 675 | 4540 / 647 | .409 | .466 | .438 | .483 | .517 | .500 |
| echo | 6750 / 710 | 7250 / 661 | .415 | .398 | .407 | .466 | .472 | .469 |
| treenoc | 5998 / 785 | 6540 / 720 | .443 | .455 | .449 | .483 | .528 | .506 |
| lavax | 4000 / 804 | 3680 / 874 | .653 | .580 | .617 | .540 | .494 | .517 |

Round 1 (pax 4830, echo 7548, treenoc 6540, lavax 3602) overshot: pax .588, echo .557, lavax .480 (two-block means), treenoc .475. Measured slopes from it: pax about 1.5 pp per 1% life, echo about 1.3, lavax about 1.4, treenoc about 0.3 (noisy). Round 2 (committed) re-fit pax, echo, lavax with them; treenoc kept at 6540.

Untouched races (block A before -> after): curomo .472 -> .489, cyclonius .528 -> .534, fiara .500 -> .483, ishimi .557 -> .540, morblass .568 -> .540, rokcore .506 -> .500, sindarosa .494 -> .483, wispera .455 -> .460. Block B: sindarosa .477 -> .420 and wispera .489 -> .489, fiara .438 -> .438. Melee vs ranged 40.4% -> 46.3% (A), 43.0% -> 49.1% (B); report-only.

Fun gates (1v1): round median 30.5 s -> 30.9 s, worst race .398 -> .432, best race .614 -> .545, all ok; the 2v2 block is identical to before (round median 59.12 s, worst .364, best .648). 2v2 fixture baseline (`balance:compare --team-size 2`) shows 0.0 pp everywhere. The random-partner 2v2 pass was not re-run (team life is unchanged by construction).

Open: echo is still .47 and sindarosa is .42-.48 in block B (about 1 SE under); curomo and wispera stay .46-.49. Next pass could lift echo about 2% and sindarosa 1v1 life, via `TTE_MODS`.

Re-record: Arcade 1v1 goldens (`arcade-1v1`, `arcade-run`) and `arcade-baseline.json` change; other goldens change only the simVersion header; `arcade-2v2-baseline.json` and `baseline.json` do not move.

## Arcade 2v2 life retune from the v108 random-partner pass (SIM_VERSION 109)

At SIM_VERSION 108 the random-partner pass (`snag-trap-teams.mts partners 2 16 --roster full`, 4416 matches, SE about 1.8 pp per race) had fiara .592 and morblass .590 above the band and echo .417, nykra .421, durrok .385 below it (quarrak .434 and sindarosa .563 within about 1 SE: held). v106 and v108 are one sample (team life was bit-identical, seeds deterministic). Data-only change to five `ARCADE_2V2_LIFE_PM` rows (`hpPm` untouched, so Classic and Arcade 1v1 are bit-identical; 3v3 reads the same table and moves by the same life percent). Round 0 re-measure: `balance:compare --ruleset arcade` and `--team-size 2` 0.0 everywhere; `fun:gates` 1v1 round median 30.92 s, 2v2 59.12 s, all ok. Round 1 was dry-run with `TTE_MODS` (`life:` edits) before the source edit, the same seeds as R0.

| race | factor | team life | R0 rate (108) | R1 rate | R1 lead-only |
|---|---|---|---|---|---|
| fiara | 730 -> 682 | -6.6% | .592 | .542 | .554 |
| morblass | 865 -> 810 | -6.4% | .590 | .495 | .516 |
| echo | 661 -> 700 | +5.9% | .417 | .476 | .492 |
| nykra | 655 -> 692 | +5.7% | .421 | .472 | .465 |
| durrok | 625 -> 675 | +8.0% | .385 | .462 | .481 |

Round 1 met the acceptance bar, so round 2 was not run. All five moved races are in .45-.55 and at least halfway to .50. Untouched races: sindarosa .563 -> .551, quarrak .434 -> .433, curomo .450 -> .449 (all within noise; quarrak and curomo stay at the band edge), no untouched race moved past .432-.568. Measured slopes (pp per 1% team life, one-step): fiara about 0.8, morblass about 1.5, echo about 1.0, nykra about 0.9, durrok about 1.0 (measurements, SE about 1.8 pp each, so only the pooled value, about 1.0, is meaningful; the plan's 1.4 undershot safely).

Open: quarrak (.433) and curomo (.449) sit at the band edge; pre-checked next rows are quarrak 675 -> 705 and curomo 700 -> 720. Pax note: the v108 "team life unchanged" is off by 1 pm for pax (4351 x 675 -> team 2936, 4540 x 647 -> 2937; 2v2 3816 -> 3818): same HP at max health 100, +1 HP at e.g. 120; no integer factor gives 2936, so it is left as is.

Re-record: `golden:record --ruleset arcade` and `golden:record` (Classic header only), `balance:record --ruleset arcade --team-size 2` (fixed-partner fixture, regression only); `arcade-baseline.json` and `baseline.json` (1v1) untouched.

## Arcade legacy ranged damage re-fit (SIM_VERSION 111)

Plan round R3 (balance-24): the three legacy ranged heroes that led both rosters had `damagePm` cut 2.5%: morblass 1120 -> 1092, cyclonius 1100 -> 1072, lavax 870 -> 848 (`ARCADE_RACE_NUMBERS`; `hpPm` and `ARCADE_2V2_LIFE_PM` untouched; Classic never reads the table). All numbers are measurements (aiLevel 3, 16 seeds per pairing; seed 1 = fixtures before and after, seed 41 = `sim:match --tournament --seed 41`; SE about 2.6 pp per hero in the full roster, about 3.8 pp in the 12 roster).

| hero | 12 roster seed 1 | 12 roster seed 41 | full roster seed 1 | full roster seed 41 |
|---|---|---|---|---|
| morblass | .540 -> .528 | .534 -> .551 | .579 -> .560 | .546 -> .543 |
| cyclonius | .534 -> .506 | .557 -> .540 | .571 -> .560 | .573 -> .576 |
| lavax | .540 -> .511 | .494 -> .489 | .560 -> .524 | .497 -> .476 |

12 roster seed 1: all twelve heroes .460-.545 (before .460-.540; ishimi .545 is now the top). Seed 41 12 roster: the spread is .42-.55 (before .42-.568), sindarosa .42 and fiara .438 unchanged. The seed-41 morblass move (+1.7 pp) is inside noise; the effect of -2.5% damage is about 1 pp per hero, smaller than the SE, so only the seed-1 columns (the three heroes together -1.2 to -3.6 pp) are suggestive. Melee vs ranged (12 roster, seed 1): .476/.517 -> .485/.510. Full roster seed 1: melee .457 -> .461, ranged .544 -> .539. 2v2 fixed-partner fixture moved with noise only (SE about 7 pp).

Re-record: `golden:record` (Classic, header only) and `golden:record --ruleset arcade` (all Arcade goldens change hash), `balance:record --ruleset arcade [--roster full | --team-size 2]`; `baseline.json` (Classic) untouched, `balance:compare` Classic shows 0.0 pp everywhere.

## Arcade legacy melee life re-fit (SIM_VERSION 112)

Plan round R4 (balance-24): three legacy melee heroes got about +3% 1v1 life with exact 2v2 offsets so 2v2/3v3 team life is bit-identical (v86 method): wispera `hpPm` 6833 -> 7041 (+3.04%; no integer factor gives exactly +3%, the pair 7041 x 689 gives floor 4851 = floor(6833 x 710)), 2v2 710 -> 689; echo 7250 -> 7464, 2v2 700 -> 680 (team 5075); pax 4540 -> 4677, 2v2 647 -> 628 (team 2937). `damagePm` untouched; Classic never reads the table. All numbers are measurements (aiLevel 3, 16 seeds per pairing; seed 1 = fixtures before and after, seed 41 = `sim:match --tournament --seed 41`; SE about 2.6 pp per hero in the full roster, about 3.8 pp in the 12 roster).

| hero | 12 roster seed 1 | 12 roster seed 41 | full roster seed 1 | full roster seed 41 |
|---|---|---|---|---|
| wispera | .460 -> .483 | .483 -> .500 | .418 -> .451 | .435 -> .465 |
| echo | .506 -> .545 | .477 -> .528 | .399 -> .424 | .399 -> .429 |
| pax | .511 -> .528 | .528 -> .511 | .370 -> .408 | .389 -> .394 |

12 roster seed 1: all twelve heroes .455-.545 (before .460-.545). Seed 41: .443-.551 (before .420-.551). Full roster: the three gain +0.5 to +3.8 pp in all but pax seed 41 (+0.5, noise-level) and wispera lands near .45-.47 as planned; the legacy melee five remain below .45 in the full roster (the polarization against the hidden 12 is a mechanic question, not a row one). `arcade-2v2-baseline.json` and Classic `baseline.json` compare at 0.0 pp everywhere (team life unchanged).

Re-record: `golden:record` (Classic, header only) and `golden:record --ruleset arcade` (Arcade goldens with wispera, echo or pax change content), `balance:record --ruleset arcade` and `--roster full`.

## Arcade outlier re-fit (SIM_VERSION 114)

Plan round R5 (balance-24): four heroes outside the 1v1 .40-.60 or 2v2 .35-.65 bounds in the 16-seed pass (released roster, aiLevel 3, 368 games per hero per mode) were re-fitted in one round, all in `src/core/sim/arcade-numbers.ts`: sindarosa `hpPm` 3001 -> 2806 (-6.5% at every size; 2v2 785 kept), fiara `hpPm` 4508 -> 4235 with `ARCADE_2V2_LIFE_PM` 682 -> 726 (1v1 life only; team life 3074 bit-identical, v86 method), curomo `hpPm` 5420 -> 5880 (+8.5% at every size; 2v2 700 kept), treenoc `damagePm` 1139 -> 1253 (+10%, supers unaffected). Classic never reads these tables.

| hero, mode | before | after |
|---|---|---|
| sindarosa 1v1 | .630 | .579 |
| fiara 1v1 | .611 | .573 |
| treenoc 1v1 | .383 | .492 |
| curomo 1v1 | .359 | .454 |
| abyssor-led 2v2 (sindarosa partner) | .668 | .630 |
| curomo-led 2v2 | .332 | .486 |
| sindarosa-led 2v2 | .571 | .552 |
| kindrel-led 2v2 (curomo partner) | .402 | .421 |
| treenoc-led 2v2 | .508 | .571 |

After round 1 every hero is inside both bounds: 1v1 .405 (brazgor, the lowest, 1 win above the limit) to .579; 2v2 .421 (kindrel) to .630 (abyssor). No round 2 was needed. Seed-41 hold-out, `--roster legacy` and 3v3 runs were not made.

Re-record: `golden:record --ruleset arcade` (nine Arcade goldens change content: arcade-moves, -weather, -tag, -tag3, -traps, -elemental, -cc, -ot, -run; arcade-1v1 and arcade-roster24-b1/b2/b3 change only the simVersion header), `golden:record` (Classic goldens header only), `balance:record --ruleset arcade` with `--roster full` and `--team-size 2`; `baseline.json` (Classic) untouched.

## Arcade retune R6 (SIM_VERSION 115)

Plan round R6 (balance-24), run after R5 left two edge entries: abyssor-led 2v2 .630 (top) and brazgor 1v1 .405 (bottom, 1 win above the limit). Two data-only constants in `src/core/sim/arcade-numbers.ts`: `ARCADE_2V2_LIFE_PM` abyssor 590 -> 560 (-5.1%; 1v1 bit-identical, 3v3 3367 -> 3195, 2v2 4377 -> 4153) and brazgor `hpPm` 4030 -> 4151 (+3.0% at every size, 2v2 570 kept: 3v3 2297 -> 2366, 2v2 2986 -> 3075). Classic never reads these tables. All numbers below are measurements (released roster, aiLevel 3, 16 seeds, `sim:match --tournament`), not estimates.

| hero, mode (seed 1, 16 seeds) | before | after |
|---|---|---|
| brazgor 1v1 | 40.5 | 45.4 |
| abyssor-led 2v2 (sindarosa partner) | 63.0 | 55.4 |

Result: with seeds 1-16 every hero is inside 40-60 in both modes. Seed-41 hold-out: vortigal 1v1 61.1 and treenoc 2v2 60.9 are just over 60; with a 16-seed SE of about 2.6 pp per hero they are treated as noise and not retuned (the seed-1 pass has both inside the band).

Held, not applied: the round-2 lever kindrel / treenoc / cyclonius 2v2 life tweak (kindrel 710 -> 730, treenoc 720 -> 700, cyclonius 810 -> 790; all 2v2-only, 1v1 bit-identical) stays unapplied because no seed-1 entry was out of band.

Re-record (SIM_VERSION 115): `golden:record --ruleset arcade` (roster24-b2 and b3 change content, the other Arcade goldens only the simVersion header), `golden:record` (Classic, header only), `balance:record --ruleset arcade` with `--roster full` and `--team-size 2` (`arcade-full-baseline.json`, `arcade-2v2-baseline.json`); `baseline.json` (Classic) untouched. Commit: 9b78e7f2.

## Arcade 2v2 retune R7 (SIM_VERSION 116)

Levers (ARCADE_2V2_LIFE_PM, 1v1 bit-identical; 3v3 moves too): treenoc 720 -> 695 (-3.47%), kindrel 710 -> 730 (+2.82%). Cyclonius 810 -> 790 skipped: its gate (32-seed mean above .58) failed, measured .569.

Measurement (2v2, released roster, 16 seeds each, lead-team win rate, seed 1 / seed 41):

| entry | before | after |
|---|---|---|
| treenoc-led | .587 / .609 | .541 / .516 |
| kindrel-led | .427 / .448 | .552 / .516 |
| cyclonius-led | .568 / .571 | .563 / .568 |
| vortigal-led | .549 / .541 | .462 / .496 |
| nykra-led | .500 / .489 | .519 / .497 |
| curomo-led | .489 / .497 | .514 / .538 |

All 24 entries are inside .40-.60 at both seeds. Kindrel moved more than planned (+10 pp at seed 1 against an estimate of +3 to +5; SE about 2.6 pp), so no further step is planned. Re-record: arcade-2v2-baseline.json and the Arcade/Classic goldens (header only for Classic).

## Arcade stun nerf (SIM_VERSION 117)

Owner intent: stuns are overpowered; make stun a rarer skill and turn other skills into push-backs. Hit stun is now 12/16/20/26 ticks (was 32/38/44/48), JUGGLE_STUN_STEP 4, JUGGLE_LIMIT 3, COMBO_STUN_CAP_TICKS 72, STUN_IMMUNE_TICKS 30. Only Tornado (45), Ice Blast (40) and Wyrm Coil (24) keep a real stun; every other ability is knockback plus a flinch. Supers bypass the juggle and cap recovery (`sup`) and ignore stun immunity. Freeze 45, Snag 12, charge 16, spike 36, guard break 45; daze 50, iced 30, down 30. Cooldowns of Tornado, Ice Blast (350) and Wyrm Coil (175) rose.

Measurements (`tools/sim/stun-lock.ts`, estimate from seeded AI matches):

| | lock share | longest run (world ticks) | run p90 | mean run | hits per combo | supers per match |
|---|---|---|---|---|---|---|
| 1v1 v116 | 0.3045 | 220 | 104 | 65.6 | 2.0 | 7.42 |
| 1v1 v117 | 0.1804 | 175 | 62 | 29.8 | 1.38 | 6.63 (-10.6%) |
| 2v2 v116 | 0.1788 | 248 | 110 | 69.6 | 2.25 | 20.59 |
| 2v2 v117 | 0.1133 | 199 | 79 | 33.0 | 1.5 | 18.88 |

Supers fell under 30%, so the AI super timing is unchanged. Fun gates: multi-hit combo share fell to 0.129 (1v1) and 0.152 (2v2) on purpose; bands moved to [0.08, 0.5] and [0.1, 0.55]. Classic balance drift is 0.0pp; Classic goldens changed only in the simVersion header. Arcade goldens and both Arcade baselines were re-recorded because the stun numbers change every Arcade replay.

## Arcade R8 retune (SIM_VERSION 118)

Cause: v117 let supers skip the juggle cap and the stun cap (`!sup`), so three supers in a row could chain a stun of 135 game ticks, and the v117 stun nerf moved the Arcade win rates outside the bands (1v1 brazgor 16.8%, 2v2 ishimi 21.7%; melee-vs-ranged cross 0.343 against a 0.42 target).

Changes:

- Super hits obey `SUPER_COMBO_STUN_CAP_TICKS` 80 (a combo of supers is capped; supers still skip the juggle limit and ignore stun immunity). Longest stun run 135 -> 79 game ticks (1v1).
- Race numbers retuned in `src/core/sim/arcade-numbers.ts` (`ARCADE_RACE_NUMBERS` life and damage per-mille, `ARCADE_2V2_LIFE_PM`). In 2v2 the team life is life x pm, so a 1v1 life change was compensated in pm. Rounds were judged on 4-seed runs (sigma about 5.2 pp in 1v1 (estimate), 3.7 pp at 8 seeds in 2v2), then the standard seeds with a seed-2 holdout. Biggest moves: brazgor (life 5600, damage 850 per-mille), kindrel, nykra, ouroth and echo up; zephra, hyalia and morblass down.

Measurements (`tools/sim/stun-lock.ts`, game ticks unless marked W = world ticks):

| | lock share | longest run | run p90 | mean run | hits per combo | supers per match |
|---|---|---|---|---|---|---|
| 1v1 v118 | 0.1765 | 79 (W 201) | 51 | 29.23 | 1.36 | 6.839 |
| 2v2 v118 | 0.1059 | 147 (W 247) | 87 | 35.29 | 1.62 | 19.587 |

The game-tick column of this table is not comparable with the world-tick column of the v117 table above (world ticks include hit-stop and the super freeze).

Known exception: `expireStuns` zeroes the combo total at natural expiry, so a super that lands on the exact expiry tick starts a fresh combo and an unbroken run can exceed 81 game ticks (2v2 longest 147). Not closed; options are to treat a stun that ended this tick as the same combo for supers, or to give supers stun immunity.

Standard-seed win rates (1v1 16 seeds, 2v2 8 seeds): 1v1 37.5-63.0%, 2v2 42.4-58.4%, all inside the hard 35-65% band (pinned by `tests/repo/balance-gate.test.ts`). Residual: 1v1 melee-vs-ranged cross is 0.403 (v117 0.343), still under the 0.42 target. Arcade baselines and goldens were re-recorded because Arcade behaviour changed on purpose; Classic hashes are unchanged (Classic goldens changed only in the simVersion header).

## Arcade 1v1 life retune (SIM_VERSION 120)

Cause: after the v117/v118 stun nerf 18 of 24 heroes were outside 45-55 in the 1v1 baseline and the melee-vs-ranged cross was .402 (v119). Supers are about half of the damage and `damagePm` does not scale them, so life `hpPm` is the lever. Plan: `ideas/done/balance-v120-plan.md`. Data only (`src/core/sim/arcade-numbers.ts`), Classic unchanged.

Retune (hpPm old -> new, 2v2 factor old -> new, team life unchanged; `arcade-numbers-team-life.test.ts` pins all 24 team lives):

| hero | hpPm | 2v2 factor | team life |
|---|---|---|---|
| cyclonius | 5264 -> 4896 | 905 -> 973 | 4763 |
| treenoc | 6540 -> 6282 | 733 -> 763 | 4793 |
| hyalia | 7334 -> 6969 | 613 -> 645 | 4495 |
| rokcore | 1881 -> 1787 | 767 -> 807 | 1442 |
| echo | 7800 -> 8269 | 651 -> 614 | 5077 |
| brazgor | 5600 -> 5942 | 400 -> 377 | 2240 |
| ishimi | 5400 -> 5668 | 765 -> 729 | 4131 |
| curomo | 5880 -> 6233 | 777 -> 733 | 4568 |
| vortigal | 6110 -> 6598 | 650 -> 602 | 3971 |
| nykra | 5788 -> 6250 | 595 -> 551 | 3443 |
| quarrak | 3515 -> 3796 | 675 -> 625 | 2372 |
| ouroth | 6650 -> 7312 | 552 -> 502 | 3670 |
| kindrel | 6680 -> 7487 | 770 -> 687 | 5143 |
| durrok | 4892 -> 5532 | 630 -> 557 | 3081 |
| wispera | 7041 -> 8028 | 658 -> 577 | 4632 |
| pax | 4677 -> 5380 | 628 -> 546 | 2937 |

Unchanged: morblass 3600/842 (a -8% life try moved it only -0.8 pp in M1, so it stays at the v119 row; plan value 3313/915 rejected). treenoc is 6282/763 (-3.9%), not the plan's 6083/788, which overshot to .427 in M1.

Measurement (MEASUREMENT, M1 = seed 1, `tools/sim/balance.ts --ruleset arcade` with the plan's what-if hp mods, which include treenoc 6083 and morblass 3313, not the final rows; load1 13.5, exit 1 as expected): stalemates 3 (v119: 4), timeouts 0, melee-vs-ranged cross .473 (v119 .402). Win rate v119 -> M1: abyssor .543 -> .492, brazgor .462 -> .467, curomo .454 -> .454, cyclonius .603 -> .489, durrok .399 -> .500, echo .465 -> .486, fiara .514 -> .462, glimmaw .567 -> .534, hyalia .586 -> .507, ishimi .462 -> .473, kindrel .410 -> .516, lavax .567 -> .527, morblass .614 -> .606, nykra .440 -> .484, ouroth .425 -> .473, pax .372 -> .503, quarrak .440 -> .470, rokcore .582 -> .519, sindarosa .573 -> .516, treenoc .590 -> .427, umbrel .552 -> .538, vortigal .442 -> .526, wispera .386 -> .505, zephra .553 -> .526. The slope is not measurable from one block (field effect confounds); ESTIMATE for treenoc 2.3 pp per 1% life, which is why treenoc was eased to 6282.

Superseded (2026-12-17): the M1b (final rows, seed 1) and M2 (seed-41 hold-out) runs this section once listed as open were never recorded (their output was not kept). Later retunes re-measured these rows, so the sections below carry the current record.

## Arcade Hard AI wall hold (SIM_VERSION 121)

The Hard AI (level 4) melee wall hold adds a per-hero drawn-overhang allowance so a pinned foe's art is not overlapped by a wide melee hero. Arcade only, Hard AI only; Classic bit-identical. Rows are `CHARACTER_DRAWN_EXTRA_PX` (px per side, `src/core/data/size.ts`):

| hero | extra px |
|---|---|
| curomo | 19 |
| pax | 19 |
| treenoc | 18 |
| echo | 20 |
| wispera | 15 |
| kindrel | 19 |
| nykra | 18 |
| brazgor | 22 (refit from 17, x1.3) |
| durrok | 22 |
| ouroth | 35 |
| abyssor | 10 |
| vortigal | 20 |

MEASUREMENT (wall-pin probe, level 4, 16 seeds, idle P1): drawn overlap % main -> branch: curomo 75.5 -> 1.3, wispera 80.5 -> 4.5, brazgor 80.4 -> 12.4 (refit 22), durrok 96.8 -> 35.1, ouroth 84.6 -> 86.1. The median wall gap moves about 1.0x the applied extra for curomo, wispera and brazgor. Durrok is limited by the staleness gate and ouroth is not hold-limited (ideas/done/wall-hold-stale-gate-durrok.md, wall-hold-ouroth-vortigal-pax-echo.md).

MEASUREMENT (Hard tournament, `sim:match --ruleset arcade --ai-level 4 --tournament`): 12-hero roster, 16 seeds: mean |delta winRate| 0.94 pp, max 2.3 pp (treenoc), median pair length 75.9 -> 75.8 s, stalemates 0 -> 0. Full 24-race roster, 4 seeds: mean |delta| 1.64 pp (noise about +/-5 pp).

MEASUREMENT (`balance:compare --ruleset arcade`): every one of the 24 races +0.0 pp (Normal level unaffected); stalemates 3 -> 3.

## Morblass super scale (SIM_VERSION 122)

Lever: `ARCADE_SUPER_PM` morblass 800 (Arcade only; Classic bit-identical). Morblass was .63 in 1v1 after v120; its unscaled Hailstorm wave is about half of its damage, and life and `damagePm` are weak levers (-8% life moved it only -0.8 pp), so the super is scaled directly (wave damage x0.8).

| candidate | seed 1 | seed 41 | two-block mean | 2v2 morblass-led |
|---|---|---|---|---|
| 900 | .592 | .552 | .572 | .429 |
| 800 (final) | .576 | .500 | .538 | .424 |

All cells are MEASUREMENT (measured 2026-11-2x with `tools/sim/balance.ts`, output file not kept). At 800 no other hero is outside .40-.60, cross seed 1 is .480, stalemates 5 (900: 3).

2v2 note: at 800 `balance:compare --team-size 2` flagged durrok 56.5 -> 43.5 (-13 pp; the re-recorded baseline reads durrok .565 -> .435). This is not run-to-run noise: the sim is deterministic (a self-compare against the new baseline is +0.0 pp for every hero). It is a real change in the deterministic outcome of the fixed 2v2 sample (8 seeds per pairing): the morblass change altered RNG consumption and timelines in matches involving morblass, and on a small fixed sample that shifts outcomes chaotically (a butterfly effect), not as a causal durrok nerf. Durrok .435 is inside the 35-65 band; fiara +3.8 pp and hyalia +3.2 pp moved the same way in 2v2. Watch durrok in 2v2; if a durrok change is ever wanted, first take a larger-seed 2v2 measurement (a larger `--seeds` value) before touching it. The baselines were re-recorded after this note.

## Weather side effects (SIM_VERSION 123)

Levers: `SANDSTORM_SHOT_SPEED_PM` 900 (shots spawned under Sandstorm) and `GALE_KNOCKBACK_PM` 1100 (every knockback set under Gale, before the size weight). Arcade only, both teams; Classic bit-identical.

MEASUREMENT (`balance:compare --ruleset arcade`, 1v1): largest deltas ouroth -2.5 pp, pax +1.4, wispera +1.4, cyclonius -1.1, sindarosa +1.1; stalemates 3 -> 3. 2v2 (`--team-size 2`, small fixed sample, chaotic as noted under v122): kindrel +4.4, pax +4.4, echo -4.3, sindarosa -3.9, vortigal +3.3; stalemates 1 -> 1. Baselines re-recorded.

## Arcade 1v1 life retune after the push-apart (SIM_VERSION 127)

Cause: the v126 hero push-apart (fighters no longer stack) took the stacked-hit advantage from melee. Baselines at v126: brazgor 63.3, glimmaw 67.3, pax 61.1, morblass 60.9 (too high); nykra 33.2, durrok 34.2, curomo 37.0, treenoc 37.8 (too low); melee-vs-ranged cross 38.9 % (gate .42).

Change: 12 `hpPm` rows only (nykra 6250 -> 7502, durrok 5532 -> 6528, curomo 6233 -> 7172, treenoc 6282 -> 6789, kindrel 7487 -> 8011, abyssor 5707 -> 6109, wispera 8028 -> 8347, vortigal 6598 -> 6860, ouroth 7312 -> 7600, pax 5380 -> 4953, brazgor 5942 -> 5348, glimmaw 7200 -> 6335), each with an exact `ARCADE_2V2_LIFE_PM` offset so 2v2 and 3v3 team life is bit-identical (`arcade-numbers-team-life.test.ts`). Damage, supers and morblass untouched (life barely moves it; the other changes take about 2 pp off it).

MEASUREMENT (TTE_MODS what-if before the edit, one round, no refit): M1 `balance.ts --ruleset arcade` (8 seeds): every hero 40.2-59.0 % (nykra 52.7, durrok 50.5, curomo 49.2, treenoc 40.2, brazgor 45.4, pax 43.8, glimmaw 55.8, morblass 59.0), cross 38.9 -> 43.8 %, stalemates 4 -> 4, timeouts 0. M2 `run-match --tournament` (16 seeds, seed 41): every hero 42.7-56.3 % (treenoc 42.7, wispera 43.5, glimmaw 56.3), melee-vs-ranged cross .476, 0 timeouts.

The 2v2 outlier (abyssor 65.2 %) is left to ideas/done/arcade-2v2-life-refit-after-stun-v124.md; its `it.fails` stays. The pinned stalemate hyalia vs umbrel seed 3986495513 stays a documented residual (neither hero changed).

## Umbrel trap damage cap (SIM_VERSION 128)

A Fire Bomb or Spike hit takes `min(damagePm, TRAP_PM_CAP 1540)`; only Umbrel (2032) is above it among fire and earth heroes (Kindrel 1537 and Fiara 1470 are untouched). MEASUREMENT (`TRAP_ROSTER=full tools/sim/trap-ablation/trapstats.mts 8 <level>`, 2208 matches per level, before -> after): Umbrel trap damage share 15.1% -> 11.7% at Normal (next owner Ouroth 7.3% -> 7.2%) and 14.4% -> 11.5% at Hard (next Fiara 8.1%, unchanged); Umbrel Spike damage per hit about 39.3 -> 30.1 (-23%). Every other hero's trap damage moved by under 1.5% (seed-order noise only; pax and kindrel shift by a few hits). The 10.5% share target was not met: Umbrel still places the most traps (about 1050 against 700 to 1250) and its Spike stuns; a lower cap would also trim Kindrel, Fiara and Pax.

`balance:compare --ruleset arcade` (1v1, before -> after): umbrel 56.1% -> 55.6% (-0.5pp), kindrel +0.3, wispera +0.3, fiara +0.2, rokcore -0.2, all others +0.0; stalemates 4 -> 4, timeouts 0 -> 0, melee vs ranged 43.8% -> 43.9%. Only the `arcade-roster24-b3` golden (Ouroth + Umbrel) changed content; every other golden changed only its `simVersion` header. The Arcade 1v1, full-roster and 2v2 baselines were re-recorded.

## Arcade 2v2 life re-fit (SIM_VERSION 132)

After the stun retune (v124) and the push-apart (v126) the 2v2 spread was 39.7 % (morblass) to 60.7 % (glimmaw) at 16 seeds, outside the .424-.584 target. 10 `ARCADE_2V2_LIFE_PM` rows were re-fit with the `tools/sim/team-weakness/mods.mts` what-if (TTE_MODS `life:<race>=<pm>`, 16 seeds, released roster, 2208 matches x 2): round 1 gave 42.9-61.7 % (wispera overshot at 590), round 2 (the committed values) 42.4 % (sindarosa) to 57.6 % (wispera). Abyssor 2v2: 59.8 % -> 50.5 %. morblass 842 -> 960, umbrel 660 -> 720, kindrel 642 -> 660, quarrak 625 -> 640, wispera 555 -> 570, durrok 472 -> 490, glimmaw 682 -> 650, abyssor 453 -> 420, lavax 826 -> 780, pax 593 -> 580. 1v1 is untouched; the same table sets 3v3 life, so 3v3 life moves for those heroes (not measured).

## Void boss retune (SIM_VERSION 131)

`ARCADE_RACE_NUMBERS['eternal-void']` hpPm 580 -> 775 (damage 1000 unchanged). Measured with `tools/sim/boss-probe.ts 24 <hpPm>` (lone Void, 96 matches per cell, hero wins Easy/Normal/Hard): 580 46/84/98%; 700 28/71/97%; 775 20/47/94%; 850 13/41/95% (24 seeds, re-measured on main v130; the v128 run gave 580 48/90/100%, 750 20/53/94%, 800 16/40/86%). Void+2 stand-in at 775: 0/2/6%. Target was Normal lone 40-50%; after drift since v86 the Void was too weak (84%), not too strong. Classic and every tournament roster bit-identical (`balance:compare` +0.0 pp); every replay golden changed only its simVersion header.

## Ouroth Wyrm Coil dead zone (SIM_VERSION 152)

Wyrm Coil's box now starts at Ouroth's centre line (`fromCentre`, `centreBox` in `melee.ts`), so a foe overlapping the 200 px body is grabbed instead of whiffing, and the grab throws along the aim. MEASUREMENT (record at v133, before = main v131 baselines): Ouroth 1v1 51.6% -> 53.0% (+1.4pp), full roster 51.6% -> 53.0%, 2v2 before the v132 life refit 51.1% -> 60.3% (+9.2pp, 0.3pp over the band); at v152 (after main v151, element gems on by default) the 2v2 baseline (8 seeds) reads .527 and a 16-seed re-measure reads Ouroth .524, inside the .424-.584 target (spread cyclonius .427 to brazgor .573). 1v1 and full roster Ouroth .543 (inside .40-.60). Classic is bit-identical (golden headers only).

## Treenoc 1v1 life after the stand-still rules (SIM_VERSION 185)

Cause: the computer opponent no longer stands still ([ideas/done/computer-opponent-stands-still-1227.md](../ideas/done/computer-opponent-stands-still-1227.md)), and Treenoc's recorded 1v1 rate fell from 40.1 % to 39.2 %, under the 40 % floor of `tests/repo/balance-gate.test.ts`.

Change: `ARCADE_RACE_NUMBERS.treenoc` `hpPm` 6789 -> 6987 (+2.9 %) with `ARCADE_2V2_LIFE_PM.treenoc` 706 -> 686, so team life stays 4793 and 2v2 and 3v3 are untouched.

MEASUREMENT (the re-recorded 1v1 baseline, 64 seeds, 17664 matches): Treenoc 39.2 -> 42.5 %. No pairing without him changed; the largest move of another hero is pax 44.3 -> 43.5 %, and every hero is inside 40-60 % (42.5 to 58.3 %). The Hard and full-roster baselines were not re-measured.

## Day-phase damage goes live (SIM_VERSION 186)

The hour-of-day rule is on (`LUMINANCE_SIM_ON`): the favoured element does 1100 per mille of damage and the opposed element 950, with the phase taken from the match seed and the game tick. No life or damage row changed.

MEASUREMENT (GO decision, 64 seeds per arm, flag off against on, before the SIM 185 base): largest 2v2 moves quarrak -2.4 and cyclonius +2.3 pp, largest 1v1 move abyssor -1.6 pp, timeouts 0 and stalemates 6 on both sides.

MEASUREMENT (re-recorded baselines against the SIM 185 files): 1v1 (64 seeds, 17664 matches) 42.4 % (vortigal) to 58.8 % (sindarosa), largest move glimmaw +1.9 pp. 2v2 (8 seeds, 2208 matches) 39.1 % (treenoc) to 60.9 % (brazgor), largest moves kindrel +9.8, nykra -6.6 and vortigal -5.5 pp. The 2v2 file is a small regression fixture (184 matches per hero), so its moves are far noisier than the 64-seed measurement above. The Hard and full-roster baselines were not re-measured.

## Super combo life limit goes live in team fights (SIM_VERSION 187)

Supers in one combo stop adding damage once the combo has taken 900 per mille of the victim's max life, when the victim's team
fields 2 or more heroes ([ideas/done/super-chain-damage-cap-1227.md](../ideas/done/super-chain-damage-cap-1227.md)).

- 2v2, 64 seeds, 17,664 matches, rule off against on (Mac, SIM_VERSION 186): largest moves Ishimi 52.9 to 49.5 % and Sindarosa
  49.0 to 52.0 %; every hero 41 to 57 %; no stalemates or timeouts.
- The recorded 2v2 baseline (8 seeds, 2208 matches, PC) was re-recorded: 39.1 to 58.2 %, inside the 35 to 65 % gate. Sindarosa
  moved 43.5 to 51.1 % there; with 184 matches per hero this file is far noisier than the 64-seed figure above.
- 1v1 is unchanged, so its baseline was not re-recorded. The limit was tried there and left out: at 900 per mille Sindarosa went
  from 58.8 to 60.8 %, over the 60 % ceiling.
- 3v3 has the limit and has not been measured with it.

## The computer opponent uses its moves (SIM_VERSION 189)

Five computer-opponent fixes went live together: it strikes instead of stepping in and out, presses its first move, and no longer
attacks where it cannot hit ([ideas/done/computer-uses-every-move-1228.md](../ideas/done/computer-uses-every-move-1228.md)).
Two heroes were adjusted because the new behaviour put them over or close to the 60 % ceiling in 1v1.

- Ouroth: `ARCADE_RACE_NUMBERS.ouroth` `hpPm` 7600 -> 7298 with `ARCADE_2V2_LIFE_PM.ouroth` 483 -> 503, so team life stays 3670 and
  2v2 and 3v3 life is untouched.
- Morblass: `ARCADE_SUPER_PM.morblass` 800 -> 750, in every team size.

MEASUREMENT (64 seeds per arm, 17,664 matches, fixes off against on, before the two adjustments):

- 1v1: Quarrak 44.4 to 40.2, Ouroth 56.5 to 60.6, Morblass 58.3 to 60.3, Rokcore 51.6 to 48.8, Durrok 45.4 to 48.0, Echo 49.7 to
  47.2, Lavax 56.6 to 59.0, Pax 43.6 to 41.3 %; every other hero moved by 2 points or less. Stalemates 4 to 5, timeouts 0.
- 2v2: largest moves Kindrel 53.5 to 51.0, Ishimi 49.5 to 47.1 and Nykra 42.9 to 45.1 %; every hero 42 to 56 %, no stalemates or
  timeouts.

MEASUREMENT (after the adjustments, only that hero's 1v1 fights, 64 seeds, 1472 matches): Ouroth 54.1 %, Morblass 57.9 %.

Recorded baselines: 1v1 (64 seeds) 40.2 % (quarrak) to 59.1 % (lavax), 5 stalemates, no timeouts. 2v2 (8 seeds, 2208 matches, PC) 40.8 % (vortigal) to 63.0 % (ouroth), inside the 35 to
65 % gate; with 184 matches per hero that file is far noisier than the 64-seed figures above. The Hard and full-roster baselines and
3v3 were not re-measured.

## Run boost and stun break go live, 2v2 life first guess (SIM_VERSION 192)

MEASUREMENT (2v2, 64 seeds, Run switches off against on, before the adjustment): Ishimi 47.7 to 55.7, Brazgor 55.6 to 60.5, Vortigal
43.3 to 38.9 and Echo 47.4 to 44.0 %; every other hero moved by less than 3 points. The rule is that no hero moves more than 5 points
and the spread does not widen.

ESTIMATE used to pick the factors: about 1 point per 1 % of team life (the pooled slope of the SIM_VERSION 109 re-fit; single heroes ran from
0.2 to 1.5).

| hero | `ARCADE_2V2_LIFE_PM` | 2v2 life | `ARCADE_3V3_LIFE_ADJ_PM` | 3v3 life | expected 2v2 | measured 2v2 |
|---|---|---|---|---|---|---|
| ishimi | 729 -> 697 | 5370 -> 5135 (-4.4 %) | 960 -> 1004 | 3965, unchanged | about 51 % | 43.8 % |
| brazgor | 419 -> 405 | 2912 -> 2814 (-3.4 %) | 1000 -> 1035 | 2240, unchanged | about 57 % | 53.0 % |
| vortigal | 579 -> 605 | 5162 -> 5395 (+4.5 %) | 1000 -> 957 | 3971, unchanged | about 43 % | 46.2 % |
| echo | 614 -> 637 | 6600 -> 6847 (+3.7 %) | 1000 -> 964 | 5077, unchanged | about 48 % | 44.6 % |

The factors were picked among the near values so that the 3v3 product comes out exactly. These four keep their 1v1 numbers. The
measured column is all of SIM_VERSION 192 at 64 seeds (17,664 matches, seed 1): 43.1 % (cyclonius) to 57.5 % (lavax), no stalemates or
timeouts. The life cut cost Ishimi more than estimated, but every one of the four is within 5 points of its SIM_VERSION 191 rate.

The 1v1 and 2v2 baselines are re-recorded on SIM_VERSION 192: 1v1 41.2 % (quarrak) to 59.2 % (morblass) over 17,664 matches with 8
stalemates; 2v2 40.2 % (curomo) to 58.2 % (brazgor and lavax) over 2,208 matches, only 8 seeds, so noisier than the 64-seed rates
above. No timeouts. The Hard and full-roster baselines were re-recorded later: see
[Hard and full-roster baselines](#hard-and-full-roster-baselines-sim_version-192-2026-12-29).

### Second step: Quarrak (64 seeds, computer against computer)

MEASUREMENT of SIM_VERSION 192 with the four rows above: Quarrak's 2v2 rose from 50.2 % (SIM_VERSION 191) to 55.8 %, past the 5-point
limit, and Quarrak's 1v1 was 39.8 % (39.2 on SIM_VERSION 191), just under the 40 to 60 % band. Both were fixed with Quarrak's own
values. Each rate below is from `tools/sim/balance.ts --ruleset arcade --seeds 64` (`--seeds-2v2 64` for 2v2) with `--seed 1
--heroes quarrak`: 1472 games at 1v1, 2880 at 2v2.

| step | `hpPm` | `ARCADE_2V2_LIFE_PM` | `ARCADE_3V3_LIFE_ADJ_PM` | 2v2 life | 3v3 life | measured |
|---|---|---|---|---|---|---|
| start | 3796 | 640 | 1000 | 3157 | 2429 | 1v1 39.8 %, 2v2 55.8 % |
| 2v2 cut | 3796 | 612 | 1046 | 3019 (-4.4 %) | 2429 | 2v2 50.5 % |
| 1v1 rise (kept) | 3872 (+2.0 %) | 600 | 1046 | 3019 | 2429 | 1v1 41.2 % |

The last row has the same team life as the row above it (life is read once, at spawn, from the roster size), so the 2v2 rate was not
measured again. 3v3 was measured after its own re-fit, below.

Accepted without tuning: Ishimi's 1v1 moved 44.6 to 50.5 % (+5.9) and Brazgor's 46.5 to 51.7 % (+5.2). Both are over the 5-point
limit, but towards 50 %. In the 1v1 measurement before Quarrak's rise no other hero moved more than 4 points, and all the others were
between 42 and 60 %.

### Area damage against a Mote Swarm (`MINION_AREA_HITS_ON`)

A Tidal Wave and the Ember Flutter burst now damage a foe's Mote Swarm. MEASUREMENT (64 seeds, seed 1, against the same code with the
switch off): 1v1 Wispera 42.05 to 41.71 % (her fights only), no other hero moved more than 0.14 points; 2v2 Wispera 52.7 % both ways, no
hero moved more than 0.2 points. No golden changed. The 2v2 and 3v3 rates in these SIM_VERSION 192 sections include it, except the step
measurements.

## 3v3 re-fit (SIM_VERSION 192)

Goal (idea `balance-3v3-spread-1225`): every hero wins 40 to 60 % in 3v3, computer against computer, at 64 seeds. The only lever is `ARCADE_3V3_LIFE_ADJ_PM`, which no side of one or two heroes reads, so 1v1 and 2v2 play as before (their goldens do not move). Any side that fields three heroes reads it, the three-against-two goldens included.

MEASUREMENT before the re-fit (64 seeds, seed 1, released roster, 1472 games per hero, on the same play before the table changed): 29.7 % (lavax) to 71.3 % (sindarosa), nine heroes outside the band.

The eight 3v3 line-ups are fixed trios, so one row also moves its two trio mates, and the three are re-fit together. ESTIMATE, from the step measurements below (other rows moved at the same time): 1 % of life on a whole trio moved its members by about 1 to 2.5 points, more than the 1 point per 1 % first assumed.

Rates below are MEASUREMENT: `tools/sim/balance.ts --ruleset arcade --team-size 3 --roster released --seed 1`, the pairings `--heroes` plays; 16 seeds are 368 games per hero, 32 seeds 736. Factors are per mille; 3v3 life is exact (read from the tables). Step 1 and step 2 are the trial factors. The kept factor is step 2 except for ishimi, whose trio was measured again at 1070.

| trio | hero | factor before | step 1 | step 2 | factor after | 3v3 life before -> after | before, 64 seeds | before, 16 seeds | step 1, 16 seeds | step 2, 32 seeds | after, 16 seeds | after, 32 seeds | after, 64 seeds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | curomo | 940 | 940 | 958 | 958 | 4293 -> 4376 (+1.9 %) | 47.9 | 47.6 | 43.2 | 46.9 | 45.1 | 45.4 | 45.2 |
| 1 | rokcore | 880 | 880 | 898 | 898 | 1268 -> 1294 (+2.1 %) | 45.4 | 46.5 | 41.0 | 44.7 | 44.3 | 44.2 | 45.2 |
| 1 | brazgor | 1035 | 1035 | 1052 | 1052 | 2240 -> 2277 (+1.7 %) | 45.9 | 44.8 | 43.8 | 49.9 | 48.6 | 50.4 | 46.1 |
| 2 | cyclonius | 1000 | 850 | 850 | 850 | 4763 -> 4048 (-15.0 %) | 67.6 | 70.1 | 49.2 | 46.2 | 45.9 | 46.3 | 45.8 |
| 2 | sindarosa | 1040 | 884 | 884 | 884 | 2359 -> 2005 (-15.0 %) | 71.3 | 66.6 | 48.6 | 51.9 | 54.6 | 53.3 | 52.4 |
| 2 | glimmaw | 1000 | 850 | 850 | 850 | 4117 -> 3499 (-15.0 %) | 68.0 | 69.6 | 50.3 | 45.2 | 45.1 | 44.0 | 44.0 |
| 3 | echo | 964 | 1051 | 1012 | 1012 | 5077 -> 5330 (+5.0 %) | 41.0 | 39.1 | 57.6 | 47.7 | 48.4 | 48.5 | 48.9 |
| 3 | treenoc | 1000 | 1090 | 1050 | 1050 | 4793 -> 5032 (+5.0 %) | 39.0 | 38.0 | 59.2 | 46.1 | 46.7 | 45.4 | 46.6 |
| 3 | durrok | 1000 | 1090 | 1050 | 1050 | 3198 -> 3357 (+5.0 %) | 38.2 | 40.8 | 61.4 | 48.0 | 51.6 | 47.8 | 46.8 |
| 4 | fiara | 1120 | 1120 | 1120 | 1120 | 3030 -> 3030 (0 %) | 53.2 | 53.0 | 53.5 | 54.5 | 53.5 | 55.2 | 55.8 |
| 4 | wispera | 1050 | 1050 | 1035 | 1035 | 4994 -> 4923 (-1.4 %) | 56.0 | 56.5 | 57.6 | 54.5 | 55.7 | 53.3 | 53.6 |
| 4 | zephra | 1000 | 1000 | 1000 | 1000 | 5599 -> 5599 (0 %) | 47.6 | 49.5 | 47.6 | 47.8 | 49.0 | 48.0 | 47.7 |
| 5 | ishimi | 1004 | 1034 | 1055 | 1070 | 3965 -> 4226 (+6.6 %) | 42.8 | 39.4 | 40.5 | 42.7 | 46.2 | 46.6 | 45.9 |
| 5 | kindrel | 1000 | 1000 | 1000 | 1000 | 5287 -> 5287 (0 %) | 53.5 | 53.0 | 50.0 | 48.9 | 48.9 | 51.4 | 53.6 |
| 5 | ouroth | 1000 | 1000 | 1000 | 1000 | 3670 -> 3670 (0 %) | 51.4 | 53.3 | 51.3 | 52.4 | 47.3 | 51.4 | 52.5 |
| 6 | lavax | 1050 | 1218 | 1218 | 1218 | 3013 -> 3495 (+16.0 %) | 29.7 | 28.8 | 48.6 | 48.6 | 48.6 | 48.8 | 46.7 |
| 6 | nykra | 1000 | 1160 | 1150 | 1150 | 3443 -> 3959 (+15.0 %) | 36.3 | 38.3 | 53.0 | 55.0 | 55.2 | 54.5 | 53.8 |
| 6 | abyssor | 1000 | 1160 | 1150 | 1150 | 2565 -> 2949 (+15.0 %) | 30.2 | 31.3 | 52.5 | 50.4 | 51.4 | 50.8 | 50.5 |
| 7 | morblass | 1000 | 1000 | 1015 | 1015 | 3456 -> 3507 (+1.5 %) | 49.5 | 48.6 | 48.4 | 48.0 | 48.6 | 48.6 | 48.6 |
| 7 | quarrak | 1046 | 1046 | 1010 | 1010 | 2429 -> 2346 (-3.4 %) | 55.7 | 54.9 | 60.1 | 56.0 | 56.0 | 54.6 | 54.8 |
| 7 | vortigal | 957 | 957 | 957 | 957 | 3971 -> 3971 (0 %) | 53.4 | 53.5 | 48.4 | 54.3 | 53.3 | 54.1 | 52.9 |
| 8 | pax | 1060 | 1018 | 1048 | 1048 | 3044 -> 3009 (-1.1 %) | 59.5 | 58.7 | 47.0 | 53.7 | 53.5 | 52.2 | 54.7 |
| 8 | hyalia | 1000 | 960 | 988 | 988 | 4495 -> 4441 (-1.2 %) | 58.4 | 59.2 | 41.3 | 50.7 | 48.0 | 49.9 | 50.6 |
| 8 | umbrel | 1000 | 960 | 988 | 988 | 5973 -> 5901 (-1.2 %) | 58.5 | 59.0 | 45.6 | 56.0 | 54.3 | 55.4 | 57.1 |

MEASUREMENT after the re-fit: 44.0 to 55.4 % at 32 seeds and 44.3 to 56.0 % at 16 seeds. At 64 seeds (17,664 matches), which decides the idea: 44.0 % (glimmaw) to 57.1 % (umbrel), every hero inside the band, one stalemate, no timeouts. Match length on SIM_VERSION 192 (`fun:report --ruleset arcade --team-size 3 --seeds 8 --all --roster released`, 2208 matches, 5470 rounds, MEASUREMENT): median round 68.0 s (p10 47.4, p90 99.5), median match 174 s, 3.1 % of rounds end on time, no stalemates.

The recorded 3v3 baseline is `tests/fixtures/balance/arcade-3v3-baseline.json` (`pnpm balance:record --ruleset arcade --team-size 3`: released roster, 16 seeds, seed 1, 4416 matches, 368 games per hero; `pnpm balance:compare --ruleset arcade --team-size 3` reads it). MEASUREMENT: 44.6 % (rokcore) to 56.0 % (quarrak), one stalemate, no timeouts, every hero inside 40 to 60. `tests/repo/balance-gate.test.ts` holds the file to that band. The compare replays the same matches, so unchanged play moves nothing. ESTIMATE of the noise once play changes: a rate has a standard error of about 2.6 points, so two unrelated samples differ by about 3.7 points (one standard deviation) and a hero can pass the 5 point tolerance, or leave the band, by chance (ouroth reads 47.3 here and 52.5 at 64 seeds). Before tuning on such a move, measure again at 64 seeds.

## Hard and full-roster baselines (SIM_VERSION 192, 2026-12-29)

MEASUREMENT (computer against computer, 1v1, 24 heroes, 64 seeds, seed 1, 17,664 matches per file, 1,472 games per hero).
`arcade-hard-baseline.json` (AI level 5) and `arcade-full-baseline.json` (AI level 3) are re-recorded with their own parameters.
The old files are from SIM_VERSION 181, so each move below is the sum of every change since, not of one change. No balance number
changed with this measurement.

| | Hard, SIM 181 | Hard, SIM 192 | Full roster, SIM 181 | Full roster, SIM 192 |
|---|---|---|---|---|
| range | 27.9 to 76.4 % | 19.5 % (quarrak) to 73.8 % (curomo) | 40.2 to 59.5 % | 41.2 % (quarrak) to 59.2 % (morblass) |
| standard deviation over heroes | 10.4 points | 16.6 points | 5.3 points | 5.5 points |
| heroes outside 40 to 60 % | 8 | 17 | 0 | 0 |
| melee against ranged | 51.5 % | 75.1 % | 44.3 % | 43.5 % |
| stalemates, timeouts | 0, 0 | 0, 0 | 8, 0 | 8, 0 |

- Hard, below 40 %: quarrak 19.5, umbrel 26.5, glimmaw 31.7, hyalia 31.9, ishimi 33.5, cyclonius 34.3, rokcore 34.9, zephra 35.1,
  pax 39.5 %.
- Hard, above 60 %: ouroth 65.2, wispera 67.2, nykra 68.5, treenoc 68.8, vortigal 69.7, durrok 71.7, abyssor 73.7, curomo 73.8 %.
- Hard, largest moves in points: nykra +40.6, durrok +40.1, vortigal +32.0, umbrel -27.8, pax -22.8, echo -21.6, treenoc +20.9,
  abyssor +19.5.
- Full roster, largest moves in points: ouroth -5.5, treenoc +5.2, brazgor +3.8, quarrak -3.4, morblass +3.3.

The cause of the Hard spread was not measured. The per-hero table is in
[ideas/done/hard-and-full-baselines-sim192-1229.md](../ideas/done/hard-and-full-baselines-sim192-1229.md).
