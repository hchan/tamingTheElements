---
status: in-progress
added: 2026-11-15
sim: yes (scripted AI + WALL-3b) | size: small | blocked-by: none (investigate first)
---

# Phantom double-tap dash in the AI

The scripted AI can emit a dash command that the sim reads as a double tap while the hero is pinned at a wall. WALL-3b skips wallHold when the command already carries dash, so the case is left alone. Find out whether the phantom dash costs the AI anything at the wall and whether to suppress it.

## Findings (2026-11-28, measurement, SIM_VERSION 122)

Harness: throwaway `.scratch/phantom/probe.ts` (not committed). 36 seeded Arcade 1v1 matches per level (6 race pairs x 6 seeds,
both sides scripted at the same level, Normal=3 and Hard=4, xp level 5, `matchSeed(0x5eed, seed)`). A dash start (`dashed` event)
is "phantom" when the team's command had no `Cmd.dash` bit in the previous 8 ticks (BUFFER_TICKS), i.e. the sim read a double
tap of a direction. "At wall" = hero x within 2 px of a side wall at the dash start.

| level | ticks | real dashes | phantom dashes | phantom at wall | phantom into the wall |
|-------|-------|-------------|----------------|-----------------|-----------------------|
| 3     | 116472 | 315 | 341 | 1 | 1 |
| 4     | 135785 | 459 | 465 | 5 | 1 |

- Phantom double-tap dashes are about half of all AI dashes (341 vs 315 and 465 vs 459), but only 0.3 % (L3) and 1.1 % (L4) of
  them start at a side wall; real `Cmd.dash` at a wall: 0 (L3), 3 (L4). A wall-pinned phantom is rare: about 1 per 36 matches at Hard.
- Cost of a phantom dash (any position): DASH_TICKS 12 + DASH_RECOVERY_TICKS 6 = 18 ticks without acting (measured 17.9-18.0),
  a 30-tick dash cooldown, and 1431 (L3) / 1714 (L4) ticks in which the AI's command carried an attack bit while locked (about
  4.2 / 3.7 per phantom dash). Mean displacement over the 18 ticks 155 px (L3) / 129 px (L4); 25 / 49 phantom dashes moved under
  1 px net (7 % / 11 %), of which 1 / 3 were at a wall. Arcade has no stamina resource: the cost is lock time, cooldown and a
  position jump.
- At a wall, 4 of the 6 observed phantoms ended with no net movement (clamped), so the position cost is nil but the 18-tick lock is real.

Conclusion: the wall-specific problem is small; the general phantom dash (about 1 per 300 ticks per match) is the larger effect and
is probably baked into current AI balance.

Fix sketch: track the last rising direction edge in the scripted AI `Memory` (wallHoldStep in arcade-movement.ts, or a final pass in
`ScriptedAI`) and do not re-press the same direction bit within DOUBLE_TAP_TICKS (12) of its previous rise unless the command carries
`Cmd.dash`; the narrow variant applies only while the foe is wall-pinned. Sim/golden impact: SIM_VERSION bump (AI command streams
change). The wall-only variant changes about 1 tick-run per 36 matches but still moves any AI-driven golden/baseline that passes
through one; the general variant halves AI dash counts, so `balance:record` baselines and AI goldens need re-recording with a stated
reason. Recommendation: do not fix the wall-only case alone; treat the general variant as a separate balance idea.
## Findings (2026-11-28, scoping only, no src change)
- Mechanism confirmed. The sim turns a rising direction edge that repeats the previous rising direction within `DOUBLE_TAP_TICKS` (12) into a dash press (`src/core/sim/systems/arcade/buffer.ts` `recordTeam`; the AI's command goes through the same path as a human's). `wallHold` (`arcade-ai-wall.ts`) rewrites the move bit every tick: the away bit while `gap < hold - slack`, a dropped toward bit inside the band. When the base AI's own walk bit and `wallHold`'s away bit alternate, the direction bit rises repeatedly, which is a double tap. `wallHoldStep` (`arcade-movement.ts:59`) returns early for `Cmd.dash`, so it never edits a command that is an explicit dash; the phantom is the implicit one and nothing filters it.
- Measurement (scratch test, not committed): Hard AI at the left wall against an idle foe pinned at x=playfield.x, 6 seeds x 2000 ticks per hero, counting direction rising edges that repeat within 12 ticks with no `Cmd.dash` in the command. rokcore: 15 phantom vs 48 explicit dashes in 12000 ticks (8448 of them with the foe within 40 px of the wall). sindarosa: 7 phantom vs 45 explicit. So phantoms are about 0.1% of ticks, 15 to 30% of the explicit dash count: real but small.
- Not measured: whether the phantom dash costs anything. A dash is 12 ticks at 3x speed with a 30-tick cooldown, invulnerable ticks 2 to 7. At the wall the away direction is the likely one (harmless, a dodge into the field, and it can cancel the AI's own attack recovery); a toward-foe phantom could enter the hold gap. The direction split of the 22 phantoms was not recorded.
- Fix shape (sim change, so an Opus planner): either (a) `wallHold` keeps the away bit steady, i.e. holds it for the whole back-off instead of dropping it inside the band (no new edges), or (b) a generic AI post-pass that drops a direction bit whose rise would repeat the last rise within 12 ticks unless the AI set `Cmd.dash`. Files: `src/core/agents/scripted-ai/arcade-ai-wall.ts`, `arcade-movement.ts` (or a new post-pass in `arcade.ts` line 123 chain), `arcade-wall.test.ts` (it.fails repro: no phantom edge pair over a 2000-tick pinned fight), `src/core/version.ts` SIM_VERSION bump. Impact: Hard AI command output changes only when a wall hold is active, so scripted-AI goldens and balance baselines that include a Hard AI at a wall move; (b) also changes any non-wall phantom and widens the golden impact. Prefer (a) first. Unknowns for the planner: record the phantom direction split and how many phantoms actually start a dash (cooldown or recovery may swallow them) before choosing.
- Status: findings done; the change waits for the planner, nothing shipped.
