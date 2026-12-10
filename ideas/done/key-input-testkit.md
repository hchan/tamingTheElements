---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share the KeyInput test helper

`key(type, code, extra)` is copied in key-map.test.ts, swap-press.test.ts and keyboard-agent.test.ts. Add `src/game/input/key-input-testkit.ts` exporting `keyInput` and use it in the three tests (arcade-bindings.test.ts stays as is).
