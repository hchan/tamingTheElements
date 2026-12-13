---
status: done
added: 2026-12-13
priority: medium
---
# Lobby state: stale status notes

Two stale notes in `src/game/net/ws/lobby-state.ts`:

- `join` left `expired` set, so after a hosted game expired and a later join failed, the note still read "Your game timed out" (noteFor checks `expired` before `issue`). `join` now clears `expired`, as `host()` does.
- A `rate-limited` issue stuck after the poll recovered. A fresh rows frame now clears `rate-limited` (other issues survive it).

Tests: `lobby-state.test.ts` and `online-lobby-view.dom.test.ts`.
