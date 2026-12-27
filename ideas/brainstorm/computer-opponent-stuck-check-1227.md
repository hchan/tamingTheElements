---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# Measured where the computer opponent gets stuck or stands still

Nobody has measured whether the computer opponent walks into rocks, walls or corners without getting anywhere, or stands doing nothing while it could act.

- Goal: simulated fights with every released hero on all four element stages, in 1v1 and 2v2, at the easiest, normal and hardest levels; count long stretches
  (3 seconds or more) of trying to move without moving, and of doing nothing while free to act and with a reachable opponent.
- Tell real faults apart from intended waiting (stuns, holds, guard, round intro, easy level pausing on purpose).
- Outcome: a table by hero, stage and level, the worst cases with seed and tick, and the cause in the code. This idea measures and adds a test; a rule change to
  the computer opponent needs its own step, because it moves balance and recorded replays.

## Findings (measured 2026-12-27): real faults, no rule changed

Method: 2880 matches of up to 4000 ticks (9.66 M eligible hero ticks): 24 heroes, stages 1-4 (match seeds 2, 6, 1, 4), Easy/Normal/Hard, 1v1 and
2v2 (team wrapper as in `src/game/app/arcade-setup.ts`), Versus flags. Opponent: computer, or a passive side placed at the start, behind rock patch 0 or 1,
or in the top-left corner (placement only blocks on the earth stage). One seed and one opponent per hero, stage, level and size.

- **stuck**: movement bits held for 150+ eligible ticks within 24 px. **idle**: no command and no movement for 150+. **no progress**: no hit
  landed and within 48 px for 400+.
- Eligible: `roundPhase` is fight, not `isFrozen`, not `isSlowMoHold`, `canAct` (stun, `ccHeld`, `inSuper`, dash recovery, `chargeUntil`,
  `blockUntil`, `supportCastUntil`, weather recovery, frozen flag), not `isRooted` (`rootUntil`), not `inTrapRecovery` (`trapReadyAt`), foe without
  `EntityFlag.dead`, `Cmd.guard` not held. Easy press delay only removes attack bits; its 175-tick opening grace is not excluded.

Stretch counts, as stuck/idle/no progress:

| level | fire | water | earth | air |
|---|---|---|---|---|
| Easy | 180/183/68 | 185/198/61 | 153/218/96 | 200/197/129 |
| Normal | 105/160/66 | 75/142/50 | 63/230/49 | 59/176/83 |
| Hard | 212/244/102 | 254/227/139 | 226/232/120 | 141/271/124 |

Per hero, as count/longest ticks:

| hero | stuck Easy | stuck Normal | stuck Hard | idle | no progress |
|---|---|---|---|---|---|
| abyssor | 196/3278 | 113/3313 | 127/1248 | 57/270 | 21/3490 |
| brazgor | 124/1358 | 73/928 | 134/3653 | 48/250 | 128/3654 |
| curomo | 26/1828 | 1/163 | 50/362 | 105/250 | 9/1823 |
| cyclonius | 4/228 | 0/0 | 0/0 | 7/161 | 0/0 |
| durrok | 5/720 | 0/0 | 95/3457 | 41/240 | 38/3690 |
| echo | 13/3416 | 0/0 | 5/400 | 651/1235 | 35/3894 |
| fiara | 2/266 | 9/583 | 7/583 | 50/229 | 44/900 |
| glimmaw | 5/197 | 3/610 | 1/219 | 2/246 | 1/601 |
| hyalia | 16/538 | 18/814 | 6/1149 | 101/939 | 61/822 |
| ishimi | 3/998 | 1/159 | 8/351 | 46/238 | 59/1081 |
| kindrel | 85/691 | 6/301 | 23/1342 | 61/334 | 5/466 |
| lavax | 18/495 | 7/600 | 7/600 | 0/0 | 6/489 |
| morblass | 3/3510 | 2/257 | 2/194 | 43/229 | 34/3561 |
| nykra | 5/450 | 0/0 | 103/1294 | 91/326 | 72/3723 |
| ouroth | 27/643 | 21/587 | 98/3546 | 63/250 | 66/3547 |
| pax | 0/0 | 0/0 | 0/0 | 643/3750 | 245/3742 |
| quarrak | 33/841 | 4/198 | 1/218 | 1/204 | 1/468 |
| rokcore | 0/0 | 1/350 | 2/374 | 46/229 | 90/2960 |
| sindarosa | 0/0 | 6/600 | 10/600 | 1/151 | 4/493 |
| treenoc | 95/832 | 21/301 | 69/1471 | 66/238 | 42/814 |
| umbrel | 18/478 | 1/2116 | 0/0 | 17/1188 | 7/801 |
| vortigal | 23/714 | 10/693 | 79/1153 | 69/250 | 77/3420 |
| wispera | 10/1772 | 2/299 | 1/338 | 160/456 | 5/2147 |
| zephra | 7/200 | 3/457 | 5/810 | 109/1005 | 37/1233 |

