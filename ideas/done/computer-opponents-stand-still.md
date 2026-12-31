---
status: done
added: 2026-12-30
priority: high
class: bug
---

# Computer opponents stand still or never hit

One on one against a player who sends nothing, some computer heroes go for hundreds of ticks without a command, or never
land a hit: a press that cannot hit blocks the buff walk, and a rock stops
the walk of a hero whose first move is a buff.

Scope: `src/core/agents/scripted-ai/` (arcade.ts, arcade-stand-still.ts), SIM_VERSION bump, goldens.
Arcade balance baselines are recorded on the PC from the fix commit.

## Outcome

SIM_VERSION 194. Test: `src/core/agents/scripted-ai/computer-stuck.test.ts`. Arcade balance baselines are re-recorded on the PC from the fix commit.

Dropped: a ranged hero in line with the foe pressing its shot (`lineStep`); it failed the balance check (sindarosa 60.3 % in 1v1).
