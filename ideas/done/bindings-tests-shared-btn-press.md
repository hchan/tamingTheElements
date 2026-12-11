---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share btn/press helpers in the bindings DOM tests

`key-bindings.dom.test.ts` and `pad-bindings-section.dom.test.ts` each define local `btn(id)` and `press(code)`. Move them into `src/ui/dom-nav-kit.ts` as `buttonById` and `keydownOnWindow(code, repeat = false)` and import them. Leave the differing `status()` helpers local.
