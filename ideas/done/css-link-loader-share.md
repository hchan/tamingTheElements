---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share the css link loader

tour-select.ts and menu-showcase.ts each define the same `loadCss()`. Add `ensureCss(id, file)` to src/ui/dom.ts, call it from both, keep link ids, add a dom test.
