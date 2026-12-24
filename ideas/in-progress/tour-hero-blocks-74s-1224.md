---
status: in-progress
priority: medium
added: 2026-12-24
sim: yes
size: S
class: bug
---

# tour-hero-blocks-74s-1224

Goal: find out why a computer hero can "block" for about 74 s in a World Tour fight (the 74 s row of
[tour-real-fights-check-1224](../done/tour-real-fights-check-1224.md)).

## Findings (2026-12-24)

Nobody guards: neither side sends a guard command. "Blocked" is movement: both heroes walk into a rock and do not move (5337
`blocked` events in the quiet stretch). The runner counts correctly: the longest stretch with no attack landing is 3698 ticks,
7045 to 10743 (it spans the end of round 2 and the start of round 3).

Fight: masher, stage 4 at its old rule (`normal`), team 22, seed 1 (match seed 4248186032, earth stage), Vortigal against
Vortigal (120 x 120, speed 6.02, not earth, so rocks stop them). The arena top is y=200 and a rock sits at
`x 1415, y 320, 140 x 160`, so the gap above it is exactly one hero tall.

- **Computer foe (AI fault).** At x=1556.5, y=201.2 it holds up+left. `slide` tests the whole 8 px diagonal step as a point on
  Normal and Easy: that box ends above the rock, so it looks free. The sim refuses the up half (it would cross the wall), and
  the left half alone clips the rock by 1.2 px, so the whole step is undone, every tick. Frozen 1660 ticks (7114-8773) and
  1521 ticks (8819-10339). Hard sweeps the box and walks out.
- **Masher bot (bot limit).** At x=1294.2, y=201.0 it holds right into the same rock for 3639 ticks (72.8 s, 6701-10339). It has
  no way round obstacles (`tools/sim/naive-bot.ts`). A person would press down.

What ends it: the foe's wanted direction changing (the player moves), a knock from a hit or hazard, or the round timer
(here time over at tick 10280). Not a guard break or chip damage.

Do players see it: they can, on an earth stage against an Easy or Normal foe (Tour stages 1-8, Versus Easy and Normal) when
they stay on the far side of the rock. A player who walks round usually frees the foe; a ranged hero can shoot it while it is
stuck. How often it happens was not measured. With an idle player, from the same spot, Normal stays about 700 ticks (14 s) and
Easy over 1200 ticks (24 s).

## Test

`src/core/agents/scripted-ai/arcade-rock.test.ts`, "rock corner under the top wall": `it.fails` for Normal, with a passing
Hard control from the same position.

## Proposed fix (not applied)

`src/core/agents/scripted-ai/arcade-movement.ts:139`: `const hard = level >= AI_HARD;` to `const hard = true;` (every level
uses the swept box and the 3 px wall probe; also drop the comment at line 138 and the then-constant branches).

Trial on 2026-12-24 (reverted): the `it.fails` test passes; the same fight ran 9336 ticks instead of 15936 with a longest
quiet stretch of 410 ticks (8 s), and the foe had no frozen stretch of 5 s. The fight diverges early under the change, so that is
one sample. Six tests that pin the Normal and Easy point test fail and need new expectations (`arcade-evasion.test.ts` 1,
`arcade-movement-rest.test.ts` 5).

Expected balance effect (estimate, not measured): Easy and Normal change only where rocks are (earth stages): fewer standoffs
and time-overs, slightly stronger foes there. Hard does not change. Needs a SIM_VERSION bump and `balance:record`.

Narrower variants tried and not proposed:

- Sweep only when the arena wall would refuse part of the step: no existing test moves and the `it.fails` test passes, but in
  the traced fight the foe then bobs beside the rock (y 200-267) and never gets round (quiet stretch still 3698).
- Only drop the refused axis from the point test (and also prefer the roomier side): the same bobbing.
