---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---

# The Cleanse effect stays where a tagged-out or knocked-out hero stood

In team fights a hero can tag out or fall within the 0.9 s of the Cleanse animation. The drops and rings kept drawing at that hidden hero's spot.

## Outcome

`src/game/fx/cleanse-view.ts` skips a benched or dead caster, as the crowd-control view does. Test: `src/game/fx/cleanse-view.test.ts` (failed for both cases before the fix). A seeded 3v3 probe with extra random presses saw it 19 times in 733 casts. No real-game screenshot was taken.
