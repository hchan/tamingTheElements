---
status: done
priority: high
added: 2026-12-23
sim: yes
size: M
blocked-by: magic-bar-locks-1224, magic-spell-names-1224, magic-refusal-lines-1224, magic-help-guide-1224, magic-measure-golive-1224
---

# Switch Orbs on for Arcade fights (magic-m11-flip-1224)

Goal: switch magic on with the next free SIM_VERSION; re-record Arcade goldens and baselines with that reason

Files: src/core/data/arcade-magic.ts, src/core/version.ts, docs/design/dark-flags.md, docs/DETERMINISM.md, golden and balance fixtures, src/game/app/arcade-setup.test.ts, src/game/scenes/arena-logic.test.ts

Test: the production setup has withMagic

Acceptance: gate:commit green; hand-scripted and Classic goldens change header only

## Outcome

Done 2026-12-25. `MAGIC_ENABLED` is true and SIM_VERSION is 181, so production Arcade setups set `withMagic`; `DEFAULT_SIM_FLAGS.withMagic` stays false. No cost, lock or regen value changed.

- Goldens: `arcade-1v1` and `arcade-roster24-b1`, `b2`, `b3` change content; the other 12 change only in the `simVersion` header.
- Tests: the production setup and the dev demo are pinned to `withMagic: true` (`src/game/app/arcade-setup.test.ts`, `src/game/scenes/arena-logic.test.ts`), so switching the constant off fails them.
- Baselines: the four Arcade files under `tests/fixtures/balance` are recorded with production flags and are re-recorded separately with `balance:pc -- ... --record`; `baseline.json` (Classic) does not move.
- Not proven: real-game screenshots of the orbs and a Freeze (follow-up `magic-golive-proof-1224`); balance in 3v3 and with real players.

