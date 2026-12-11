---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shared menuButton factory in src/ui/dom.ts

game-master.ts and tester/panel.ts each define an identical local menu button factory. Add `menuButton(label, onClick?, id?)` to src/ui/dom.ts and use it in both. Test in src/ui/dom.dom.test.ts.
