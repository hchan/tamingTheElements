---
status: done
added: 2026-12-27
priority: high
class: bug
---
# In team fights, several Supers in one combo no longer take a whole life

## Problem

The next Super starts while the victim is still stunned by the last one, and nothing limits the damage. Measured in
[new-moves-endless-lock-check-1227](../done/new-moves-endless-lock-check-1227.md): three Supers take 88 % of a life in
1v1 (Fiara against Pax), 100 % with an Orbs Ember between them, and 100 % within 24 game ticks for a team chain
(Brazgor and Echo). Once the first hit lands no single escape changes the result.

## First decision (coordinator, 2026-12-27; replaced by the result of 2026-12-28)

Super hits stop adding damage once one combo has taken 650 per mille of the victim's max life, or 900 per mille when the
victim's team fields 2 or more heroes (retuned 2026-12-27, below). One 1-bar Super keeps its full damage against one
hero; extra Supers still hit and stun, but no longer finish a healthy hero. Plain hits are not limited.

## Plan

1. Build the rule switched off (`SUPER_COMBO_LIFE_CAP_ON`), next to the combo damage in `sim/systems/arcade/hit.ts`, using
   the tracked combo damage (no new state).
2. Measure 1v1 and 2v2 win rates and fight length, off against on.
3. Switch on: SIM_VERSION, goldens, baselines, docs, and `tests/repo/super-chain-one-lock.test.ts` from `it.fails` to `it`.

## Built, switched off (2026-12-27)

- `capSuperDamage` in `sim/systems/arcade/combo.ts`, called once from `applyArcadeHit`, so it covers every Super shape,
  Super icicles, the delayed hyper and an Orbs Ember bonus on a Super. The hit that crosses the limit deals the rest;
  later Super hits deal 0 but still stun, count and emit their events (no damage number, and no meter for either team).
