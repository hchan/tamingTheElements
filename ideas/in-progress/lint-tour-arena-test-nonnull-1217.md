---
status: in-progress
added: 2026-12-17
priority: high
---
# Lint: non-null assertion in tour-arena.test.ts

Cause: `opts.replays!.add({} as never)` at src/game/app/tour-arena.test.ts:47 tripped
`no-non-null-assertion` and `no-unnecessary-type-assertion` in the PC gate:commit lint.
Fix: the `run()` helper now types `opts` with a non-optional `replays`, so the test calls
`opts.replays.add(...)` without `!`. Test assertions unchanged.
