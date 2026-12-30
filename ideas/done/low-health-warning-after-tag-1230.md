---
status: done
class: bug
added: 2026-12-30
priority: medium
---
# No "Low health" warning for a hero tagged in after another was warned about

The screen-reader low-health watch was one per player, not per elemental. Once it had warned about one, it stayed quiet for the
next one in until that one had been above 40%: a hero tagged in (or stepping in after a knockout) between 25% and 40%, or
already below 25%, was never warned about.

## Outcome

`LowHealthWatch.update` takes who is in play and re-arms on a change. Test: `src/game/scenes/arena-feeds.test.ts`
("pollLowHealth after a tag"). The 6 s repeat window still holds two "Low health." lines apart.
