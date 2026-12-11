---
status: done
sim: no
size: S
added: 2026-12-08
---

# Roster flags and cursors class constants

`roster-view.ts` creates `vsFlags` / `vsCursors` spans and `roster-render.ts` queries them by bare class strings. Export `VS_FLAGS_CLASS` and
`VS_CURSORS_CLASS` from `roster-render.ts` (roster-view already imports it, so no cycle) and use them in both files and `roster-render.dom.test.ts`.
