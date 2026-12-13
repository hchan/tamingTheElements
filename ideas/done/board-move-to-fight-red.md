---
status: done
added: 2026-12-13
priority: medium
---

# board-move-to-fight.spec red on main

The spec waited for `#liveRegion` to stop containing "attacks" after a contest. A contest that does not end the run makes `finishFight`
return a `contest` event, whose `boardLine` is the same "Fiara attacks Sindarosa on earth square." as the contest start (and the announcer
drops a repeat key within 6 s), so the line never changed. Measured on the PC: the headless fight and `resolveFight` ran (console markers),
the line stayed. Fix: test hook `__TTE__.board.cardShown()` and the spec waits on the card with `waitFor` instead of the line.
Label: long gate (no tag, about 20 s).
