---
status: done
added: 2026-12-08
sim: no
size: S
---

# touch-controls test: typed button and view helpers

Replace the repeated `as unknown as` casts in src/game/app/touch-controls.test.ts with a typed `btn(label)` helper and a `viewOf(partial)` helper. Assertions unchanged; casts only.
