---
status: done
added: 2026-12-08
priority: low
---

# Move the stale-create lobby tests out of the isAgingRow describe

The three stale-create tests added by lobby-leave-while-opening-late-created sit inside the `isAgingRow` describe block in src/game/net/ws/lobby-state.test.ts.
Move them into their own describe so the block names match what they test.
Acceptance: same three tests, same assertions, own describe; the file's tests stay green.
