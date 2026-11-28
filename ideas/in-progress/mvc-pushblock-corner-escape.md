---
status: in-progress
added: 2026-11-15
sim: yes (new guard action; SIM_VERSION bump; goldens/balance) | size: medium | blocked-by: design pass; hard-corner-release.md
---

# MvC pushblock / corner escape

A cornered, guarding player has no escape beyond a dash. Consider a Marvel-style pushblock (a guard-time shove that opens space) or a reversal that swaps sides. Needs a design pass: it interacts with Guard, Dash and the corner pushback of WALL-2.

WALL-3 note: the Hard-only wallHold gives no corner escape; see hard-corner-release.md.

## Findings (2026-11-28, measurement only, no sim edits)

Measured with `pnpm ai:wallpin` (idle P1 vs Hard AI, 36 matches, 3 foes x 2 attackers x 6 seeds; the wall time is an idle player's, not a guarding one). Measurement, not estimate:
- 22 of 36 matches reached a side wall; atWall 38.4% of the match (60.6% within 48 px); longest pin (`maxStuck`) 14.3 s, mean 5.5 s; 35 of 36 ended in KO, median 44.6 s.
- Pins concentrate on rushdown pairs (sindarosa v rokcore: maxStuck 14.3 s, swallowed knockback up to 5441 px). Corner pushback and wallHold keep overlap at 3.7%, so the gap is no longer overlap but the lack of any player verb out of the pin.
- The probe has no guarding or dashing P1, so "no escape beyond a dash" is read from the rules, not measured: guard blocks at 250 pm chip with 8 ticks block-stun and the light knockback (swallowed at a wall, so WALL-2 gives the attacker a lunge away: a block already opens some space); dash is 12 ticks at 3x speed, invulnerable on ticks 2..7, 30 tick cooldown, 6 recovery (`src/core/data/arcade.ts`). A dash along the wall is the only exit; on cooldown the player has nothing.

## Ranked proposal (2-4 need src/core: SIM_VERSION bump, goldens, balance baselines; not done here)

1. Measure first (tools only): extend `tools/sim/wall-pin-probe.ts` with a P1 that guards, and one that guards and dashes when ready, to get time-to-escape and chip taken. Decides whether 2-4 are needed.
2. Pushblock: guard pressed during block-stun at a wall (cost: a fixed guard meter share, e.g. GUARD_MAX/4) shoves the attacker via the existing `setLunge` by about CORNER_PUSH_RANGE_PX / 2, about 10 ticks recovery for both. Smallest change, reuses WALL-2 plumbing; Arcade only; no effect on supers.
3. Cooldown-free wall dash: waive DASH_COOLDOWN_TICKS once per pin when within 48 px of a wall and hit in the last 30 ticks. Cheap, but changes dash balance.
4. Side-swap reversal (MvC style, costs a meter bar, invulnerable): highest design and render cost; last.

Interactions to test: guard drain and break (45 tick stun), parry lock (20 ticks), `wallHold` skipping on guard commands, the x+y corner case in hard-corner-release.md.
