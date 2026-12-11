---
status: done
sim: no
size: S
added: 2026-12-08
---

# el() helper in main.ts and online-quick-mount.ts

Replace raw `document.createElement` with `el()` from `@ui/dom` for the `#game` div and `main#menu` in src/game/app/main.ts, and the lobby holder div in src/game/app/online-quick-mount.ts. The canvas factory at main.ts:35 is owned by another brief.
