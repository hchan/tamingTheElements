---
status: done
class: bug
added: 2026-12-29
priority: low
size: small
sim: no
---
# A steady heal is read over and over with two players

With two players at one screen the screen reader heard "Player 1 healed." about every 6 seconds for as long as the heal went on; one player hears it once.

## Files

- `src/game/a11y/announcer.ts`
- `src/game/fx/local-two-heal-line.test.ts`

## Outcome

Each player's heal line keeps its own quiet window. Test: `src/game/fx/local-two-heal-line.test.ts` (failed before the fix).
