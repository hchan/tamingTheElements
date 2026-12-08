---
status: in-progress
priority: low
added: 2026-12-08
---

# bindSteal can leave an action empty; reload then discards all custom bindings

`bindSteal` (Key Bindings "Move X to Y") can leave another action with `[]`. `bindingsToSave` writes the empty list; on reload
`parseBindings` tries that action's default key, which another action now holds, and hits `if (a in src) return DEFAULT_BINDINGS`,
dropping every custom binding. Fix: an action stored empty whose default is taken stays unbound (`[]`), like an action the save
does not name. Files: src/game/platform/input/bindings.ts, bindings.test.ts, docs/SAVE-FORMAT.md.
