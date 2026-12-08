---
status: done
sim: no
size: S
added: 2026-12-08
---

# a11y test event kit

`a11y.test.ts` and `announcer-gaps.test.ts` both define the same `ev(kind, extra)` helper. Export it once from `src/game/a11y/a11y-event-kit.ts`. Follow-up: `live-region.dom.test.ts` may have its own copy.
