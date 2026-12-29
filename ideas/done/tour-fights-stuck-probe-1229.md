---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Probe World Tour fights for stuck heroes, endless or unwinnable fights and crashes

## Goal

An idle probe of plain 1v1 has been done. World Tour (3v3 tag teams, eased retries, the lone Void boss, the Challenges fights) had not
been checked for a hero that wants to move and cannot. Play each tour fight headlessly, built as the game builds it, with the computer
on both sides, over several seeds. Run stopping at earth-stage rocks is being fixed elsewhere and is left out.

## Outcome

Measured 2026-12-29 at SIM_VERSION 192. Nothing to fix outside `src/core`; no code changed.

2664 fights, built by the game's own `tourFight`, `ladderFight`, `dailyFight`, `survivalPick` and `launchArena`:

- Tour, 1728: 24 lead teams, stages 1-9. Seed 2 first try (Easy, Normal and Hard stand-ins), seed 3 retries 1-3 (Easy stand-in), seeds 4-6 stages 4-9 (Hard stand-in).
- Challenges, 936: Ladder rungs 1-20 of season 2027-S1 (480), Daily 2026-12-29 to 2027-01-04 (168), Survival rounds 1-12 at run seed 77 (288).

0 crashes, 0 non-finite values, 0 fights without an end, 0 draws, longest 17163 ticks. In Tour every lead team won every stage at least once.
Rounds run to time often only when the stand-in is Easy (the Easy computer seldom attacks); with a Hard stand-in on stages 4-9, 58 of 1029 rounds.

Computer side, living and free to act, holding a direction: 24 stretches of over 100 ticks without moving (in 18 fights, 22 on earth stages,
longest 345) and 51 of over 250 ticks within 24 px (in 34 fights, longest 943; 32 of the 43 that record the surroundings are against the
foe's body).

Causes traced, all in `src/core` and so left alone:

1. Rock pinch. `slide` (`arcade-movement.ts`) returns the blocked command when the only side the hero fits past is not free for its 8 px
   look-ahead, and `rockStop` then undoes every whole step. Tour seed 3, retry 2, stage 4, team 19 (match seed 3911116134), Hyalia from tick 6185
   at (914,421) holding left, 162 ticks: 1 px from one rock, 7 px under another. Confirmed by calling `slide` on those positions.
2. Wall by one pixel. A whole step past a wall is undone, so a hero 1 px off the floor holding down stays there. Tour seed 3, retry 2, stage 4,
   team 1 (match seed 3911116109), Hyalia from tick 7867 at (1043,479) holding down, 138 ticks.
3. Hyalia at rocks on Ladder rung 16 (match seed 717923383, lead Ishimi): 943 ticks within 24 px from tick 235, 26 hits landed. Likely the known
   rock gap of [computer-opponent-stands-still-1227](computer-opponent-stands-still-1227.md); not traced.
4. Bobbing in place. Tour seed 5, first try, stage 4, team 7 (match seed 4248221217, Hard stand-in), Umbrel from tick 4964: up and down by 6 px
   at the top right for 351 ticks while the foe crosses the arena. Its command alternates up and down; the rule that chooses it was not traced.
