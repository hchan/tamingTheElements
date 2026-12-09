---
status: done
added: 2026-11-27
source: qa-r120-findings
---

# Easy AI stun-locks a passive player

From QA r120 N8 (info), still open on main. A naive bot (walk toward the foe and fire) as Fiara on Easy against Rokcore was stun-juggled to the wall and lost 0-2 without dealing damage in about 190 s. As Treenoc it lost one round in 24 s. A real player guards and dashes, so this is not a bug, but Easy punishes a passive player hard (same stun lock as r119 N2).

Idea: a balance check of Easy punishment of passive play (gameplay-balance-analyst, headless matches) before any change.

## Findings (2026-11-28, SIM_VERSION 122; measurement, no src/core change)

Harness: `tsx tools/sim/control-streaks.mts 4 120 0 --level=L --naive` (a naive bot walks toward the foe and holds primary, no guard or dash,
against the scripted AI at level L; every ordered pairing, 4 seeds, 528 matches per level, up to 18 000 ticks or 1500 ticks without an hp change).

| AI level | naive bot wins | mean match ticks | mean hp dealt by bot | mean hp taken | streaks >=120 wall ticks (of all) |
|---|---|---|---|---|---|
| 1 Easy | 224 of 528 (42 %) | 6463 | 307 | 388 | 2 of 28 855 (longest 125 wall, 59 game) |
| 3 Normal | 18 of 528 (3 %) | 3949 | 115 | 575 | 62 of 18 131 (longest 230 wall, 124 game) |

- At v122 Easy does not stun-lock a passive bot: 2 long streaks in 528 matches and the bot wins 42 %, against 3 % versus Normal. The r120 loss
  (0 damage in 190 s) is not reproduced as a general behaviour; stun retunes v98/v104/v118/v119 and the Snag changes plausibly removed it.
  Only a specific pairing (Fiara bot vs Rokcore) was reported; not isolated here.
- Easy's gap to Normal is large (42 % vs 3 % bot wins). If the owner wants Easy to punish passive play less or more, tune Normal, not Easy.
- Recommendation: close as "not reproduced at v122" unless a per-pairing run (Fiara vs Rokcore, Treenoc) shows a lock; the control-budget slice
  (Snag after stun, see control-streak-8s-investigation) also caps Normal's longest streaks.

## Findings (2026-12-01, measurement, SIM_VERSION 124)

Probe: `tsx tools/sim/naive-bot-probe.mts <naive> <ai> <aiLevel> 32` (new, tools/sim only; `tools/sim/naive-bot.ts` = walk toward the foe on x then y, hold primary, never guard or dash). Arcade, level-1 heroes, 32 seeds per row, sides alternate by seed, one sim match per seed (stalemate break at 1500 ticks without hp change, cap 18000). "Control" = the naive fighter root or hit-stun; wall ticks include hit-stop, game ticks do not (50 Hz). All numbers are measurements, not estimates.

| Pairing | AI level | naive wins | mean hp dealt | mean hp taken | longest control run (wall / game ticks) | mean match ticks |
|---|---|---|---|---|---|---|
| Fiara vs Rokcore | Easy (1) | 0/32 | 8.7 | 605.0 | 21 / 15 | 7159 (143 s) |
| Fiara vs Rokcore | Normal (3) | 0/32 | 0.0 | 605.0 | 102 / 56 | 2237 (45 s) |
| Treenoc vs Rokcore | Easy (1) | 0/32 | 308.7 | 621.0 | 41 / 35 | 7600 (152 s) |
| Treenoc vs Rokcore | Normal (3) | 0/32 | 21.3 | 621.0 | 80 / 42 | 2181 (44 s) |

Verdict: the stun lock is **not reproduced**. The longest control run in any of 128 matches is 102 wall ticks (about 2 s) at Normal and 41 at Easy; nothing resembles a wall juggle of many seconds. The naive bot does lose every match and Fiara deals almost no damage, but Easy kills about 3x slower than Normal (143 s vs 45 s), so Easy is the gentler level; the loss comes from passive play (a ranged hero that walks in and holds primary), not from a lock. A passive player losing to the AI is expected, as the idea itself notes. Closing; the QA observation likely came from the older sim (before the stun cap and immunity window) or from the harness bot's input pattern. No data change proposed.
