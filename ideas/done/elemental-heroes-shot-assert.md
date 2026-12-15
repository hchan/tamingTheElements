---
status: done
added: 2026-12-15
priority: medium
---

# Assert races loaded in the elemental heroes shots

The five race-vs-foe tests in `tests/e2e/elemental-heroes-shot.spec.ts` only asserted no console errors. They now poll `arena.sheets().loaded` for both chosen races, assert two characters exist and that the placement moved them apart. Verified on the PC router (5 passed).
