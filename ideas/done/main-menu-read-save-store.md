---
status: done
priority: medium
sim: no
added: 2026-12-15
---

# Main menu reads the save through SaveStore

`src/ui/screens/main-menu.ts` read the save from the localStorage mirror, which can be stale (the fix Garrison and settings already got). The menu now loads through `createSaveStore().load()` asynchronously, paints with the no-save state first and refreshes the entries when the store answers. Test: `src/ui/screens/main-menu.idb.test.ts`.
