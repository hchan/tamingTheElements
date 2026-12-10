---
status: done
sim: no
size: S
added: 2026-12-08
---

# PAD_DEADZONE_ID const

Export `PAD_DEADZONE_ID = 'padDeadzone'` from `src/ui/screens/pad-bindings-section.ts`, use it for `dz.id`, build the hint id as
`${PAD_DEADZONE_ID}-hint`, and use it in `pad-bindings-section.dom.test.ts`. Ids unchanged; separate from the storage key.
