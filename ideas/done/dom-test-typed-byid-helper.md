---
status: done
added: 2026-12-16
sim: no
priority: low
---

# dom-test-typed-byid-helper

Three dom tests (replay-viewer, tester panel, online-chat-view) each copied a typed getElementById helper with its own eslint-disable. They now share `byIdAs` in src/ui/typed-byid-testkit.ts (one disable).
