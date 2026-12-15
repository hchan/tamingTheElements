---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Export save: note what stays on this device

Export save writes only the IndexedDB save; gamepad bindings, volume, game speed and best scores live in localStorage and do not travel. Add one static line under the Export/Import buttons (export-enabled control only) so players moving a save know.
