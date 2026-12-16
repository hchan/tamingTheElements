---
status: done
added: 2026-12-16
sim: no
priority: high
---
# Fix depcruise layering in fx probe test

Cause: src/ui/ui-hud-3-mutation-probes.test.ts imported src/game/fx/{hit-feel,element-colors,earth-light,danger-zone}; src/ui must not import src/game, so depcruise reported 4 errors on main.
Fix: moved it to src/game/fx/fx-hud-3-mutation-probes.test.ts with sibling imports; no case changed (16 tests).
