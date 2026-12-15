---
status: done
added: 2026-12-15
priority: medium
---
# Results screen empty-report dom tests

results.dom.test.ts had no empty/zero case. Added: victory with xp null and no snags, zero-XP with empty ladder season, lost report on the defeat screen. results.ts has no save-failure branch; the nearest is xp null (match not applied to the save), which is what the test covers.
