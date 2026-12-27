---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# The computer opponent never gets stuck or stands still

Nobody has measured whether the computer opponent walks into rocks, walls or corners without getting anywhere, or stands doing nothing while it could act.

- Goal: simulated fights with every released hero on all four element stages, in 1v1 and 2v2, at the easiest, normal and hardest levels; count long stretches
  (3 seconds or more) of trying to move without moving, and of doing nothing while free to act and with a reachable opponent.
- Tell real faults apart from intended waiting (stuns, holds, guard, round intro, easy level pausing on purpose).
- Outcome: a table by hero, stage and level, the worst cases with seed and tick, and the cause in the code. This idea measures and adds a test; a rule change to
  the computer opponent needs its own step, because it moves balance and recorded replays.
