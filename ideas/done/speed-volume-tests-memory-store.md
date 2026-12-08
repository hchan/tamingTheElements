---
status: done
sim: no
size: S
added: 2026-12-08
---

# Volume and game-speed tests use memoryStore

`volume-setting.test.ts` and `game-speed-setting.test.ts` each defined their own Map-backed `store(initial?)`. Both now use `memoryStore()` from
`./memory-store-kit`, seeded through a tiny local wrapper. All assertions kept.
