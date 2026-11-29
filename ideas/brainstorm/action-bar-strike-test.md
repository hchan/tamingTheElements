---
status: brainstorm
added: 2026-11-29
---

# action-bar-strike unit test

sim: no | size: small | blocked-by: none

`src/game/hud/action-bar-strike.ts` (39 lines) has no test. Add `src/game/hud/action-bar-strike.test.ts` for the pure `strikeCues` (maps ability sprites to name/short pairs, handles the `SNAG_SPRITE` case and an empty list). Leave `showStrikeCues` (DOM) alone unless a DOM test is trivial. Mutation-check one assertion before committing.
