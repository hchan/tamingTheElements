---
status: done
priority: high
added: 2026-12-08
sim: no
size: S
---

# flow-battle download mock returns a promise

gate:commit test:dom red: arcade-versus.ts calls `downloadReplay(replay).catch(...)` but dom tests mock `./download` with a `vi.fn()` returning undefined. Fix the mocks (not production code) to return a resolved promise.
