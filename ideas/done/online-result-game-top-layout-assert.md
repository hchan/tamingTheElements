---
status: done
added: 2026-11-29
size: S
sim: no
---

# online-result.spec.ts: #game top 109.9 px vs allowed 0-2 px

The layout assert in `online-result.spec.ts` sees `#game` at top 109.9 px where 0-2 px is allowed. This is a client layout question (something above the canvas, or a stale assert), not relay-side; see [online-result-relay-reds-evidence](../brainstorm/online-result-relay-reds-evidence.md). Decided by the 06:00 UTC 2026-11-29 nightly run: if it still fails there, find what pushes `#game` down and fix the layout or the assert.

## Progress

2026-11-29: already fixed by 923b9ee28 (hides the lobby name field and open-games list during a live quick match, 32 px) on top of the intro and Chat row hides recorded in [online-result-arena-top-offset](online-result-arena-top-offset.md). The assert is correct and stays. Verified by running online-result.spec.ts on main bb18082 (PC short run 20261129-090132-short-0e515b: 7 passed, 1 flaky).
