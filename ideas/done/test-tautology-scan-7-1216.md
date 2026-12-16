---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 7

Scope: first 15 src/game test files (a11y, app up to arcade-setup.dom) not in passes 1 to 6.

| file | fix |
|---|---|
| src/game/a11y/live-region.test.ts | `every(removed)` no longer vacuous: two nodes asserted |
| src/game/a11y/a11y.test.ts | doused/placed trap lines asserted as texts, then `every` not important |
| src/game/app/arcade-pick.test.ts | roster24 flag list `toEqual` ARCADE_RACES, not `>=` |
| src/game/a11y/pause-dialog.dom.test.ts | custom-host overlay's parent is the host, one overlay only (was `not.toBeNull`) |
| src/game/app/arcade-results-view.test.ts | download button text is `Download replay` (was `not.toBeNull`) |

Proved red by mutation: button label changed, a second overlay appended, the doused line's owner word dropped. The live-region and arcade-pick changes are tightenings, not proved red.
