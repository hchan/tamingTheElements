---
status: idea
added: 2026-12-27
priority: high
class: bug
---
# Several Supers in one combo can take a whole life

## Problem

The next Super starts while the victim is still stunned by the last one, and nothing limits the damage. Measured in
[new-moves-endless-lock-check-1227](../done/new-moves-endless-lock-check-1227.md): three Supers take 88 % of a life in
1v1 (Fiara against Pax), 100 % with an Orbs Ember between them, and 100 % within 24 game ticks for a team chain
(Brazgor and Echo). Once the first hit lands no single escape changes the result.

## Decision (coordinator, 2026-12-27)

Super hits stop adding damage once one combo has taken 650 per mille of the victim's max life. One 1-bar Super keeps
its full damage; extra Supers still hit and stun, but no longer finish a healthy hero. Plain hits are not limited.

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
- One lock, off and on, with full meter: 85 to 65 % (Fiara), 95 to 65 % (with Ember), 96 to 65 % (team chain). One bar: no change.

Measure (the control is the same command without the variable; `--record` refuses it):

```sh
TTE_SIM_FLAGS=zSuperComboCap corepack pnpm balance:pc -- --ruleset arcade --seeds 64 --chunk-seeds auto
TTE_SIM_FLAGS=zSuperComboCap corepack pnpm balance:pc -- --ruleset arcade --team-size 2 --seeds-2v2 64 --chunk-seeds auto
```

At go-live also remove the sim flag `zSuperComboCap` (it takes the 15th of 16 flag bits).

## Acceptance

- One lock of repeated Supers takes no more than 65 % of a life in the three recorded setups.
- No hero moves more than 5 pp in the 64-seed runs, and timeouts do not rise; otherwise retune first.
