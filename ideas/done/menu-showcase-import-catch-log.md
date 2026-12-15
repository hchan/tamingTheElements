---
status: done
priority: medium
sim: no
added: 2026-12-15
---

# Menu showcase import logs its failure

`src/ui/screens/main-menu.ts` swallowed a failing `import('./menu-showcase')` with `.catch(() => undefined)`. It now calls `console.warn('menu showcase failed to load', err)`; the menu still mounts. Test: `src/ui/screens/main-menu.dom.test.ts`.
