---
status: done
added: 2026-12-02
sim: no
size: S
---

# Guard: no placeholder TODO body in ideas

An idea file filed with `TODO` under Problem / Proposed fix / Test gives a builder nothing to act on (`tilemap-decor-props-readable` was filed that way). Add `tests/repo/ideas-no-todo-body.test.ts`, failing when an `ideas/brainstorm` or `ideas/epics` file has a body line that is exactly `TODO`. About 50 old `ideas/done` files still carry the placeholder; they are excluded (history, not work).
