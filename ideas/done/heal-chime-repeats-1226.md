---
status: done
class: bug
added: 2026-12-26
priority: high
---
# Stop the heal chime repeating on fractional life (heal-chime-repeats-1226)

Found through the retry-only failure of `tests/e2e/arcade-audio.spec.ts` (3 cues instead of 1 after a KO).

## Outcome
- Cause: `HealWatch` (`src/game/fx/heal-fx.ts`) kept the last life in an `Int32Array`. Life can be fractional, so 215.37 was stored as 215 and every drawn frame read a 0.37 heal: the chime, the green pulse and the "Healed." live-region line started again each time. It now uses a `Float64Array`.
- Test: `src/game/fx/heal-fx.test.ts` ("unchanged fractional hp never reads as a heal"), red on the old code.
- PC repeats of the arcade-audio spec, retries off: before 2 of 8 failed; after 20 of 20 passed, with five online specs running beside it.
- The chime was observed in a probe; the repeated pulse and live-region line were read from the code, not looked at.
