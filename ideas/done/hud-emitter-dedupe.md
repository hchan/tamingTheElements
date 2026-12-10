---
status: done
added: 2026-12-08
sim: no
size: S
---

# HUD tests: reuse the shared Emitter

`src/game/hud/round-view.test.ts` and `tag-view.test.ts` each defined a local `Emitter` identical to the one exported from
`src/game/fx/terrain-view-testkit.ts`. Delete the copies and import the shared class. Acceptance: `grep -c "class Emitter" src/game/hud/*.test.ts` is 0, tests green.
