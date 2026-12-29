---
date: 2026-12-29
report: "A held key could stay down with no key pressed: Space or Enter let go over an action bar button kept the hero's action on, an arrow held on the World Tour board kept moving the cursor after a browser menu or a hidden tab, and Training's Keys held kept the key after a browser menu"
cause: "The action bar button kept every Enter and Space release to itself, and the board and the Training readout did not watch for every way a release is lost (idea [stuck-held-keys-1229](../../ideas/done/stuck-held-keys-1229.md))"
test: "`src/game/app/held-keys-lost-keyup.dom.test.ts`, `src/game/scenes/board-lost-keyup.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported).
