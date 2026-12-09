---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Direct test of loadSplit in shock-parts

`loadSplit` (lazy chromatic split import) has no direct test. Add `src/game/fx/shock-parts-load-split.test.ts` with `vi.mock('./chromatic-filter-impl')`: success, dead `alive()`, import rejection.
