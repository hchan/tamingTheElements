---
status: done
sim: no
size: S
added: 2026-12-08
---

# statusEl helper for role=status regions

Add `statusEl(tag, cls)` to src/ui/dom.ts (wraps `el`, sets role="status") and use it for the el + setAttribute pairs in key-bindings, settings-sections, game-master, pad-bindings-section and settings-online.
