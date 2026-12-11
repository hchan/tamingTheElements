---
status: done
priority: low
added: 2026-12-08
---

# Binding the primary slot to the same action's alternate key swaps the slots

`tryBind(DEFAULT_BINDINGS, 'up', 0, 'KeyW')` gave `['KeyW']` (old primary ArrowUp lost) because `withSlot` de-duplicated.
It should give `['KeyW', 'ArrowUp']`. Fix: `withSlot` swaps the two slots of the same action when the new key is already in the other slot.
