---
status: done
priority: high
added: 2026-12-23
sim: no
size: S
blocked-by: magic-live-switch-1224, magic-spell-names-1224
---

# magic-help-guide-1224

Goal: gate the Help table on MAGIC_ENABLED, add costs and Freeze, drop Remove (no pickable hero casts it)

Files: src/ui/screens/help-controls.ts, src/ui/screens/guide-data.ts

Test: help and guide tests, on and off

Acceptance: hidden while off; no banned words

## Outcome

The Help Magic table now follows `MAGIC_ENABLED` and lists each spell a pickable hero can cast, with its orb cost from `src/core/data/arcade-magic.ts`: Freeze, Ember, Gale, Stoneskin, Cleanse, Partner Cleanse and Bench Heal. Remove has no row, because only the story-only void characters cast it. With the switch on, the Guide cards name water's Element Freeze and show each spell's cost and lock. With the switch off, players see the same text as before.

Tests: `src/ui/screens/help-magic.dom.test.ts` (both switch values injected) and `src/game/app/magic-help-casters.test.ts`. No real-game screenshot: the table is hidden in today's build.
