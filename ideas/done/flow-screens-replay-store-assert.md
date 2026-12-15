---
status: done
added: 2026-12-15
priority: low
---

# Assert the replay screen gets the store

The flow-screens dom test "the recording flag hands the replay screen the store" asserted nothing. It now checks that mounting the replay screen
calls `replays.list` once with the record flag on, and a sibling test checks it is never called with the flag off. Mutation-proved by flipping the
flag handling in `flow-screens.ts` (both tests fail).
