---
status: done
sim: no
size: S
added: 2026-12-08
---

# tour-map.dom.test reuses the LOC fixture

`src/ui/screens/tour-map.dom.test.ts` imports `LOC` from `./tour-testkit` but retyped the same 9-element array in the regions test. Use `mapLayout(LOC, 4, false)`.
