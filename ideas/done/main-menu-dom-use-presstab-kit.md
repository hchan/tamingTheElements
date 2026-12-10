---
status: done
sim: no
size: S
added: 2026-12-08
---

# main-menu.dom.test uses pressTab from tab-wrap-kit

The Tab wrap test in src/ui/screens/main-menu.dom.test.ts has a local `press` closure duplicating `pressTab` in src/ui/tab-wrap-kit.ts. Import the kit helper instead.
