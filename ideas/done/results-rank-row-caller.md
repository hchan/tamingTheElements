---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
parent: ladder-rating-title-ui
---

# Show the rank row after an Online match

`resultsRankRow` had no non-test caller: the Online screen never uses `setPendingResult`, it ends in its own quick view. The ladder recorder now resolves to the ladder it saved, and online-quick shows the rank row on the Online view after the save (cleared when the next match starts).
