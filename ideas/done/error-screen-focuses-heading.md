---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Error screen focuses its heading

`showErrorScreen` replaces the root children, so focus falls to body. Focus the new h1 (tabIndex -1) inline; boot must not import src/ui.
