---
status: done
sim: no
size: S
added: 2026-12-08
---

# Tag view: pure boost and row height

`mountTagView` computes the phone text scale inline (`Math.min(1.3, Math.max(1, 900 / (coreDisplayWidth(hud) || 900)))` and the row height). Move it into an exported pure `tagScale(displayWidth)` returning `{ boost, rowH }` with named consts, name the prefs poll period `PREFS_POLL_TICKS`, and test it. Layout unchanged.
