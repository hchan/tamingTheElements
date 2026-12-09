---
status: done
added: 2026-12-08
sim: no
size: S
priority: high
---
# Fix three red repo tests
Main is PC-gate frozen on gate.test.ts (links.test.ts agent-memory), no-dom-imports-in-tests and no-tmpdir-in-tests.
Fix each in the offending test or guard without weakening the guards.
