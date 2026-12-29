---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---

# Three fight moments nobody has seen in the real game on SIM 192

## Goal

Check in the real game, and fix only proven drawing or wording faults (no sim change):

1. Fiara's Run: no run trail seen, and she seemed to stop at the rocks.
2. The time-over card after sudden death, decided and drawn: words against the share-of-life rule.
3. A Super's stun: Run must not free the hero, and neither the stun line nor the Run tile may offer it.

## Progress

- 2026-12-29: started.
- 2026-12-29: code and sim-state checks done. On the earth stage a ranged, non-earth hero's Run Away from the start spot hits the rock
  and stands (400-seed probe: Fiara held for more than 20 ticks in 96 of 99 earth matches, 0 on other stages): `runDirection` looks at
  arena edges only and `rockStop` reverts both axes. The trail draws only while the hero moves. A Super's stun offered no Run in the
  tile, the line or the press. Real-game pictures next.

## Outcome

No drawing or wording fault found; nothing in the game changed. Real-game pictures (PC, headless, temporary spec, not committed):

- Run: the trail draws while Fiara moves (`.scratch/shots/run-seed2-t30.png`). On the earth stage she stops at the rock and there is
  nothing to trail (`.scratch/shots/run-seed1-t70.png`); that is a sim gap, filed as
  [run-stops-at-earth-rocks-1229](../brainstorm/run-stops-at-earth-rocks-1229.md).
- Time over after sudden death: won, lost and drawn cards read with the share-of-life rule (`.scratch/shots/timeover-decided-t20.png`,
  `.scratch/shots/timeover-draw-t20.png`).
- Super stun: the line reads "actions locked" and the tile "Can't run: stunned" (`.scratch/shots/superstun-t30.png`).
