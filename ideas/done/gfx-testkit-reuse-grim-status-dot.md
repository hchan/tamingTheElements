---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse recordGfx in grim-fx and status-dot-view tests

Replace the local Graphics recorders in src/game/fx/grim-fx.test.ts and src/game/fx/status-dot-view.test.ts with `recordGfx` from record-gfx-testkit.ts (`op` renamed to `fn`). Assertions keep their meaning.
