---
status: done
added: 2026-12-08
sim: no
size: S
---

# Objectives and key-bindings tests use the shared fakeStore

`objectives.dom.test.ts`, `objectives-focus.dom.test.ts` and `key-bindings.dom.test.ts` each built their own fake SaveStore. Replace them with `fakeStore` from `src/ui/screens/settings-kit.ts` (set `loadResult` / `saveResult` where needed). Tests unchanged, same counts.