- A combo made only of one Super's own hits is exempt. If one of its icicles is mixed in, the limit applies.
- Not covered: Apocalypse (not a combo hit) and damage over time (not in the combo total).
- One lock, off and on, with full meter: 85 to 65 % (Fiara), 95 to 65 % (with Ember), 96 to 90 % (team chain, a 2v2 bar;
  pax's 2v2 bar is 754 per mille of his 1v1 life, so about 68 % of a 1v1 life). One bar: no change (43, 43, 60 %).

Measure, on a tree from before the switch-on (it has the sim flag; the control is the same command without the variable, and
`--record` refuses it):

```sh
TTE_SIM_FLAGS=zSuperComboCap corepack pnpm balance:pc -- --ruleset arcade --seeds 64 --chunk-seeds auto
TTE_SIM_FLAGS=zSuperComboCap corepack pnpm balance:pc -- --ruleset arcade --team-size 2 --seeds-2v2 64 --chunk-seeds auto
```

The switch-on branch removes the sim flag `zSuperComboCap`, see below.

## 2v2 result at 650 pm, and the retune (2026-12-27)

Measured, 64 seeds, 17,664 2v2 matches, no timeouts, rule off against on with 650 pm everywhere: FAILED the 5 pp limit.
Ishimi 56.0 to 45.5, Brazgor 58.2 to 51.6, Kindrel 52.9 to 47.0, Sindarosa 46.6 to 52.2.

Cause (offline replay of the rule on the hits of rule-off matches, full roster, scripted AI, 1 to 2 seeds per pairing):

- The rule bit on real chains, as built, but chains are common and end fights: 1550 of 9625 2v2 combos with a Super had
  2 or more Supers (1v1: 252 of 1747). Of 409 combos it cut in 552 2v2 matches, 370 had 2 or more Supers, and it
  prevented 167 KOs, unevenly by lead hero (that net count per hero correlates r = 0.71 with the 64-seed win-rate moves).
- Not the cause: single-Super combos were 39 of the 409 cuts; the one-Super exemption works (Ishimi's Super is one hit;
  only Hailstorm icicles are not exempt, on purpose). A 2v2 bar is 0.54 to 1.25 of the 1v1 one, by hero.
- Counting only from the second Super (155 KOs, and it needs state) or taking the 1v1 life as the basis (152 KOs) at
  650 pm barely changes the effect. A higher limit does: 700 pm 137, 800 pm 95, 850 pm 75, 900 pm 53 KOs.

New rule: 900 pm when the victim's team fields 2 or more heroes (`SUPER_COMBO_LIFE_CAP_TEAM_PM`), 650 pm otherwise, so
1v1 is unchanged. No new state or flag. Estimate from the offline replay, not a measurement: about a third of the 650 pm
effect on each hero's win rate, so a largest move of about 3.5 pp. 3v3 takes the 900 pm limit and is not measured.

The offline replay needed a temporary hook in `arcade/hit.ts`, so it is not kept. Re-measure with the two commands above
(run each also without the variable for the control, then compare `current.winRates` in the two reports).

## 1v1 result at 650 pm: failed (2026-12-28)

Corrected count, PC, 64 seeds, 17,664 matches, SIM 186, against the recorded 1v1 baseline. Two heroes break the 5 pp limit:
Sindarosa 58.8 to 65.8 and Zephra 52.3 to 57.5. Next largest: Abyssor 42.5 to 38.0, Morblass 58.3 to 62.0, Glimmaw -3.6,
Ishimi -3.3, Rokcore +3.2. Sindarosa, Morblass and Abyssor would also leave the 40 to 60 % baseline gate.

Decision (coordinator): try 900 pm in 1v1 as well, one rule for every fight. It still prevents a whole life in one combo (the
Ember chain), but the 88 % chain without an Ember stays, so the 65 % acceptance line for 1v1 is dropped. If 900 pm also moves a
hero by more than 5 pp, or out of 40 to 60 %, the limit applies to team fights only.

## 1v1 result at 900 pm: out of the band (2026-12-28)

PC, 64 seeds, 17,664 matches, SIM 186, against the recorded 1v1 baseline. No hero moved more than 2.0 points, but Sindarosa
went from 58.8 to 60.8 %, above the 60 % ceiling that `tests/repo/balance-gate.test.ts` also holds.

Decision (coordinator): the limit applies to team fights only. In 1v1 three Supers in one combo can still take 85 to 88 % of a
life (95 % with an Ember between them). That is accepted: it needs a full meter, and a limit there would need Sindarosa retuned.

## 2v2 result at 900 pm: passed (2026-12-28)

Mac, 64 seeds, 17,664 matches, SIM 186, rule off against on: largest moves Ishimi 52.9 to 49.5 and Sindarosa 49.0 to 52.0, every
hero from 41 to 57 %, no timeouts. 3v3 takes the same limit and is not measured (balance-3v3-spread-1225 measures 3v3 next).

## Acceptance

- One lock of the team Super chain takes no more than 90 % of a 2v2 bar (70 % of a 1v1 life).
- 1v1 is unchanged. No hero moves more than 5 points in the 64-seed 2v2 run, and timeouts do not rise.

## Switch-on (2026-12-28)

- The limit is live in `capSuperDamage` whenever the victim's team fields 2 or more heroes; `SUPER_COMBO_LIFE_CAP_ON`
  and the sim flag `zSuperComboCap` are gone (it was the last flag bit, so no other bit moves). It is 900 pm of
  max life; `SUPER_COMBO_LIFE_CAP_PM` (650) is gone.
- `SIM_VERSION` 187. All 17 goldens re-recorded: each changes only in the `simVersion` header (inputs, hashes and final
  hash are identical), so no golden exercises the limit.
- The `it.fails` lock case is now an `it` for the team chain, and a second one records the 1v1 values.
- One seeded pin moved: the 2v2 AI tag count in `arcade-tags.test.ts` (7 to 10). The 1v1 fun-report sample is unchanged.
- Review fault, fixed: free entity slots are all zeros and read as team 0 heroes, so player 1 was treated as a team in 1v1.
  Only slots with `alive` count now; `super-combo-cap.test.ts` tests it from both sides.
- Left as is: when a combo restarts in the middle of one Super, a plain hit mixed in can still count as that Super's own.

- Only the 2v2 baseline is recorded again: 1v1 fights do not change. Recorded on the PC (8 seeds, 2208 matches): every hero 39 to 58 %.

## Outcome

- Live in 2v2 and 3v3 (SIM_VERSION 187), left out of 1v1 on purpose. Tests: `src/core/sim/systems/arcade/super-combo-cap.test.ts` and
  `tests/repo/super-chain-one-lock.test.ts` (its team case failed before the limit: 96 %).
- Unproven: 3v3 balance with the limit. No picture was needed: a limited hit only shows no damage number.

## Files

- `docs/BALANCE.md`
- `docs/DETERMINISM.md`
- `docs/FUN-DESIGN.md`
- `docs/design/archon-magic.md`
- `docs/design/dark-flags.md`
- `ideas/done/new-moves-endless-lock-check-1227.md`
- `ideas/done/super-chain-damage-cap-1227.md`
- `src/core/agents/scripted-ai/arcade-tags.test.ts`
- `src/core/data/arcade.ts`
- `src/core/flags.test.ts`
- `src/core/flags.ts`
- `src/core/sim/sim-property-kit.ts`
- `src/core/sim/systems/arcade/combo.ts`
- `src/core/sim/systems/arcade/super-combo-cap.test.ts`
- `src/core/version.ts`
- `tests/fixtures/balance/arcade-2v2-baseline.json`
- `tests/fixtures/replays/arcade-1v1.replay.json`
- `tests/fixtures/replays/arcade-assist.replay.json`
- `tests/fixtures/replays/arcade-cc.replay.json`
- `tests/fixtures/replays/arcade-elemental.replay.json`
- `tests/fixtures/replays/arcade-magic.replay.json`
- `tests/fixtures/replays/arcade-moves.replay.json`
- `tests/fixtures/replays/arcade-ot.replay.json`
- `tests/fixtures/replays/arcade-roster24-b1.replay.json`
- `tests/fixtures/replays/arcade-roster24-b2.replay.json`
- `tests/fixtures/replays/arcade-roster24-b3.replay.json`
- `tests/fixtures/replays/arcade-run.replay.json`
- `tests/fixtures/replays/arcade-tag.replay.json`
- `tests/fixtures/replays/arcade-tag3.replay.json`
- `tests/fixtures/replays/arcade-traps.replay.json`
- `tests/fixtures/replays/arcade-weather.replay.json`
- `tests/fixtures/replays/random-2v2-ch3.replay.json`
- `tests/fixtures/replays/random-vs-random.replay.json`
- `tests/repo/balance-pc.test.ts`
- `tests/repo/super-chain-one-lock.test.ts`
