---
status: done
sim: no
size: S
added: 2026-12-08
---

# arcade-roster-test-class-consts

`src/ui/screens/arcade-versus-roster.dom.test.ts` still uses the `.vsFlags` / `.vsCursors` literals. Use the exported
`VS_FLAGS_CLASS` and `VS_CURSORS_CLASS` from `./roster-render` (same import as `roster-view.ts`). Test-only, one file.
