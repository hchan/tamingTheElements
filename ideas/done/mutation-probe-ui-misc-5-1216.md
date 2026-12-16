---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of remaining src/ui helpers (2026-12-16)

Method: flip one condition or constant in a production file, run the new probe file, expect red, `git checkout -- <file>`. Modules not imported by
any earlier probe file or queued branch: screens/portal-fx (stepEmbers, spawnEmber), hero-info (heroesPerElement, heroesByElement, sizeWord,
lifeSpreadHint), guide-data (multText, wheelArrows), win-quotes-locale (quoteText), ability-lessons (promptFor, lessonsFor), character-details
(elementRelations), race (raceRows, findRace). 14 pure helpers, 23 mutations; the cases are in src/ui/misc-5-mutation-probes.test.ts.

Gaps found (green before the new test): lifeSpreadHint roster-size guard (`< 3`), raceRows Snag slot name and Snag row. Equivalent mutant, no test:
heroesByElement `|| a.i - b.i` tiebreak (Array.sort is stable). All production edits reverted.
