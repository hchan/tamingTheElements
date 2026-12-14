---
status: done
priority: low
added: 2026-12-14
sim: no
size: S
---

# ladder-rating-detail-settings

Goal: Add `nextRatingStep(rating)` to `titles.ts`, returning `{ at, title } | null` from the existing `RATING_STEPS`. Add `settingsRatingRow(ladder)` (id `settingsRatingRow`), which reads "Online rating 1516, 3 wins, 1 loss, season 2026-S4, next rank Tide Caller at 1600". It returns null while `season === ''`. Add it to the Settings header list next to `settingsRankRow`. Keep the format inside ui (ui may not import `rating-elo.ts`, the same way `titles.ts` already mirrors `RATING_BASE`).

Files: src/ui/screens/titles.ts, src/ui/screens/settings-title.ts, src/ui/screens/settings.ts (one line at about line 265), plus extending src/ui/screens/settings-title.dom.test.ts

Test: null for an empty season; the full line for a rated record; at 1900 or above there is no "next rank" part; `nextRatingStep(1500)` is Spark Tamer at 1501; non-finite input gives null.

Acceptance: dom green; no save or core change; no banned words.
