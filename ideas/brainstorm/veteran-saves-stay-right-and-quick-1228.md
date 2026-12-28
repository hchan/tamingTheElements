---
status: idea
added: 2026-12-28
priority: medium
class: bug
---
# A save with hundreds of hours in it keeps correct numbers and sensible lines

Found by building a veteran save.

- Snagging has no limit in a fight, but a save with more than 100 heroes is refused when read back, so the 101st hero
  costs progress (a backup is restored, or the newest heroes are cut)
- A hero at its XP cap is told it "gained 0 XP." after every win
- The Ladder card still says "climb one rung per win" at rung 20 of 20
