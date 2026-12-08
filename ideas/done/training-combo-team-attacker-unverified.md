---
status: done
added: 2026-11-29
sim: no
size: S
---

# Training combo: team attacker unverified

`comboHits[0]` is assumed to be the player's combo on the dummy. Verify that team 0 is the attacker in a real training fight, with a test that fails if the indexing is wrong.

## Progress

Done: test in src/game/app/training-combo.test.ts steps a real fight and asserts only team 0 builds a combo.
