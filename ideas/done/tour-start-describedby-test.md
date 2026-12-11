---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Tour Start button aria-describedby test

`#tourStart` sets aria-describedby="tourHint" (src/ui/screens/tour.ts) but no test checks it. Add `src/ui/screens/tour-start-aria.dom.test.ts`: the attribute equals the id of a `#tourHint` in the same root, which has non-empty text once a hero is picked.
