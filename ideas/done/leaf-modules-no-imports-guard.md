---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Leaf modules that promise no imports stay import-free

Add tests/repo/leaf-modules-no-imports.test.ts: mute-key, fx-font, battle-window-events and floor-state have no import or export-from lines; pin SFX_MUTE_KEY and SERIF_FONT values.
