---
status: done
sim: no
size: S
added: 2026-12-08
---

# Roster DOM test: one tiles() helper

`src/ui/screens/arcade-versus-roster.dom.test.ts` repeats `document.querySelectorAll<HTMLButtonElement>('.heroTile')` 11 times. Add a file-local `tiles()` helper and use it at every site. Leave the `.heroTileName` query and the scoped `scroll.querySelector` alone.
