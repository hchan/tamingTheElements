---
status: done
added: 2026-11-27
---

# Second TAG slot reads as an empty stub

Carried from qa-r55 (open, low, render-only). In 2v2 the second TAG slot beside the bench portraits reads as an empty stub. `src/game/hud/tag-view.ts` draws one bench line per bench hero and leaves an empty one when a hero is missing, so the slot stays visible with nothing in it.

Options: hide the slot when the team has no second bench hero, or show a clear "no partner" state. Check with a real-game 2v2 screenshot.

Shipped: the tag pill (word and cooldown bar) now sits in a dark framed slot (ochre when ready), so the solid ready bar no longer reads as a bare stub (`pillFrame` in tag-fx.ts, drawn in tag-view.ts).
