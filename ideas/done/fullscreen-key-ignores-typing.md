---
status: done
added: 2026-12-01
source: scout c4 refill7a
sim: no
size: S
---

# Fullscreen F key ignores typing targets

The F fullscreen handler in src/game/boot/presentation.ts had no typing-target check, so typing "f" in the #displayName input toggled fullscreen. Fix: ignore the key when the event target is an input, textarea, select or contenteditable. Test: src/game/boot/presentation.dom.test.ts.
