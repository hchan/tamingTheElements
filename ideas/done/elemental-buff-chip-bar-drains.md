---
status: done
added: 2026-12-29
priority: low
class: visual
---
# The Ember, Gale and Stoneskin chip's time bar drains

The chip under the health bar counted its seconds down while its time bar and timer ring stayed full to the end, because
`collectStatusChips` pushed it with `remaining: 1`. The bar now drains over the buff's 250 game ticks, like every other timed chip.

## Outcome

Test: `src/game/hud/status-elem-drain.test.ts` (real match, failed before the fix). Screenshot:
`docs/qa/hud-elem-chip-drain.png`.
