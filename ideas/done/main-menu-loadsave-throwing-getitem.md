---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# main-menu loadSave: never throw

`loadSave` calls `storage.getItem(SAVE_KEY)` outside its `try`, so a throwing store (private mode, quota) crashes the menu. Move it inside and validate the parsed shape (`42`, `null`, `[]` give null). Test: `src/ui/screens/main-menu-loadsave.test.ts`.
