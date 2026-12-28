---
status: done
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---
# The assist chip no longer says ASSIST IN or ON about a partner who has just taken over after a knockout

## Goal

In 2v2 and 3v3 Versus fights, tagging a partner in or out, or calling an assist, at an awkward moment (knockout tick,
stun, Snag, charge, Super, round end, pause, time over) must leave the fight and its HUD describing the hero really in
play. Fix what is wrong outside `src/core`; report what is wrong inside it.

## Outcome

One bug fixed outside the sim, one found inside it and left for a sim change.

Fixed: when a knockout brought the called partner in, the sim ended the call only on the next unfrozen tick, so for the
whole knockout hit-stop (measured: up to 31 ticks) the team chip read ASSIST IN or ASSIST ON about the hero now fighting.
The Arena now passes the chips through `assistsStillOut`. Test: `src/game/views/assist-stage.test.ts`. Not checked: no
real-game screenshot (no browser runs in this task).

Driven with temporary scripts (not kept):

- 150 bot fights (2v2 and 3v3) with mashed tag, assist, Super and trap: 580,992 ticks, 683 knockouts, 2164 tags, 504
  knockout swaps, 462 Super chains, 944 assists, 71 ticks with both teams tagging, 188 forced time-overs. No break of:
  one hero in play per living team, no knocked-out hero back, controlled hero and life bar are the hero in play, action
  bar partner count.
- Player 2's tag key in 2v2 and 3v3: held over a round end, pressed at the knockout, tapped then paused, pressed during
  the hero's own knockout hit-stop. No stray tag.

Spoken tag lines were not driven.

By design, not changed: damage over time ticks on benched heroes; a Super chain fires even while the outgoing hero is
stunned.

## Sim bug left to fix: a knocked-out Echo's Hurricane keeps hitting

Cause: `isDead` in `src/core/sim/systems/melee.ts` (line 101) tests only `EntityFlag.alive`, which an Arcade knockout
keeps, so the Hurricane branch of `updateMelee` (line 225) never releases it.

Reproduction: seed 9, flags `DEFAULT_SIM_FLAGS` plus `rulesetArcade`, chapter 1, difficulty 1, xp 0, p1 echo and fiara,
p2 fiara and pax. Step with no commands until the fight phase; P2 holds `Cmd.left` until within 90 px of P1; P1 presses
`Cmd.secondary` on one tick, two idle ticks, then set P1's active `state.hp` to 0. The foe takes 9.555 damage from the
knocked-out hero's Hurricane 29 steps later.

Fix (line 226, needs a SIM_VERSION bump):
`if (casterDead || ((s.flags[caster] ?? 0) & EntityFlag.dead) !== 0) {`
Tried locally and reverted: the same run then does 0 hits. Do not change `isDead` itself, or a knocked-out hero's other
swings would linger (KNOWN-BUG melee-dead-caster-lingers).

Design question, same run but with `Cmd.swap1` 31 steps after the two idle ticks instead of the knockout: a tagged-out
Echo's Hurricane keeps spinning where Echo stood and keeps hitting.

## Files

- `src/game/views/assist-stage.ts`
- `src/game/views/assist-stage.test.ts`
- `src/game/scenes/Arena.ts`
- `ideas/done/tags-and-assists-any-moment-1228.md`