### Worst cases

Probe hero is named first (side 1). Seed 1 is the earth stage, seed 4 air.

1. **2v2 row nudge presses into a rock** (`src/game/app/arcade-setup.ts:129-132`). Morblass (with Curomo) vs passive Sindarosa and Cyclonius, Easy,
   seed 1, tick 439, position (873,269), rock at (890,350,140,140): down held for 3510 movement ticks, no damage. Traced. The nudge is added outside
   the AI, so the rock slide never sees it. Echo (with Curomo) vs Ishimi and Cyclonius, rock placement, tick 573, is the same signature (not traced). Players would notice.
2. **Echo and Pax stand still** (`src/core/agents/scripted-ai/movement.ts` `chooseMovement`: a primary that is neither `range` nor `melee` never walks).
   Pax vs passive Echo, 1v1 Hard, seed 4, tick 438, position (690,380), foe (516,380): command 0 for 1920 ticks. Echo vs Sindarosa 1v1 Hard behind a
   rock, seed 1: command 0 on 3688 of 3700 ticks. Ishimi and Morblass vs passive Fiara, 1v1 Easy, seed 4: no hit in 2000 ticks, no push.
   This contradicts "only the old rules leave Pax standing" in the `ai-buff-primary-immobile` row of docs/legacy/KNOWN-BUGS.md. Players would notice.
3. **Hard melee wall hold never expires** (`arcade-movement.ts` `wallHoldStep`, `arcade-ai-wall.ts` `wallHold`). Ouroth vs passive Zephra, 1v1 Hard,
   corner placement, seed 1, tick 454, position (125,200), foe (0,200): up pressed into the top wall for 3546 ticks, no attack. Ouroth is 200 wide, so
   at the held gap (65 px) the left edges are 113 px apart, outside the press range (80, `attack.ts` `isInMeleeRange`). The hold strips `left` and
   leaves `up`. The 1200-tick stale limit restarts on any HP change, and the foe loses 18 HP about every 780 ticks with no hit from Ouroth
   (source not traced). Brazgor vs Quarrak, seed 1, tick 539, has the same signature. Noticeable, but needs a foe in a top corner.
4. **Snag step-away walks into the side wall** (`arcade.ts:386-388`, no wall check, attack bits removed). Treenoc vs Nykra, 1v1 Easy, computer vs
   computer, seed 1, ticks 2474-2674, left held at x=0. Traced. Lasts seconds; a player might notice.
5. **Hyalia paces behind a rock** (cause not traced). Hyalia vs passive Fiara, 1v1, seed 1: no hit in 2000 ticks at any level; at Normal (traced, 4000 ticks,
   no hit) walks up and down at x about 1033 past rock (890,350,140,140). The detectors above do not count this because she keeps moving.

Also counted, not judged: leaning on the foe's body (771 stuck stretches, 536 of them Easy) and other jitter with no contact (568, 466 Hard, partly
the wall hold, whose 24 s parking is already accepted in ideas/done/wall-hold-stale-gate-durrok-slice.md).

### Smallest fixes (not made)

1. Skip the row nudge when the step would enter a rock. Game layer only; check the team agent in tools/sim too, and whether baselines use it.
2. Give a buff primary a walk toward the foe under the Arcade ruleset. SIM_VERSION bump, pinned agent digests and baselines.
3. Apply the melee hold only when the hero can reach the foe from the held gap, or drop it when it would leave only a press into a wall. SIM_VERSION bump.
4. Pick the Snag step-away direction with room to the wall (`stepApart`). SIM_VERSION bump, goldens and baselines.
5. Trace first.

Test (holds today): `src/core/agents/scripted-ai/computer-stuck.test.ts`: Cyclonius, Rokcore and Umbrel vs a passive Fiara, 1v1, all stages and
levels, land a hit and never press one way in place for 8 s. It does not cover 2v2, rock placement, corners or other heroes.

## Outcome

Measured, with the test `src/core/agents/scripted-ai/computer-stuck.test.ts`. The faults found are fixed separately in
`team-ai-walks-into-rock-1227` (case 1) and `computer-opponent-stands-still-1227` (cases 2 to 5).
