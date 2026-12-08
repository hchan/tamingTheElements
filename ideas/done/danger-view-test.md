---
status: done
added: 2026-11-30
sim: no
size: S
---

# Unit test for danger-view.ts

`src/game/fx/danger-view.ts` (the Phaser side of the melee danger-zone outline) has no behavioural test: `danger-zone.test.ts` covers only the pure helpers, `ability-telegraph-coverage.test.ts` only greps its source, and `arena-lazy-views.test.ts` mocks it. Add `src/game/fx/danger-view.test.ts` with a recording fake Graphics (Proxy, as in `cast-fx-paint.test.ts`) asserting exact draw calls, the age counter, reduced motion, and teardown. No behaviour change.
